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

## 손으로 배포 (VM 에서)

```bash
bash ~/whiteboard-3d/scripts/deploy-vm.sh
```

## 문제 해결

game-hub `docs/deploy.md` 「문제 해결」과 같다 — 서비스 이름 `whiteboard-3d`, 포트 8081 로 바꿔 읽는다.
