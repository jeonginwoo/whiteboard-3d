// game-hub 로비와의 입장 계약 v4 (game-hub `docs/game-entry-contract.md`).
// 로비는 이 페이지 URL 에 hub_ 파라미터를 붙여 이동시키고, 게임은 나갈 때 hub_return 으로 그대로 이동한다.
//   ?hub_return=<복귀 URL>  불투명한 값 — 해석·수정 없이 그대로 쓴다. http(s) 가 아니면 무시(계약 MAY)
//   ?hub_name=<이름>        (v2) 이름 칸을 미리 채운다. 표시용 힌트일 뿐 — 서버가 cleanName 으로 다시 거른다
//   ?hub_room=<방 코드>     (v3) 같은 로비 방에서 온 사람끼리 같은 화이트보드. 서버 roomName 이 다시 거른다
//   ?hub_token=<로그인 토큰> (v4) 로그인한 사람만. 여기서는 꺼내기만 한다 — 진짜인지는 게임 서버가 검증한다
//                           (server/hub-auth.ts). 읽자마자 주소창에서 지우고(stripHubToken), 게임 서버 말고는
//                           어디에도 보내지 않고, 저장하지도 로그에 남기지도 않는다. 없거나 틀리면 손님
// 아래는 이 게임 자체 파라미터다 (게임 단독 실행용). hub_ 값이 있으면 그쪽이 먼저다.
// hub_ 접두어는 로비 예약이라 자기 파라미터에 쓰지 않는다.
//   ?name=<표시 이름>   있으면 이름 칸을 미리 채운다
//   ?room=<방 이름>     같은 방끼리 같은 화이트보드 (없으면 main)

export interface LobbyLink {
  returnUrl: string | null;
  name: string | null;
  room: string;
  /** 검증 전의 값 — 이것만으로는 아무 증거가 못 된다 */
  token: string | null;
}

/** 서버 `roomName` 과 같은 규칙 — 영숫자·-·_ 1~32자 */
const ROOM_RE = /^[\w-]{1,32}$/;
/** 서명된 JWT 는 수백 자 — 터무니없이 긴 값은 서버로 보내지 않는다 */
const TOKEN_MAX = 4096;

/**
 * 쿼리에서 hub_token 만 뺀다. 나머지는 글자 하나 바꾸지 않는다 (다시 인코딩하지 않음).
 * 뺄 것이 없으면 null — 주소창을 건드릴 필요가 없다는 뜻.
 */
export function stripHubToken(search: string): string | null {
  const parts = search.replace(/^\?/, '').split('&');
  // 이름은 parseLobbyLink(URLSearchParams)와 같은 방식으로 풀어서 비교한다 — `hub%5Ftoken` 도 지워지게
  const kept = parts.filter((p) => new URLSearchParams(p).keys().next().value !== 'hub_token');
  if (kept.length === parts.length) return null;
  return kept.length ? `?${kept.join('&')}` : '';
}

export function parseLobbyLink(search: string): LobbyLink {
  const q = new URLSearchParams(search);
  const ret = q.get('hub_return');
  const token = q.get('hub_token');
  const room = [q.get('hub_room'), q.get('room')].find((r) => r && ROOM_RE.test(r));
  return {
    returnUrl: ret && /^https?:/i.test(ret) ? ret : null,
    name: q.get('hub_name')?.trim() || q.get('name')?.trim() || null,
    room: room ?? 'main',
    token: token && token.length <= TOKEN_MAX ? token : null,
  };
}
