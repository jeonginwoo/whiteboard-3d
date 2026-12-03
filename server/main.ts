// 배포용 진입점 — dist/ 정적 파일 + /ws 를 한 포트로 연다. `npm run build && npm start`.
// 개발 중에는 쓰지 않는다 (vite.config.ts 의 플러그인이 Vite 서버에 같은 /ws 를 붙인다).
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { answerHubLogin, hubAuthFromEnv, LOGIN_PATH } from './hub-auth.ts';
import type { Room } from './room.ts';
import { answerStats, startStats, statsGate, STATS_PATH, type ServerStats } from './stats.ts';
import { attachWhiteboard } from './ws.ts';

const PORT = Number(process.env.PORT ?? 8787);
const ROOT = resolve(import.meta.dirname, '..', 'dist');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// 부하 측정 때만(STATS=1 또는 STATS_TOKEN) — 아래 attachWhiteboard 뒤에 켠다. 꺼져 있으면 STATS_PATH 도 보통 주소(404)
const gate = statsGate(process.env);
let stats: (() => ServerStats | null) | null = null;

// game-hub 로그인 연동 — HUB_ORIGIN 이 없으면 꺼져 모두 손님 (docs/deploy.md)
const auth = hubAuthFromEnv(process.env);

const server = createServer((req, res) => {
  const reqUrl = new URL(req.url ?? '/', 'http://x');
  if (reqUrl.pathname === LOGIN_PATH) {
    answerHubLogin(auth, req, res);
    return;
  }
  if (gate && stats && reqUrl.pathname === STATS_PATH) {
    answerStats(res, gate, reqUrl.searchParams.get('token'), stats());
    return;
  }
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  let file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    statSync(file);
  } catch {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});

const rooms = new Map<string, Room>();
const wss = attachWhiteboard(server, rooms, auth);
// 방은 비어도 지워지지 않으므로 사람이 있는 방만 센다
if (gate) stats = startStats(() => ({ conns: wss.clients.size, rooms: [...rooms.values()].filter((r) => r.size > 0).length }));
server.listen(PORT, () => console.log(`whiteboard-3d → http://localhost:${PORT} · 로비 로그인 ${auth ? '켜짐' : '꺼짐(HUB_ORIGIN 없음)'}`));
