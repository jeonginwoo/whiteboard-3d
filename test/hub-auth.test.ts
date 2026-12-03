import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMsg } from '../shared/protocol.ts';
import { answerHubLogin, createHubAuth, GAME_ID, hubAuthFromEnv, LOGIN_PATH, type HubAuth } from '../server/hub-auth.ts';
import { attachWhiteboard } from '../server/ws.ts';

const HUB = 'https://lobby.example';
const NOW = 1_800_000_000_000; // 고정 시각(ms)
const nowS = NOW / 1000;

type Key = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let hubKey: Key;
let otherKey: Key; // 로비 것이 아닌 키
let keys: ReturnType<typeof createLocalJWKSet>;
let jtiSeq = 0;

beforeAll(async () => {
  const hub = await generateKeyPair('ES256');
  hubKey = hub.privateKey;
  otherKey = (await generateKeyPair('ES256')).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(hub.publicKey)), kid: 'k1', alg: 'ES256' }] });
});

interface TokenOpts {
  iss?: string;
  aud?: string;
  sub?: string | null;
  exp?: number | null;
  jti?: string | null;
  key?: Key;
}

function token(o: TokenOpts = {}): Promise<string> {
  const jwt = new SignJWT({ name: '철수' })
    .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
    .setIssuer(o.iss ?? HUB)
    .setAudience(o.aud ?? GAME_ID)
    .setIssuedAt(nowS);
  if (o.jti !== null) jwt.setJti(o.jti ?? `j${++jtiSeq}`);
  if (o.sub !== null) jwt.setSubject(o.sub ?? 'u_7f3k2m9x');
  if (o.exp !== null) jwt.setExpirationTime(o.exp ?? nowS + 60);
  return jwt.sign(o.key ?? hubKey);
}

function auth(now: () => number = () => NOW): HubAuth {
  return createHubAuth({ issuer: HUB, keys, now });
}

describe('hub_token 검증 (game-hub 계약 v4)', () => {
  it('로비가 서명한 토큰 → 입장권 → 계정 ID', async () => {
    const a = auth();
    const ticket = await a.login(await token());
    expect(ticket).toBeTypeOf('string');
    expect(a.account(ticket!)).toBe('u_7f3k2m9x');
    expect(a.account('nope')).toBeNull();
  });

  it('글자 하나 바뀐 토큰 · 엉터리 값 · 다른 키로 서명한 토큰은 손님', async () => {
    const a = auth();
    const good = await token();
    const [h, p, s] = good.split('.') as [string, string, string];
    const flipped = `${h}.${p.slice(0, -2)}${p.at(-2) === 'A' ? 'B' : 'A'}${p.at(-1)}.${s}`;
    expect(await a.login(flipped)).toBeNull();
    expect(await a.login('abc')).toBeNull();
    expect(await a.login('')).toBeNull();
    expect(await a.login(await token({ key: otherKey }))).toBeNull();
  });

  it('다른 게임용 토큰(aud) · 다른 로비의 토큰(iss)은 손님', async () => {
    const a = auth();
    expect(await a.login(await token({ aud: 'snake-race' }))).toBeNull();
    expect(await a.login(await token({ iss: 'https://evil.example' }))).toBeNull();
  });

  it('만료는 시계 오차 30초까지만 봐준다. exp · sub 가 없으면 거부', async () => {
    const a = auth();
    expect(await a.login(await token({ exp: nowS - 20 }))).not.toBeNull();
    expect(await a.login(await token({ exp: nowS - 40 }))).toBeNull();
    expect(await a.login(await token({ exp: null }))).toBeNull();
    expect(await a.login(await token({ sub: null }))).toBeNull();
    expect(await a.login(await token({ sub: 'x'.repeat(65) }))).toBeNull();
  });

  it('ES256 이 아닌 알고리즘(none · HS256)은 거부', async () => {
    const a = auth();
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const claims = { iss: HUB, aud: GAME_ID, sub: 'u_1', exp: nowS + 60 };
    expect(await a.login(`${b64({ alg: 'none' })}.${b64(claims)}.`)).toBeNull();
    const hs = await new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).sign(new Uint8Array(32));
    expect(await a.login(hs)).toBeNull();
  });

  it('같은 토큰(jti)은 한 번만 통한다. jti 가 없으면 거부', async () => {
    const a = auth();
    expect(await a.login(await token({ jti: null }))).toBeNull();
    const t = await token();
    expect(await a.login(t)).not.toBeNull();
    expect(await a.login(t)).toBeNull();
  });

  it('입장권은 12시간 뒤 만료된다', async () => {
    let t = NOW;
    const a = auth(() => t);
    const ticket = (await a.login(await token()))!;
    t += 11 * 60 * 60 * 1000;
    expect(a.account(ticket)).toBe('u_7f3k2m9x');
    t += 2 * 60 * 60 * 1000;
    expect(a.account(ticket)).toBeNull();
  });

  it('HUB_ORIGIN 이 없거나 이상하면 연동이 꺼진다', () => {
    expect(hubAuthFromEnv({})).toBeNull();
    expect(hubAuthFromEnv({ HUB_ORIGIN: '  ' })).toBeNull();
    expect(hubAuthFromEnv({ HUB_ORIGIN: 'not a url' })).toBeNull();
    expect(hubAuthFromEnv({ HUB_ORIGIN: 'javascript:alert(1)' })).toBeNull();
    expect(hubAuthFromEnv({ HUB_ORIGIN: 'https://nolja-lobby.duckdns.org/' })).not.toBeNull();
  });
});

