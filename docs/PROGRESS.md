# 진행 상태 원장 (PROGRESS)

> **모든 세션은 이 파일을 읽는 것으로 시작하고, 이 파일을 갱신하는 것으로 끝난다.**

## 현재 상태 (2026-12-03)

- **목적:** game-hub 로비에서 들어가는 멀티플레이 3D 화이트보드. 가운데 큰 흰 사각기둥과 주변 물체·바닥·벽·다른 참가자 몸에 낙서한다. 손이 닿는 거리(3 m)까지만 그려지므로 높은 곳은 발판을 밟고 올라가야 한다
- **진행:** 요구 1~5 를 모두 담은 첫 판. 1인칭(포인터 락) 이동·점프·AABB 충돌, 기둥 둘레 나선 발판 13칸(꼭대기까지), 상자·탁자·드럼통·공, 면마다 캔버스 텍스처 낙서(펜 8색·지우개·굵기 4단), 아바타(몸통·머리) 낙서, V 3인칭, `ws` 중계 서버(방·낙서 기록·늦게 온 사람에게 기록 재생), game-hub 입장 계약 v4 반영(`?hub_return` · `?hub_name` · `?hub_room` · `?hub_token` — 로그인 토큰을 서버가 검증해 계정 ID 를 안다, 그것으로 하는 개인화 기능은 아직 없음) + 게임 단독 실행용 자체 쿼리 `?name` `?room`
- **검증 기준선:** `bash scripts/verify.sh` 6단계 PASS (docs · reviewer model · script line endings · typecheck · unit tests · build). 번들 500 kB 경고(three 전체 한 청크)는 실패 아님
- **다음 작업:** 사용자가 로컬 로비(5173)에 로그인해 문으로 들어오는 왕복 확인(「로그인됨」 · 주소창에서 `hub_token` 사라짐 · 새로고침 뒤 유지) → VM 에 `HUB_ORIGIN` → 계정으로 할 개인화 기능 정하기. 그와 별개로 서버가 죽는 주소 고치기(후보 일감 맨 위), 브라우저 두 개 플레이 피드백(조작감·사거리·발판 간격)
- **로그인 연동:** 코드만 — 배포 VM 서비스에 `HUB_ORIGIN` 을 아직 안 넣어 **배포는 꺼진 채(모두 손님)**. 켜는 법 `docs/deploy.md` 「로비 로그인 켜기」. game-hub 로비 배포도 로그인이 아직 꺼져 있다
- **배포:** https://nolja-board.duckdns.org — game-hub 와 같은 Oracle 무료 VM 의 `whiteboard-3d.service`(8081), `main` push 가 곧 배포(코드 경로만, `docs/deploy.md`). 재시작마다 모든 방의 낙서 초기화. game-hub 로비 1번 문이 배포 빌드에서 이 주소로 보낸다
- **차단 요소:** 없음

## 결정 기록 (Decision Log)

> 근거 없는 결정은 적지 않는다. 나중에 "왜 이렇게 했더라"에 답하는 것이 이 표의 유일한 목적이다.

