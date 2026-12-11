/* 퀴즈 오목 진행 흐름 테스트 — 실행: node --test games/omok/test/flow.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const F = require('../js/flow.js');
const { BLACK: B, WHITE: W } = E;

const Q = [
  { q: '1+1은?', a: '2', ch: ['1', '2', '3', '4'], ci: 1 },
  { q: '우리나라 수도는?', a: '서울' },
  { q: '사과 색은?', a: '빨강', ch: ['파랑', '빨강', '검정', '하양'], ci: 1 }
];
const game = (o = {}) => F.createGame({ mode: 'sam', groups: 2, first: B, lineup: { order: [1, 2], black: [1], white: [2] }, questions: Q, ...o });

test('정답을 맞히기 전에는 돌을 놓을 수 없음', () => {
  const g = game();
  assert.equal(g.phase, 'question');
  assert.equal(F.place(g, 0, 0), null);
  assert.equal(g.board.moves.length, 0);
});

test('정답 → 돌 놓기 → 다음 색 차례, 새 문제', () => {
  const g = game();
  const q1 = g.q;
  F.answer(g, true);
  assert.equal(g.phase, 'place');
  assert.equal(F.place(g, 5, 5), null);          // 판 밖은 무시, 단계 유지
  assert.equal(g.phase, 'place');
  const mv = F.place(g, 1, 1);
  assert.equal(mv.color, B); assert.equal(mv.group, 1);
  assert.equal(g.phase, 'question'); assert.equal(F.turn(g).color, W);
  assert.notEqual(g.q, q1);
  assert.equal(F.place(g, 0, 0), null);          // 다시 문제 단계라 못 놓음
});

test('오답 → 정답 공개(wrong) → 돌 없이 다음 차례', () => {
  const g = game();
  F.answer(g, false);
  assert.equal(g.phase, 'wrong');
  assert.equal(F.place(g, 0, 0), null);
  F.next(g);
  assert.equal(g.phase, 'question'); assert.equal(F.turn(g).color, W);
  assert.equal(g.board.moves.length, 0);
  assert.deepEqual(g.stats[1], { asked: 1, correct: 0, stones: 0, blocks: 0 });
});

test('객관식 자동 채점', () => {
  const g = game({ questions: [Q[0]] });
  assert.equal(F.isChoice(F.question(g)), true);
  assert.equal(F.check(g, 1), true); assert.equal(F.check(g, 0), false);
  const h = game({ questions: [Q[1]] });
  assert.equal(F.isChoice(F.question(h)), false);
});

test('삼목 승리 → over, 결정적 한 수 모둠 기록', () => {
  const g = game();
  const moves = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]; // 흑 윗줄 완성
  for (const [r, c] of moves) { F.answer(g, true); F.place(g, r, c); }
  assert.equal(g.phase, 'over'); assert.equal(g.winner, B); assert.equal(g.outcome, 'line');
  assert.equal(g.decisive, 1);
  assert.equal(F.answer(g, true), false);
  assert.deepEqual(F.awards(g).decisive, [1]);
});

test('막아낸 수와 철벽 수비 배지', () => {
  const g = game();
  for (const [r, c] of [[0, 0], [1, 1], [0, 1], [0, 2]]) { F.answer(g, true); F.place(g, r, c); }
  assert.equal(g.stats[2].blocks, 1);
  assert.deepEqual(F.awards(g).wall, [2]);
});

test('판이 가득 차면 맞힌 문제 수로 승부', () => {
  const g = game();
  F.answer(g, false); F.next(g);                  // 흑 오답 1번 → 백이 더 많이 맞힘
  const seq = [[1, 1], [0, 0], [0, 1], [2, 1], [1, 0], [1, 2], [0, 2], [2, 0], [2, 2]];
  // 백 먼저(흑 오답 후) — 줄이 안 생기도록 구성
  for (const [r, c] of seq) { F.answer(g, true); const mv = F.place(g, r, c); assert.ok(mv); }
  assert.equal(g.phase, 'over'); assert.equal(g.outcome, 'full');
  assert.equal(g.colorCorrect[W], 5); assert.equal(g.colorCorrect[B], 4);
  assert.equal(g.winner, W);
});

test('되돌리기: 놓은 돌 → 다시 놓기 단계, 오답 → 다시 문제 단계', () => {
  const g = game();
  F.answer(g, true); F.place(g, 1, 1);
  F.undo(g);
  assert.equal(g.phase, 'place'); assert.equal(g.board.moves.length, 0); assert.equal(F.turn(g).color, B);
  F.undo(g);
  assert.equal(g.phase, 'question'); assert.equal(g.stats[1].correct, 0);
  assert.equal(F.undo(g), false);
  F.answer(g, false); F.next(g); F.undo(g);
  assert.equal(g.phase, 'wrong'); assert.equal(F.turn(g).color, B);
});

test('판 끝내기 · 차례 넘기기 · 다른 문제', () => {
  const g = game({ questions: Q });
  const q0 = g.q; F.swapQuestion(g); assert.notEqual(g.q, q0);
  F.pass(g); assert.equal(F.turn(g).color, W);
  F.answer(g, true); F.place(g, 1, 1);
  F.endNow(g); assert.equal(g.phase, 'over'); assert.equal(g.outcome, 'ended'); assert.equal(g.winner, W);
});

test('모둠 6개: 흑백 교대 + 모둠 순환이 문제 흐름에서도 유지', () => {
  const g = F.createGame({ mode: 'omok', groups: 6, first: B, questions: Q });
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const t = F.turn(g); seen.push(t);
    if (i % 3 === 0) { F.answer(g, false); F.next(g); }
    else { F.answer(g, true); const L = E.legalMoves(g.board), p = L[(i * 7) % L.length]; F.place(g, p.r, p.c); }
  }
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i].color, seen[i - 1].color);
  assert.deepEqual(seen.filter(s => s.color === B).map(s => s.group).slice(0, 3), g.lineup.black);
  assert.deepEqual(seen.filter(s => s.color === W).map(s => s.group).slice(0, 3), g.lineup.white);
});

test('문제 덱: 다 쓰면 다시 섞고 같은 문제가 연달아 나오지 않음', () => {
  const g = game();
  const order = [g.q];
  for (let i = 0; i < 30; i++) { F.answer(g, false); F.next(g); order.push(g.q); }
  for (let i = 1; i < order.length; i++) assert.notEqual(order[i], order[i - 1]);
  assert.deepEqual([...new Set(order)].sort(), [0, 1, 2]);
});

test('사목 낙하 모드도 열만 고르면 놓임', () => {
  const g = game({ mode: 'sadrop' });
  F.answer(g, true);
  const mv = F.place(g, 0, 3);
  assert.deepEqual([mv.r, mv.c], [5, 3]);
});

/* ---------- 칸 먼저 고르기 (삼목 옵션) ---------- */
test('칸 먼저: 칸을 고른 뒤 문제, 정답이면 그 칸에 자동으로 놓임', () => {
  const g = game({ cellFirst: true });
  assert.equal(g.phase, 'pick');
  assert.equal(F.answer(g, true), false);           // 칸을 고르기 전에는 답할 수 없음
  assert.equal(F.place(g, 0, 0), null);
  assert.ok(F.pick(g, 1, 1));
  assert.equal(g.phase, 'question'); assert.deepEqual(g.pending, { r: 1, c: 1 });
  F.answer(g, true);
  assert.equal(g.board.cells[4], B);
  assert.equal(g.phase, 'pick'); assert.equal(F.turn(g).color, W);   // 다음 색이 칸을 고를 차례
});