describe('로그인 주소 · 웹소켓 입장 (실제 연결)', () => {
  let server: Server | null = null;
  afterEach(() => {
    server?.closeAllConnections();
    server?.close();
    server = null;
  });

  async function listen(a: HubAuth | null): Promise<number> {
    server = createServer((req, res) => {
      if (req.url === LOGIN_PATH) answerHubLogin(a, req, res);
      else res.writeHead(404).end();
    });
    attachWhiteboard(server, undefined, a);
    await new Promise<void>((r) => server!.listen(0, r));
    return (server.address() as AddressInfo).port;
  }

  const post = (port: number, body: string, method = 'POST') =>
    fetch(`http://127.0.0.1:${port}${LOGIN_PATH}`, { method, body: method === 'POST' ? body : undefined });

  function welcome(port: number, hello: object): Promise<Extract<ServerMsg, { t: 'welcome' }>> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=t`);
      ws.on('open', () => ws.send(JSON.stringify(hello)));
      ws.on('error', reject);
      ws.on('message', (d) => {
        const m = JSON.parse(d.toString()) as ServerMsg;
        if (m.t !== 'welcome') return;
        ws.close();
        resolve(m);
      });
    });
  }

  it('POST /auth/hub — 맞는 토큰은 입장권, 나머지는 거절', async () => {
    const port = await listen(auth());
    const ok = await post(port, JSON.stringify({ token: await token() }));
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { ticket: string }).ticket).toBeTypeOf('string');
    expect((await post(port, JSON.stringify({ token: 'abc' }))).status).toBe(401);
    expect((await post(port, 'not json')).status).toBe(400);
    expect((await post(port, JSON.stringify({ token: 5 }))).status).toBe(400);
    expect((await post(port, JSON.stringify({ token: 'x'.repeat(9000) }))).status).toBe(413);
    expect((await post(port, '', 'GET')).status).toBe(405);
  });

  it('연동이 꺼진 서버는 404 — 모두 손님', async () => {
    const port = await listen(null);
    expect((await post(port, JSON.stringify({ token: await token() }))).status).toBe(404);
    expect((await welcome(port, { t: 'hello', name: 'A', ticket: 'whatever' })).member).toBe(false);
  });

  it('입장권을 낸 사람만 member — 없거나 틀린 입장권은 손님으로 그대로 들어온다', async () => {
    const a = auth();
    const port = await listen(a);
    const ticket = (await a.login(await token()))!;
    expect((await welcome(port, { t: 'hello', name: 'A', ticket })).member).toBe(true);
    expect((await welcome(port, { t: 'hello', name: 'B' })).member).toBe(false);
    expect((await welcome(port, { t: 'hello', name: 'C', ticket: 'bogus' })).member).toBe(false);
    expect((await welcome(port, { t: 'hello', name: 'D', ticket: 7 })).member).toBe(false);
  });
});
