/* 퀴즈 오목 컴퓨터 대결 자동 테스트 — 실행: node --test games/omok/test/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const AI = require('../js/ai.js');
const { BLACK: B, WHITE: W } = E;

/* 재현 가능한 난수 */
const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const play = (b, list) => list.forEach(([color, r, c]) => E.place(b, color, r, c));

test('보통: 바로 이길 수 있으면 이긴다', () => {
  const b = E.createBoard('sam');
  play(b, [[W, 0, 0], [B, 1, 0], [W, 0, 1], [B, 2, 2]]);
  assert.deepEqual(AI.chooseMove(b, W, 'normal', seeded(1)), { r: 0, c: 2 });
});

test('보통: 상대가 바로 이기는 칸은 막는다', () => {
  const b = E.createBoard('sa');
  play(b, [[B, 5, 0], [W, 0, 5], [B, 5, 1], [W, 0, 4], [B, 5, 2]]);
  /* 흑이 5행 0~2를 가짐 → 5행 3을 막아야 함 (백은 아직 바로 이길 수 없음) */
  assert.deepEqual(AI.chooseMove(b, W, 'normal', seeded(2)), { r: 5, c: 3 });
});

test('보통 · 낙하: 상대가 바로 위 칸에서 이기게 되는 열에는 두지 않는다', () => {
  const b = E.createBoard('sadrop');
  /* 5행: _ W W B W / 4행: _ B B B W → 백이 0열에 두면 4행 0열이 열려 흑이 이김 */
  for (const [color, c] of [[W, 1], [W, 2], [B, 3], [W, 4], [B, 1], [B, 2], [B, 3], [W, 4]]) E.place(b, color, 0, c);
  assert.equal(E.immediateWins(b, B).length, 0);
  for (let s = 1; s <= 20; s++) {
    const mv = AI.chooseMove(b, W, 'normal', seeded(s));
    assert.ok(E.canPlace(b, mv.r, mv.c)); assert.notEqual(mv.c, 0);
  }
});

test('삼목 보통끼리 두면 대부분 비긴다 (실수 없이 막기)', () => {
  let draws = 0;
  for (let g = 0; g < 60; g++) {
    const rnd = seeded(100 + g), b = E.createBoard('sam');
    let color = B, mv;
    do { const p = AI.chooseMove(b, color, 'normal', rnd); mv = E.place(b, color, p.r, p.c); color = E.other(color); } while (!mv.win && !mv.full);
    if (!mv.win) draws++;
  }
  assert.ok(draws >= 45, `비긴 판 ${draws}/60`);
});

test('모든 모드에서 끝까지 두어도 둘 수 없는 칸을 고르지 않는다', () => {
  for (const [mode, size] of [['sam'], ['sa'], ['omok', 9], ['omok', 13], ['sadrop']]) {
    for (const level of ['easy', 'normal']) {
      for (let g = 0; g < 8; g++) {
        const rnd = seeded(g * 7 + 1), b = E.createBoard(mode, size);
        let color = B, mv;
        do {
          const p = AI.chooseMove(b, color, level, rnd);
          assert.ok(p && E.canPlace(b, p.r, p.c), `${mode} ${level}: ${JSON.stringify(p)}`);
          mv = E.place(b, color, p.r, p.c); color = E.other(color);
        } while (!mv.win && !mv.full);
      }
    }
  }
});

test('보통이 쉬움보다 훨씬 자주 이긴다 (사목 6×6)', () => {
  let normal = 0, easy = 0;
  for (let g = 0; g < 40; g++) {
    const rnd = seeded(500 + g), b = E.createBoard('sa');
    const lv = { [B]: g % 2 ? 'normal' : 'easy', [W]: g % 2 ? 'easy' : 'normal' };
    let color = g % 2 ? W : B, mv;
    do { const p = AI.chooseMove(b, color, lv[color], rnd); mv = E.place(b, color, p.r, p.c); color = E.other(color); } while (!mv.win && !mv.full);
    if (mv.win) (lv[mv.color] === 'normal' ? normal++ : easy++);
  }
  assert.ok(normal > easy * 3, `보통 ${normal}승 · 쉬움 ${easy}승`);
});

test('정답률: 쉬움 < 보통, 판이 가득 차면 null', () => {
  const rnd = seeded(9); let e = 0, n = 0;
  for (let i = 0; i < 2000; i++) { if (AI.answers('easy', rnd)) e++; if (AI.answers('normal', rnd)) n++; }
  assert.ok(e < n && e > 900 && n < 1700);
  const b = E.createBoard('sam');
  play(b, [[B, 0, 0], [W, 0, 1], [B, 0, 2], [B, 1, 0], [W, 1, 1], [B, 1, 2], [W, 2, 0], [B, 2, 1], [W, 2, 2]]);
  assert.equal(AI.chooseMove(b, W, 'normal'), null);
});