test('칸 먼저: 오답이면 찜한 칸은 비고, 다음 차례도 칸부터', () => {
  const g = game({ cellFirst: true });
  F.pick(g, 0, 0); F.answer(g, false);
  assert.equal(g.phase, 'wrong'); assert.equal(g.board.moves.length, 0);
  F.next(g);
  assert.equal(g.phase, 'pick'); assert.equal(g.pending, null); assert.equal(F.turn(g).color, W);
  assert.equal(F.pick(g, 5, 5), false);             // 판 밖
});

test('칸 먼저: 되돌리기는 한 단계씩 (정답 → 문제 → 칸 고르기)', () => {
  const g = game({ cellFirst: true });
  F.pick(g, 2, 2); F.answer(g, true);
  F.undo(g); assert.equal(g.phase, 'question'); assert.deepEqual(g.pending, { r: 2, c: 2 }); assert.equal(g.board.moves.length, 0);
  F.undo(g); assert.equal(g.phase, 'pick'); assert.equal(g.pending, null);
});

test('칸 먼저: 줄을 완성하면 바로 승리', () => {
  const g = game({ cellFirst: true });
  for (const [r, c] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]) { F.pick(g, r, c); F.answer(g, true); }
  assert.equal(g.phase, 'over'); assert.equal(g.winner, B); assert.equal(g.outcome, 'line');
});

test('쉬는 시간 놀이(noQuiz): 문제 없이 바로 돌 놓기, 흑백 교대', () => {
  const g = F.createGame({ mode: 'sam', first: B, lineup: { order: [1, 2], black: [1], white: [2] }, questions: [], noQuiz: true });
  assert.equal(g.phase, 'place');
  F.place(g, 0, 0); assert.equal(g.phase, 'place'); assert.equal(F.turn(g).color, W);
  F.place(g, 1, 1); F.place(g, 0, 1); F.place(g, 2, 2); F.place(g, 0, 2);
  assert.equal(g.phase, 'over'); assert.equal(g.winner, B);
  F.undo(g); assert.equal(g.phase, 'place'); assert.equal(g.board.moves.length, 4);
});
