/* 퀴즈 오목 여러 판 승부 테스트 — 실행: node --test games/omok/test/*.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const F = require('../js/flow.js');
const { BLACK: B, WHITE: W } = E;
const Q = [{ q: 'a', a: '1' }, { q: 'b', a: '2' }, { q: 'c', a: '3' }];
const LU = { order: [1, 2], black: [1], white: [2] };

/* 지금 판을 color가 삼목 윗줄로 이기게 진행 */
function winGame(m, color) {
  const g = m.current;
  const mine = [[0, 0], [0, 1], [0, 2]], theirs = [[2, 0], [1, 2], [2, 1]];
  let i = 0, j = 0;
  while (g.phase !== 'over') {
    const t = F.turn(g);
    F.answer(g, true);
    const [r, c] = t.color === color ? mine[i++] : theirs[j++];
    F.place(g, r, c);
  }
  F.finishGame(m);
}
function drawGame(m, extraCorrectFor) {
  const g = m.current;
  if (extraCorrectFor && F.turn(g).color !== extraCorrectFor) { F.answer(g, false); F.next(g); }
  F.answer(g, true); F.place(g, 1, 1);   // 맞힌 문제 1개 차이를 만든 뒤 판 끝내기
  F.endNow(g); F.finishGame(m);
}

test('1판 승부: 한 판 이기면 끝', () => {
  const m = F.createMatch({ mode: 'sam', bestOf: 1, lineup: LU, first: B, questions: Q });
  winGame(m, W);
  assert.equal(m.done, true); assert.equal(m.champion, W); assert.equal(F.nextGame(m), null);
});

test('3판 2승: 2승 먼저 하면 우승, 판마다 선공 교대', () => {
  const m = F.createMatch({ mode: 'sam', bestOf: 3, lineup: LU, first: B, questions: Q });
  assert.equal(F.winsNeeded(m), 2);
  winGame(m, B); assert.equal(m.done, false);
  const g2 = F.nextGame(m); assert.equal(g2.first, W); assert.equal(F.turn(g2).color, W);
  winGame(m, B);
  assert.equal(m.done, true); assert.equal(m.champion, B); assert.deepEqual(m.wins, { 1: 2, 2: 0 });
  assert.equal(m.games.length, 2);
});

test('5판 3승: 2:2 후 마지막 판 승자가 우승', () => {
  const m = F.createMatch({ mode: 'sam', bestOf: 5, lineup: LU, first: B, questions: Q });
  for (const c of [B, W, B, W]) { winGame(m, c); assert.equal(m.done, false); F.nextGame(m); }
  winGame(m, W);
  assert.equal(m.champion, W); assert.equal(m.games.length, 5);
});

test('비긴 판이 섞여 판 수를 다 쓰면: 승수 → 맞힌 수 → 무승부', () => {
  const m = F.createMatch({ mode: 'sam', bestOf: 3, lineup: LU, first: B, questions: Q });
  drawGame(m); F.nextGame(m); drawGame(m); F.nextGame(m); winGame(m, W);
  assert.equal(m.done, true); assert.equal(m.champion, W); assert.equal(m.decidedBy, 'wins');

  const n = F.createMatch({ mode: 'sam', bestOf: 1, lineup: LU, first: B, questions: Q });
  drawGame(n, W);                           // 백만 1문제 맞힘
  assert.equal(n.current.winner, W);        // 판 끝내기 = 맞힌 수로 판 승자
  assert.equal(n.champion, W);

  const d = F.createMatch({ mode: 'sam', bestOf: 1, lineup: LU, first: B, questions: Q });
  F.endNow(d.current); F.finishGame(d);
  assert.equal(d.champion, 0); assert.equal(d.decidedBy, 'draw');
});

test('같은 판을 두 번 기록하지 않음', () => {
  const m = F.createMatch({ mode: 'sam', bestOf: 3, lineup: LU, first: B, questions: Q });
  winGame(m, B);
  assert.equal(F.finishGame(m), false);
  assert.equal(m.games.length, 1);
});

test('모둠 누적 기록과 대국 배지', () => {
  const m = F.createMatch({ mode: 'sam', bestOf: 3, lineup: LU, first: B, questions: Q });
  winGame(m, B); F.nextGame(m); winGame(m, B);
  assert.equal(m.groupTotals[1].decisive, 2);
  assert.equal(m.groupTotals[1].stones, 6);
  assert.deepEqual(F.matchAwards(m).decisive, [1]);
});

test('판마다 다시 섞기', () => {
  let k = 0; const rnd = () => [0.9, 0.1, 0.5, 0.3, 0.7, 0.2][k++ % 6];
  const m = F.createMatch({ mode: 'sam', bestOf: 3, groups: 6, reshuffle: true, first: B, questions: Q, rnd });
  const before = m.current.lineup.order.join();
  F.endNow(m.current); F.finishGame(m);
  F.nextGame(m);
  assert.equal(m.current.lineup.order.length, 6);
  assert.notEqual(m.current.lineup.order.join(), before);
  const keep = F.createMatch({ mode: 'sam', bestOf: 3, groups: 6, first: B, questions: Q });
  const l1 = keep.current.lineup; F.endNow(keep.current); F.finishGame(keep); F.nextGame(keep);
  assert.equal(keep.current.lineup, l1);
});
