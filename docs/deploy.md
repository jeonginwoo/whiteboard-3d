# 배포

> 결정 2026-11-08 (PROGRESS 결정 기록). 주소 **https://nolja-board.duckdns.org**
> VM 자체(Oracle 무료 VM·Caddy·DuckDNS·방화벽·Node 22)는 game-hub 와 같이 쓴다 — 세부는 game-hub `docs/deploy.md`.

## 구성

```
브라우저 ──https──▶ Caddy (nolja-board.duckdns.org) ──▶ node server/main.ts (8081: dist/ + /ws)

main 에 push (client/·server/·shared/·index.html·vite.config.ts·tsconfig.json·package*.json·scripts/deploy-vm.sh 가 바뀐 것만)
  → GitHub Actions `deploy` → SSH(이 저장소 전용 배포 키) → VM 의 scripts/deploy-vm.sh
  → git merge --ff-only origin/main → npm ci → npm run build → systemctl restart whiteboard-3d → :8081 응답 확인
```

| 항목 | 값 |
|---|---|
| 서비스 | systemd `whiteboard-3d.service` — `User=ubuntu`, `WorkingDirectory=/home/ubuntu/whiteboard-3d`, `Environment=PORT=8081`, `ExecStart=/usr/bin/node server/main.ts`, `Restart=always` |
| 앞단 | `/etc/caddy/Caddyfile` 의 `nolja-board.duckdns.org { reverse_proxy localhost:8081 }` |
| 체크아웃 | VM 의 `/home/ubuntu/whiteboard-3d` (공개 저장소 https clone) — 배포 전용, 손으로 고치지 않는다 |
| Secrets | `DEPLOY_SSH_KEY`(이 저장소 전용 키 — game-hub 키와 따로, 키 하나 = 스크립트 하나) · `DEPLOY_KNOWN_HOSTS`(`nolja-board.duckdns.org ssh-ed25519 …`, game-hub 와 같은 VM 호스트 키) |

**재시작하면 모든 방의 낙서가 사라진다** — 기록이 서버 메모리에만 있다. 그래서 문서만 바뀐 push 는 배포하지 않는다(워크플로 `paths`).

**배포는 원자적이지 않다** — `npm ci`·build 가 실패하면 재시작은 안 하지만 사이트가 깨진 채로 남을 수 있다. 고친 커밋을 다시 push 하거나, VM 에서 `git reset --hard <이전 커밋>` 뒤 손으로 배포.

## 로비 로그인 켜기 (game-hub 입장 계약 v4)

서비스에 환경 변수 `HUB_ORIGIN`(로비의 출처)이 있을 때만 `hub_token` 을 검증한다. 없으면 `POST /auth/hub` 가 404 이고 모두 손님이다 — 지금 배포가 이 상태.

```bash
sudo systemctl edit whiteboard-3d      # [Service] 아래에  Environment=HUB_ORIGIN=https://nolja-lobby.duckdns.org
sudo systemctl restart whiteboard-3d   # 재시작 — 모든 방의 낙서가 사라진다
journalctl -u whiteboard-3d -n 5       # `… · 로비 로그인 켜짐`
```

- 토큰의 `iss` 는 이 값과, `aud` 는 game-hub 등록 id `whiteboard-3d`(`server/hub-auth.ts` `GAME_ID`)와 같아야 한다. 공개키는 `<HUB_ORIGIN>/.well-known/jwks.json` 에서 받아 캐시한다 — 로비 쪽 로그인이 꺼져 있으면 그 주소가 404 라 모두 손님.
- 확인: 로비에서 로그인하고 문으로 들어와 시작하면 오른쪽 위 상태 줄에 「방: … · 로그인됨」. 주소창에 `hub_token` 이 남지 않는다.
- 입장권(로그인 상태)은 서버 메모리에만 있다 — 재시작하면 접속 중이던 사람은 다음 접속부터 손님이고, 로비 문으로 다시 들어오면 돌아온다.
- Caddy 접속 로그를 켠다면 쿼리의 `hub_token` 이 남지 않게 한다(기본값은 접속 로그 없음). 같은 토큰은 한 번만 통하게 막아 두었다(`jti`).
- 개발: `npm run dev` 는 `HUB_ORIGIN` 이 없으면 `http://localhost:5173`(game-hub 로비 개발 서버)을 로비로 본다.

## 손으로 배포 (VM 에서)

```bash
bash ~/whiteboard-3d/scripts/deploy-vm.sh
```

## 문제 해결

game-hub `docs/deploy.md` 「문제 해결」과 같다 — 서비스 이름 `whiteboard-3d`, 포트 8081 로 바꿔 읽는다.