| 날짜 | 결정 | 근거 |
|------|------|------|
| 2026-10-13 | `harness_default` 코드 프로파일을 적용하되, 부품마다 이 저장소의 실제 고통에 맞춰 재해석 | 완성본을 그대로 복사하면 부품별 존재 이유가 흐려진다 (harness_practice · O-Bab 교훈) |
| 2026-10-13 | 지시 파일(CLAUDE.md·커맨드·에이전트·스크립트)은 영어, 기록물(`docs/`)은 한국어 | LLM 지시문은 영어가 안정적, 기록물은 사람이 읽는 문서 |
| 2026-10-13 | reviewer 는 저자와 **다른 모델**로 고정(`model: sonnet`). 세션 모델과 같은 계열이면 verify 가 실패 | 같은 모델이 쓰고 같은 모델이 판정하면 같은 것을 놓친다 — 맹점 분리 (PPMS 결정 2026-09-19 승계) |
| 2026-10-13 | **game-hub 안(`games/<이름>/`)이 아니라 `C:\Projects\playground\whiteboard-3d` 독립 저장소** | 사용자 지정. game-hub 입장 계약(결정 2026-10-09: 독립 페이지 + URL 이동)은 게임이 독립 폴더·외부 URL 이어도 된다고 본다 |
| 2026-10-13 | 스택 = game-hub 와 같은 Vite + TypeScript + three, 서버는 Node + `ws` 중계(클라이언트 권위). 서버 코드는 Node 의 TS 타입 제거로 빌드 없이 실행 | game-hub 결정(2026-10-09)과 맞추면 나중에 합치거나 한 사람이 둘 다 볼 때 비용이 없다. 화이트보드도 경쟁 요소가 없어 서버 권위가 불필요 |
| 2026-10-13 | 개발 중에는 Vite 플러그인으로 `/ws` 를 Vite 서버에 붙여 한 명령·한 포트(5174), 배포는 `server/main.ts` 가 `dist/` + `/ws` 를 한 포트로 | 프로세스 두 개를 띄우는 절차는 잊힌다. 5174 는 game-hub 로비(5173)와 동시 실행용. 같은 `attachWhiteboard` 를 쓰므로 개발·배포 동작이 같다 |
| 2026-10-13 | 낙서 = 면마다 캔버스 텍스처, 동기화 단위 = UV 직선 토막(`Seg`), 굵기는 m 단위 | 픽셀 이미지 대신 토막을 보내야 전송량이 작고 늦게 온 사람에게 재생할 수 있다. 면마다 해상도가 달라도 m 단위 굵기면 같은 굵기로 보인다 |
| 2026-10-13 | 사거리 3 m 는 **눈 위치**에서 잰다(3인칭 카메라 위치가 아님). 높은 곳은 기둥에 붙은 공중 발판(나선 계단)으로 오른다 | 요구 3 "근처까지만, 높은 곳은 올라탈 물체 필요". 발판을 바닥까지 닿는 기둥으로 만들면 화이트보드 면을 가린다. 발판 높이 차(0.75 m) < 점프 높이(1.22 m) 는 테스트로 고정 |
| 2026-10-13 | 로비 입장 쿼리 이름 `?return` `?name` `?room` 을 이 저장소가 먼저 정한다 (`client/lobby-link.ts`) | game-hub 에 계약 문서가 아직 없다(game-hub 후보 일감). game-hub 가 다른 이름을 정하면 이 파일 하나만 고친다 |
| 2026-10-13 | **game-hub 입장 계약 v1 반영** — 위 결정을 대체. 복귀 쿼리는 `hub_return`(옛 `return` 은 읽지 않음), 값은 불투명하게 받아 **그대로** 이동(전에는 `new URL().href` 로 정규화했음 — 계약 MUST 3 위반이라 수정). http(s) 검사만 유지(계약 MAY). `name`·`room` 은 게임 자체 파라미터로 남긴다 — v1 은 플레이어 정보를 넘기지 않으므로 로비는 보내지 않는다 | game-hub `docs/game-entry-contract.md` v1 (game-hub 커밋 12d1880). 이름이 `hub_` 접두어와 겹치지 않아 그대로 둬도 계약 위반이 아니다 |
| 2026-10-13 | 시각 확인 = game-hub `scripts/shot.sh` 를 포트·파일명만 바꿔 가져오고, 개발 전용 `?demo`(오버레이 숨김 + 고정 시점 + 견본 낙서)를 둔다 | 헤드리스 Chrome 은 키·포인터 락을 못 보내 낙서 렌더링을 눈으로 볼 방법이 없었다. `import.meta.env.DEV` 동적 import 라 배포 번들에 없음(빌드 산출물 grep 으로 확인) |
| 2026-10-14 | **game-hub 입장 계약 v3 반영** — `hub_name` 은 이름 칸 미리 채우기, `hub_room` 은 화이트보드 방 이름으로 쓴다(둘 다 계약 MAY). 우선순위 `hub_*` → 자체 `name`·`room` → 기본값(저장된 이름 / `main`). `hub_room` 이 형식(영숫자·-·_ 1~32자)에 안 맞으면 버리고 다음 후보로. 자체 `name`·`room` 은 단독 실행용으로 남긴다. 서버는 원래대로 `cleanName`·`roomName` 으로 다시 거른다 | game-hub `docs/game-entry-contract.md` v3 (game-hub 커밋 1fb29d1). 같은 로비 방에서 온 사람끼리 같은 화이트보드에 모이는 것이 v3 의 목적. 로비 방 코드 문자(`23456789a-z` 일부 6자)는 기존 방 이름 규칙 안에 들어가 서버 변경이 필요 없다. 이름은 `input.value`·캔버스 글자로만 그려져 HTML 로 해석되지 않는다 |
| 2026-10-14 | `/next` · `/wrap-up` 은 사용자에게 **한국어로** 답한다 (지시문 자체는 영어 유지) | 사용자 요청. 지시 파일 영어 원칙(결정 2026-10-13)은 지시문 언어에 대한 것이고, 답변 언어는 별개 |
| 2026-11-08 | **배포 = game-hub 와 같은 Oracle 무료 VM 에 서비스 하나** (`whiteboard-3d.service`, 8081, Caddy 뒤 `nolja-board.duckdns.org`). **`main` push 가 곧 배포** — GitHub Actions `deploy` 가 이 저장소 전용 배포 키(VM 에서 `restrict,command=` 로 `scripts/deploy-vm.sh` 만)로 붙어 ff-only 당기기 → `npm ci` → build → restart → :8081 응답 확인. `client/`·`server/`·`shared/`·`index.html`·`vite.config.ts`·`tsconfig.json`·`package*.json`·배포 스크립트가 바뀐 push 만 | 사용자 결정(game-hub 결정 기록 2026-11-08 — 무료·상시 켜 둠, 게임마다 서브도메인). 이 게임도 `dist/` + `/ws` 한 포트·`PORT` 환경 변수라 코드 변경 없이 올라간다. 재시작하면 낙서 기록이 사라지므로 문서 커밋으로 재시작하지 않게 경로를 거른다. 배포 키를 game-hub 와 나누면 키 하나에 스크립트 하나로 묶을 수 없다 |
| 2026-11-24 | **부하 측정용 서버 지표 `GET /__stats` (load-lab `docs/stats-contract.md` v1).** `server/stats.ts`(game-hub `server/src/load-stats.ts` 와 같은 코드 — 고칠 때 둘 다) + `server/main.ts`. `STATS=1`(로컬) 또는 `STATS_TOKEN`(`?token=` 일치 — 공개 배포에서 켤 유일한 방법)일 때만, 꺼져 있으면 동작 그대로. 본문 `conns`·`rooms`(사람 있는 방)·`cpu`·`memMb`·`loopP99Ms`, CORS 헤더 없음. 개발 서버(Vite)에는 붙이지 않음 | 사용자 요청 2026-11-24 — 스터디 「서버 트래픽 성능 테스트」, 봇은 별도 저장소 `C:\Projects\playground\load-lab`. 봇은 지연·메시지 수만 알아 서버 CPU 80% 에 닿는 인원을 재려면 서버 안의 숫자가 필요하다 |
| 2026-12-03 | **game-hub 입장 계약 v4 반영 — `hub_token` 을 서버에서 검증해 로비 계정(`sub`)을 알아본다.** 흐름: 페이지가 뜨자마자 토큰을 주소창에서 지우고 `POST /auth/hub` 로 보낸다 → `server/hub-auth.ts` 가 `jose` 로 검증(`ES256` 만 · `iss` = 설정값 `HUB_ORIGIN` · `aud` = `whiteboard-3d` · `exp` · `jti` 필수, 시계 오차 30초 · `jti` 한 번만) → 이 서버의 입장권(무작위 문자열, 메모리, 12시간)을 돌려준다 → 웹소켓 `hello` 가 입장권을 내면 `Room` 이 그 참가자의 계정 ID 를 기억하고 본인에게만 `welcome.member` 로 알린다. 입장권은 탭의 `sessionStorage` 에 두고 **새로고침일 때만** 다시 쓴다. 실패는 전부 손님(오류 화면 없음). `HUB_ORIGIN` 이 없으면 연동 전체가 꺼진다(개발 서버는 기본 `http://localhost:5173`). 계정 ID 는 다른 참가자에게 보내지 않는다. 계정으로 하는 기능(꾸미기 저장 등)은 이번에 만들지 않음 | 사용자 결정 2026-12-03 — 나중에 꾸미기 같은 개인화를 넣을 것이라 계정 확인이 필요(같은 날 먼저 적었던 「쓰지 않는다」를 뒤집음). 토큰을 `hello` 에 바로 싣지 않은 것은 수명이 60초(+30초)라 이름 칸에서 머뭇거리면 만료되기 때문 — 뜨자마자 바꿔 두면 계약 MUST 6(입장 확인에 한 번만, 이후 로그인 상태는 게임 방식으로)과도 맞는다. 새로고침에만 입장권을 다시 쓰는 것은 로비에서 로그아웃하고 손님으로 다시 들어온 사람이 옛 계정으로 들어가지 않게. 검증을 손으로 짜지 않고 `jose`(의존성 하나, 계약 문서의 예와 같은 호출)를 쓴 것은 JWT 검증은 틀리기 쉬운 곳이라서 — 공개키 캐시·모르는 `kid` 재요청 간격도 라이브러리가 한다. `jti` 한 번 쓰기(계약 SHOULD)는 Caddy 접속 로그에 첫 요청 주소가 남는 것을 이 저장소에서 막을 수 없어서 넣었다. CLAUDE.md 불변식 3(서버는 중계만)에 로그인 한 가지를 더함 |

