import { describe, expect, it } from 'vitest';
import { parseLobbyLink, stripHubToken } from '../client/lobby-link.ts';
import { continuesStroke, hexColor, movedEnough, roundUv, uvToPx } from '../client/paint-math.ts';
import { facePixels, faceSizes } from '../shared/world.ts';

describe('paint-math', () => {
  it('UV → 픽셀은 v 를 뒤집는다', () => {
    expect(uvToPx([0, 0], 100, 50)).toEqual([0, 50]);
    expect(uvToPx([1, 1], 100, 50)).toEqual([100, 0]);
  });

  it('hexColor 는 6자리', () => {
    expect(hexColor(0x00ff00)).toBe('#00ff00');
    expect(hexColor(0)).toBe('#000000');
  });

  it('roundUv 는 소수 4자리', () => {
    expect(roundUv([0.123456, 0.98765])).toEqual([0.1235, 0.9877]);
  });

  it('다른 면이나 이음매를 넘어가면 획을 끊는다', () => {
    const prev = { s: 'ball:0', uv: [0.98, 0.5] as [number, number] };
    expect(continuesStroke(null, 'ball:0', [0.5, 0.5])).toBe(false);
    expect(continuesStroke(prev, 'ball:0', [0.97, 0.52])).toBe(true);
    expect(continuesStroke(prev, 'ball:0', [0.01, 0.5])).toBe(false);
    expect(continuesStroke(prev, 'pillar:4', [0.97, 0.5])).toBe(false);
  });

  it('붓 굵기의 1/3 미만 움직임은 무시한다', () => {
    expect(movedEnough([0.5, 0.5], [0.5, 0.5], [4, 10], 0.05)).toBe(false);
    expect(movedEnough([0.5, 0.5], [0.51, 0.5], [4, 10], 0.05)).toBe(true); // 4 cm
  });
});

describe('낙서면 크기', () => {
  it('상자는 6면, 원기둥 3면, 구 1면 (three.js 그룹 순서)', () => {
    expect(faceSizes('box', [1, 2, 3])).toEqual([[3, 2], [3, 2], [1, 3], [1, 3], [1, 2], [1, 2]]);
    expect(faceSizes('cylinder', [1, 2, 1])).toHaveLength(3);
    expect(faceSizes('sphere', [2, 2, 2])).toHaveLength(1);
  });

  it('픽셀 크기는 8 ~ 2048 로 자른다', () => {
    expect(facePixels(0.01, 32)).toBe(8);
    expect(facePixels(100, 128)).toBe(2048);
    expect(facePixels(4, 128)).toBe(512);
  });
});

describe('로비 입장 쿼리 (game-hub 계약 v4)', () => {
  it('hub_token 은 꺼내기만 한다 — 엉터리여도 나머지는 그대로 읽히고, 없거나 터무니없이 길면 null', () => {
    const l = parseLobbyLink('?hub_return=http%3A%2F%2Fh%2F&hub_name=a&hub_room=abc234&hub_token=abc');
    expect(l).toEqual({ returnUrl: 'http://h/', name: 'a', room: 'abc234', token: 'abc' });
    expect(parseLobbyLink('?hub_token=').token).toBeNull();
    expect(parseLobbyLink(`?hub_token=${'x'.repeat(5000)}`).token).toBeNull();
  });

  it('hub_token 만 주소에서 빼고 나머지는 글자 그대로 둔다', () => {
    expect(stripHubToken('?hub_return=http%3A%2F%2Fh%2F%3Fa%3D%7E&hub_token=x.y.z&room=r1'))
      .toBe('?hub_return=http%3A%2F%2Fh%2F%3Fa%3D%7E&room=r1');
    expect(stripHubToken('?hub_token=x.y.z')).toBe('');
    expect(stripHubToken('?hub_token')).toBe('');
    expect(stripHubToken('?room=r1&hub%5Ftoken=x.y.z')).toBe('?room=r1');
  });

  it('hub_token 이 없으면 주소를 건드리지 않는다 (비슷한 이름·값 안의 글자 포함)', () => {
    expect(stripHubToken('')).toBeNull();
    expect(stripHubToken('?room=r1&hub_tokens=1&hub_return=http%3A%2F%2Fh%2F%3Fhub_token%3Dq')).toBeNull();
  });

  it('hub_name · hub_room 을 읽고, 자체 name · room 보다 먼저 쓴다', () => {
    const l = parseLobbyLink('?room=r1&name=x&hub_return=http%3A%2F%2Fh%2F&hub_name=%20%EC%98%81%ED%9D%AC%20&hub_room=abc234');
    expect(l).toEqual({ returnUrl: 'http://h/', name: '영희', room: 'abc234', token: null });
  });

  it('hub_name 은 글자 그대로 — 태그를 해석하지 않는다', () => {
    expect(parseLobbyLink('?hub_name=%3Cb%3E%EC%B2%A0%EC%88%98%3C%2Fb%3E').name).toBe('<b>철수</b>');
  });

  it('hub_room 이 비었거나 이상하면 자체 room, 그것도 없으면 main', () => {
    expect(parseLobbyLink('?hub_room=..%2F..&room=r1').room).toBe('r1');
    expect(parseLobbyLink('?hub_room=&hub_name=%20%20').room).toBe('main');
    expect(parseLobbyLink('?hub_room=&hub_name=%20%20').name).toBeNull();
  });

  it('hub_return · name · room 을 읽는다', () => {
    const l = parseLobbyLink('?hub_return=http%3A%2F%2Flocalhost%3A5173%2F&name=%EC%B2%A0%EC%88%98&room=r1');
    expect(l).toEqual({ returnUrl: 'http://localhost:5173/', name: '철수', room: 'r1', token: null });
  });

  it('복귀 URL 은 불투명 — 정규화·수정 없이 그대로 돌려준다', () => {
    const raw = 'HTTP://Example.com:80/a/../lobby?door=3&x=%7E#spawn';
    const l = parseLobbyLink(`?room=r1&hub_return=${encodeURIComponent(raw)}`);
    expect(l.returnUrl).toBe(raw);
  });

  it('예전 이름 return 은 읽지 않는다', () => {
    expect(parseLobbyLink('?return=http%3A%2F%2Fx%2F').returnUrl).toBeNull();
  });

  it('http(s) 가 아닌 복귀 주소와 이상한 방 이름은 버린다', () => {
    const l = parseLobbyLink('?hub_return=javascript%3Aalert(1)&room=../x');
    expect(l.returnUrl).toBeNull();
    expect(l.room).toBe('main');
    expect(l.name).toBeNull();
  });
});
