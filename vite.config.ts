// 개발 서버에 /ws 를 직접 붙인다 — `npm run dev` 하나로 화면과 멀티플레이 서버가 함께 뜬다.
// 포트 5174: game-hub 로비(5173)와 동시에 띄울 수 있게.
import { defineConfig, type Plugin } from 'vite';
import type { Server } from 'node:http';
import { answerHubLogin, hubAuthFromEnv, LOGIN_PATH } from './server/hub-auth.ts';
import { attachWhiteboard } from './server/ws.ts';

function whiteboardServer(): Plugin {
  // 로그인 연동: 개발 중에는 game-hub 로비 개발 서버(5173)가 기본. 로비가 안 떠 있으면 토큰 검증이 실패해 손님
  const auth = hubAuthFromEnv({ HUB_ORIGIN: 'http://localhost:5173', ...process.env });
  return {
    name: 'whiteboard-ws',
    configureServer(server) {
      server.middlewares.use(LOGIN_PATH, (req, res) => answerHubLogin(auth, req, res));
      if (server.httpServer) attachWhiteboard(server.httpServer as Server, undefined, auth);
    },
    configurePreviewServer(server) {
      server.middlewares.use(LOGIN_PATH, (req, res) => answerHubLogin(auth, req, res));
      attachWhiteboard(server.httpServer as Server, undefined, auth);
    },
  };
}

export default defineConfig({
  server: { port: 5174, host: true },
  preview: { port: 5174, host: true },
  plugins: [whiteboardServer()],
});