## 작업 큐 (ralph 루프용)

> `scripts/ralph.sh`가 위에서부터 `- [ ]` 하나씩을 **새 세션**(`/next --loop`)으로 처리한다.
> **계획이 이미 합의된, 커밋 단위로 잘게 쪼갠 작업만** 넣는다. 사용자 승인 없이 후보 일감을 큐로 옮기지 않는다.

(비어 있음)

## 후보 일감 (사용자 승인 후 작업 큐로 이동)

- 깨진 퍼센트 인코딩 주소(`/%E0`) 요청 하나로 서버가 죽는다 — `server/main.ts` 의 `decodeURIComponent` 가 try 밖이고 `createReadStream(...).pipe` 에 오류 처리가 없다. systemd 가 다시 살리지만 모든 방의 낙서가 날아간다. 공개 배포 중이라 우선 (game-hub `server/src/main.ts` 처럼 try/catch + `pipeline`). `startsWith(ROOT)` 도 `ROOT + sep` 이어야 `dist` 로 시작하는 옆 폴더를 막는다 (2026-11-08)
- 작업 폴더의 드라이브 글자가 소문자(`c:\…` — VSCode 확장이 여는 셸)이면 vitest 가 네 파일 모두 `TypeError: Cannot read properties of undefined (reading 'config')` 로 실패한다(변경 없는 `main` 에서도 같음). 대문자 `C:\…` 로 `cd` 하면 통과 → `scripts/verify.sh` 가 시작할 때 실제 경로로 옮겨 가게 할지 검토 (2026-12-03)
- 로그인 후속 일감: 입장권이 서버 메모리뿐이라 재시작하면 로그인이 풀린다(계정별 데이터를 저장하게 되면 같이 영속화) · 같은 계정 중복 접속 처리(game-hub 는 옛 접속을 끊음) · 입장권은 접속에 묶이지 않고 12시간 통한다 — 계정별 기능을 넣기 전에 수명·묶기 재검토(reviewer) · `POST /auth/hub` 요청 수 제한 없음(본문 8 kB 상한 · 입장권 1만 개 상한만) (2026-12-03)
- 배포를 원자적으로 — `deploy-vm.sh` 는 체크아웃·`node_modules`·`dist` 를 그 자리에서 바꾼다(game-hub 와 같은 상태, 알고 받아들임) (2026-11-08)
- 낙서 기록 영속화 — 지금은 서버 메모리뿐이라 서버를 재시작하면 사라진다. 방 기록이 상한(10만 토막)을 넘으면 오래된 것부터 버리고, 그 때문에 늦게 온 사람과 먼저 있던 사람의 그림이 달라질 수 있다 → 면별 이미지 스냅샷으로 압축하는 방식 검토
- 접속 시 기록 전체를 JSON 한 번에 보낸다 (최대 수 MB) — 기록이 커지면 나눠 보내기
- 서버 재접속 — 지금은 끊기면 "새로고침" 안내만
- 3인칭 카메라가 기둥·벽을 뚫고 들어간다 (카메라 충돌 없음)
- 내 몸 앞면에는 내가 그릴 수 없다 (3인칭은 뒤에서 본다) — 거울 오브젝트 또는 다른 사람만 그리는 것으로 둘지 사용자 판단
- 낙서 지우기 권한 — 지금은 누구나 어디든 지울 수 있다. 전체 지우기·되돌리기 없음
- 밀 수 있는/쌓을 수 있는 상자 (요구 3 확장) — 지금 올라탈 물체는 고정 배치
- 모바일·터치 입력 없음 (포인터 락 전제)
- 번들 500 kB 경고 (three 전체가 한 청크) — game-hub 와 같은 상태, 지금은 무시
- 채팅·이모트 등 텍스트 입력이 생기면 키 입력을 입력창 포커스 중에는 끄기

