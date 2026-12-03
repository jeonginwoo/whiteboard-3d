// game-hub 로그인 연동 (입장 계약 v4 `hub_token`) — 로비가 서명한 토큰을 검증해 계정 ID(`sub`)를 알아낸다.
// 토큰은 수명이 60초(+시계 오차 30초)라 한 번만 쓴다: 페이지가 뜨자마자 POST /auth/hub 로 받아
// 이 서버의 「입장권」(무작위 문자열, 메모리에만)으로 바꿔 주고, 웹소켓 hello 는 입장권을 낸다.
// 검증에 실패하면 언제나 손님이다 — 오류로 막지 않는다. 토큰·입장권은 로그에 남기지 않는다.
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { LIMITS } from '../shared/protocol.ts';

/** game-hub 「게임 등록」의 id — 토큰의 `aud` 가 이 값이어야 한다. 등록 뒤에는 바꾸지 않는다 */
export const GAME_ID = 'whiteboard-3d';
export const LOGIN_PATH = '/auth/hub';

const CLOCK_TOLERANCE_S = 30;
const TICKET_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_TICKETS = 10_000;
const MAX_BODY = 8 * 1024;

export interface HubAuth {
  /** hub_token → 입장권. 검증 실패·재사용이면 null */
  login(token: string): Promise<string | null>;
  /** 입장권 → 계정 ID. 모르거나 만료된 입장권이면 null */
  account(ticket: string): string | null;
}

export interface HubAuthOptions {
  /** 설정에 적어 둔 로비 출처 — 토큰의 `iss` 를 믿고 키를 받아 오지 않는다 */
  issuer: string;
  keys: JWTVerifyGetKey;
  audience?: string;
  now?: () => number;
}

export function createHubAuth(opts: HubAuthOptions): HubAuth {
  const now = opts.now ?? Date.now;
  const usedJti = new Map<string, number>(); // jti → 잊어도 되는 시각(ms)
  const tickets = new Map<string, { sub: string; until: number }>(); // 넣은 순서 = 오래된 순서

  function sweep(t: number): void {
    for (const [k, until] of usedJti) if (until <= t) usedJti.delete(k);
    for (const [k, v] of tickets) if (v.until <= t) tickets.delete(k);
  }

  return {
    async login(token) {
      let sub: unknown, jti: unknown, exp: unknown;
      try {
        const { payload } = await jwtVerify(token, opts.keys, {
          issuer: opts.issuer,
          audience: opts.audience ?? GAME_ID,
          algorithms: ['ES256'],
          clockTolerance: CLOCK_TOLERANCE_S,
          requiredClaims: ['exp', 'sub', 'jti'],
          currentDate: new Date(now()),
        });
        ({ sub, jti, exp } = payload);
      } catch {
        return null;
      }
      if (typeof sub !== 'string' || sub.length === 0 || sub.length > LIMITS.account) return null;
      if (typeof exp !== 'number') return null;
      const t = now();
      sweep(t);
      // 만료 전에 샌 토큰(접속 로그 등)을 다시 쓰지 못하게 — jti 는 한 번만. 로비는 언제나 jti 를 넣는다
      if (typeof jti !== 'string' || jti.length === 0 || usedJti.has(jti)) return null;
      usedJti.set(jti, (exp + CLOCK_TOLERANCE_S) * 1000);
      if (tickets.size >= MAX_TICKETS) tickets.delete(tickets.keys().next().value!);
      const ticket = randomBytes(24).toString('base64url');
      tickets.set(ticket, { sub, until: t + TICKET_TTL_MS });
      return ticket;
    },
    account(ticket) {
      const v = tickets.get(ticket);
      if (!v) return null;
      if (v.until <= now()) {
        tickets.delete(ticket);
        return null;
      }
      return v.sub;
    },
  };
}

/** `HUB_ORIGIN`(예: https://nolja-lobby.duckdns.org)이 있을 때만 켠다. 없거나 이상하면 null — 모두 손님 */
export function hubAuthFromEnv(env: Record<string, string | undefined>): HubAuth | null {
  const raw = env.HUB_ORIGIN?.trim();
  if (!raw) return null;
  let origin: string;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    origin = u.origin; // 끝의 `/` 없이 — 토큰의 iss 와 같은 모양
  } catch {
    return null;
  }
  // 공개키는 받아 두고 다시 쓴다. 모르는 kid 가 오면 다시 받되 간격을 둔다 (jose 기본 동작)
  return createHubAuth({ issuer: origin, keys: createRemoteJWKSet(new URL('/.well-known/jwks.json', origin)) });
}

/**
 * POST /auth/hub  본문 `{"token":"…"}` → 200 `{"ticket":"…"}` · 실패 401.
 * 연동이 꺼져 있으면(auth = null) 404 — 클라이언트는 200 이 아니면 손님으로 간다.
 */
export function answerHubLogin(auth: HubAuth | null, req: IncomingMessage, res: ServerResponse): void {
  const end = (status: number, body: object = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (!auth) return end(404);
  if (req.method !== 'POST') return end(405);
  let size = 0;
  let done = false;
  const chunks: Buffer[] = [];
  req.on('data', (c: Buffer) => {
    if (done) return;
    size += c.length;
    if (size > MAX_BODY) {
      done = true;
      end(413);
      req.resume();
      return;
    }
    chunks.push(c);
  });
  req.on('error', () => {
    done = true;
  });
  req.on('end', () => {
    if (done) return;
    done = true;
    let token: unknown;
    try {
      token = (JSON.parse(Buffer.concat(chunks).toString('utf8')) as { token?: unknown } | null)?.token;
    } catch {
      return end(400);
    }
    if (typeof token !== 'string' || token.length === 0) return end(400);
    auth.login(token).then(
      (ticket) => (ticket ? end(200, { ticket }) : end(401)),
      () => end(401),
    );
  });
}
