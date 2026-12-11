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

/* ---------- 어려움 ---------- */
test('어려움 · 삼목: 상대가 어떤 수를 두어도 절대 지지 않는다 (모든 경우 탐색)', () => {
  let games = 0;
  /* 상대(사람)의 가능한 모든 수를 하나하나 따라가며, 컴퓨터는 매번 어려움으로 응수 */
  function explore(b, toMove, cpuColor, seed) {
    if (toMove === cpuColor) {
      const p = AI.chooseMove(b, cpuColor, 'hard', seeded(seed));
      const mv = E.place(b, cpuColor, p.r, p.c);
      if (!mv.win && !mv.full) explore(b, E.other(cpuColor), cpuColor, seed + 1); else games++;
      E.undo(b); return;
    }
    for (const p of E.legalMoves(b)) {
      const mv = E.place(b, toMove, p.r, p.c);
      assert.ok(!mv.win, '컴퓨터가 졌어요: ' + JSON.stringify(b.moves));
      if (!mv.full) explore(b, cpuColor, cpuColor, seed + p.r * 3 + p.c); else games++;
      E.undo(b);
    }
  }
  for (const seed of [1, 2, 3]) {
    explore(E.createBoard('sam'), B, W, seed);   // 사람이 먼저
    explore(E.createBoard('sam'), W, W, seed);   // 컴퓨터가 먼저
  }
  assert.ok(games > 500, `살펴본 판 ${games}`);
});

test('어려움 · 삼목: 먼저 두면 쉬움을 상대로 지지 않고 절반 넘게 이긴다', () => {
  let win = 0, lose = 0;
  for (let g = 0; g < 60; g++) {
    const rnd = seeded(900 + g), b = E.createBoard('sam');
    let color = W, mv;
    do { const p = AI.chooseMove(b, color, color === W ? 'hard' : 'easy', rnd); mv = E.place(b, color, p.r, p.c); color = E.other(color); } while (!mv.win && !mv.full);
    if (mv.win) mv.color === W ? win++ : lose++;
  }
  assert.equal(lose, 0); assert.ok(win >= 30, `이긴 판 ${win}/60`);
});

test('어려움이 보통보다 자주 이긴다 (사목 6×6 · 사목 낙하 · 오목 13×13)', () => {
  let hard = 0, normal = 0;
  for (const [mode, size] of [['sa'], ['sadrop'], ['omok', 13]]) for (let g = 0; g < 12; g++) {
    const rnd = seeded(300 + g), b = E.createBoard(mode, size);
    const lv = { [B]: g % 2 ? 'hard' : 'normal', [W]: g % 2 ? 'normal' : 'hard' };
    let color = B, mv;
    do { const p = AI.chooseMove(b, color, lv[color], rnd); mv = E.place(b, color, p.r, p.c); color = E.other(color); } while (!mv.win && !mv.full);
    if (mv.win) (lv[mv.color] === 'hard' ? hard++ : normal++);
  }
  assert.ok(hard > normal * 2 && hard >= 6, `어려움 ${hard}승 · 보통 ${normal}승`);
});

test('어려움: 양수걸이(이길 칸 2개)를 만들어 이긴다', () => {
  const b = E.createBoard('sa');
  play(b, [[W, 1, 1], [B, 5, 0], [W, 1, 2], [B, 5, 5], [W, 2, 1], [B, 0, 5]]);
  const p = AI.chooseMove(b, W, 'hard', seeded(4));
  E.place(b, W, p.r, p.c);
  assert.ok(E.immediateWins(b, W).length >= 2, '양수걸이 ' + JSON.stringify(p));
});

test('어려움 · 오목 13×13도 빠르게 둔다', () => {
  const b = E.createBoard('omok', 13), rnd = seeded(5);
  let color = B, slowest = 0;
  for (let i = 0; i < 40; i++) {
    const t = Date.now(), p = AI.chooseMove(b, color, 'hard', rnd); slowest = Math.max(slowest, Date.now() - t);
    const mv = E.place(b, color, p.r, p.c); if (mv.win || mv.full) break; color = E.other(color);
  }
  assert.ok(slowest < 400, `가장 오래 걸린 수 ${slowest}ms`);
});