## 세션 로그

### 형식 (복사해서 사용)

```
### YYYY-MM-DD — <작업 요약>
- 완료: <한 것 + 검증 결과>
- 미해결: <다음 세션으로 넘기는 것 · 확인하지 못한 것>
- 다음 작업: <구체적으로>
```

### 2026-12-03 — game-hub 입장 계약 v4 반영 (`hub_token` 로그인 연동)
- 완료: `server/hub-auth.ts`(검증·입장권·`POST /auth/hub`) + `server/main.ts`·`vite.config.ts` 연결, `shared/protocol.ts`(`hello.ticket` · `welcome.member`), `server/room.ts`(계정 기억 · `accountOf`), `client/lobby-link.ts`(`token` · `stripHubToken`), `client/net.ts`(`hubLogin`), `client/main.ts`(주소창 지우기 → 입장권 받기 → 접속, 상태 줄에 「로그인됨」). 의존성 `jose` 추가. 테스트 37 → 51개(`test/hub-auth.test.ts`: 맞는 토큰 · 글자 바뀜 · 다른 키 · 다른 `aud`/`iss` · 만료 · `exp`/`sub` 없음 · `none`/`HS256` · `jti` 재사용 · 입장권 만료 · 실제 HTTP/ws). `bash scripts/verify.sh` 6단계 PASS. reviewer(다른 모델) APPROVE — MINOR 중 `jti` 필수화 · 인코딩된 `hub%5Ftoken` 도 지우기 · 불변식 문구를 반영. 배포 진입점(`node server/main.ts`)을 가짜 로비(로컬 JWKS 서버)에 붙여 원격 공개키 경로까지 확인: 맞는 토큰 200 · 틀린 `aud`/`iss`/엉터리 401 · 입장권 낸 ws 만 `member` · `HUB_ORIGIN` 없으면 404. CLAUDE.md 불변식 3·4, `docs/deploy.md` 「로비 로그인 켜기」
- 미해결: **진짜 로비와는 한 번도 붙여 보지 못함** — 로컬 로비(5173)에 Google 로그인을 켜고 문으로 들어와 「로그인됨」이 뜨는지, 주소창에서 `hub_token` 이 사라지는지, 새로고침 뒤에도 로그인이 유지되는지는 사람 확인 필요(검증은 `jose` 로 만든 토큰과 계약 문서의 클레임 표 기준). 배포 VM 에 `HUB_ORIGIN` 미설정 — 켜기 전까지 배포는 모두 손님. 입장권은 서버 메모리라 재시작(= 배포)하면 로그인한 사람도 다음 접속부터 손님(로비 문으로 다시 들어오면 회복). 같은 계정의 중복 접속은 막지 않음. 아직 push 안 함(push 하면 배포 — 낙서 초기화)
- 다음 작업: 사용자가 로컬 로비로 로그인 왕복 확인 → VM 에 `HUB_ORIGIN` → 계정으로 할 개인화 기능 정하기. 그와 별개로 서버가 죽는 주소 고치기(후보 일감 맨 위)

### 2026-11-24 — 부하 측정용 서버 지표 (`chore/load-stats`)
- 완료: `server/stats.ts` + `main.ts` 연결 + `test/stats.test.ts`(켜기·토큰 2개). 로컬 18787 에 `STATS_TOKEN` 으로 띄워 토큰 없으면 403, 맞으면 JSON 확인. load-lab 봇 20명 붙여 지연·서버 CPU 가 나옴(봇이 보낸 시각을 yaw 에 실어 움직임마다 지연을 잰다 — 봇 아바타는 돈다). verify PASS
- 미해결: 배포 VM 의 서비스에 `STATS_TOKEN` 을 넣어 본 적 없음(필요할 때). `server/main.ts` 의 `decodeURIComponent` 가 try 밖인 문제(game-hub 후보 일감에 적힘)는 그대로
- 다음 작업: 그대로

### 2026-11-08 — 배포 + push 자동 배포
- 완료: 사용자가 game-hub VM 에 손으로 올림(clone·build·`whiteboard-3d.service` 8081·Caddy·DuckDNS `nolja-board`) — 바깥에서 https 200. `.github/workflows/deploy.yml`·`scripts/deploy-vm.sh`(game-hub 것을 서비스·포트·경로만 바꿈)·`docs/deploy.md`. CLAUDE.md 에 「main push = 배포」와 game-hub 경로 고침(`C:\Projects\game-hub` — 옛 `playground\` 경로). game-hub 쪽 등록(`games.ts` 배포 주소)은 game-hub 커밋 050e01d. verify 6단계 PASS
- 미해결: 자동 배포 첫 실행은 이 커밋을 push 한 뒤(배포 키·`authorized_keys`·Secrets 세팅 후 Run workflow). 로비 문 → 화이트보드 → 「로비로」 왕복·두 브라우저 낙서는 배포 주소에서 확인 전. reviewer 는 안 돌림(game-hub 에서 리뷰받은 스크립트·워크플로와 같은 모양)
- 다음 작업: 서버가 죽는 주소 고치기(후보 일감 맨 위) → 사용자 플레이 피드백

### 2026-10-14 — game-hub 입장 계약 v3 반영
- 완료: `client/lobby-link.ts` 가 `hub_name`·`hub_room` 을 읽는다(자체 `name`·`room` 보다 먼저). 테스트 3개 추가 → 32개. CLAUDE.md 불변식 4 를 v3 로. `bash scripts/verify.sh` PASS. 계약 자가 점검: ①②③⑥⑦ 은 v1 때와 같음(복귀 경로 코드 변경 없음), ④ `hub_name=<b>철수</b>` 가 이름 칸에 글자 그대로 보이는 것을 `shot.sh` 로 확인 + 단위 테스트, ⑤ `hub_room` 선택·이상한 값 거르기는 단위 테스트(서버 `roomName` 은 기존 그대로)
- 미해결: 두 창을 `&hub_room=abc234` 로 열어 같은 방에 모이는지는 실제 브라우저로 보지 못함(방 선택 로직은 테스트, 서버 방 분리는 기존 ws 테스트). 로비 문에서 들어와 돌아가는 왕복도 사람 확인 필요
- 다음 작업: 사용자 플레이 피드백 반영

### 2026-10-14 — `/next` · `/wrap-up` 한국어 답변
- 완료: `.claude/commands/next.md` · `wrap-up.md` 첫 줄에 한국어 답변 지시 추가. `bash scripts/verify.sh` PASS
- 미해결: 실제로 한국어로 답하는지는 다음 세션의 `/next` 에서 확인
- 다음 작업: 사용자 플레이 피드백 반영

### 2026-10-13 — 하네스 적용 + 첫 판 (요구 1~5)
- 완료: `harness_default` 코드 프로파일 적용, CLAUDE.md 채움(불변식 4개). `shared/`(월드 배치·물리·프로토콜) · `server/`(Room·ws·배포 진입점) · `client/`(렌더·입력·낙서면·아바타·네트워크·로비 링크). verify 에 typecheck(quick)·unit tests·build(full) 등록, Stop 훅 `CODE_PATHS` 갱신, `scripts/shot.sh` 추가. `bash scripts/verify.sh` 6단계 PASS, 테스트 27개(물리·발판 도달 가능성·프로토콜 검증·Room·실제 ws 연결 2명). 테스트가 모서리 발판 간격 오류(1.35 vs 1.325 m)를 잡아 발판 크기 공식으로 수정. `shot.sh "/?demo"` 로 기둥·바닥·상자·아바타 낙서 렌더 확인, 콘솔 오류 없음. Vite 개발 서버 경유 `/ws` 중계·배포 서버(`npm start`) 정적 파일 + `/ws` 를 node 스크립트로 확인
- 미해결: 실제 마우스·키보드로 걷기·점프·발판 오르기·그리기 감각은 보지 못함(헤드리스는 입력 불가, 로직은 단위 테스트로만). 브라우저 두 개 동시 플레이도 사람이 확인해야 함. 커밋 안 함
- 다음 작업: 사용자 플레이 피드백 반영

### 2026-10-13 — game-hub 입장 계약 v1 반영
- 완료: `client/lobby-link.ts` 를 계약 v1 에 맞춤 — `hub_return` 으로 이름 변경, 복귀 URL 을 정규화 없이 그대로 사용. 테스트 2개 추가(불투명 값 보존 · 옛 `return` 무시) → 29개. CLAUDE.md 불변식 4 가 계약 문서를 가리키게 수정. 계약 자가 점검 5항목: ① `?hub_return=…` 으로 정상 시작 ② 나가기 = 값 그대로 이동 ③ 없으면 버튼 숨김 ④ `?room=x&hub_return=…` 처럼 자기 쿼리와 함께 동작 ⑤ game-hub import 없음 — ①③ 은 화면, ②④ 는 단위 테스트, ⑤ 는 코드 검색으로 확인
- 미해결: 실제 로비 문에서 들어와 돌아가는 왕복은 game-hub 문 입장 구현 뒤에 확인
- 다음 작업: 사용자 플레이 피드백 반영
