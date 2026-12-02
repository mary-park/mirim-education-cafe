/* 퀴즈 오목 판 엔진 자동 테스트 — 실행: node --test games/omok/test/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const { BLACK: B, WHITE: W } = E;

/* 정해진 순서로 나오는 난수 (재현 가능한 테스트용) */
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const play = (b, list) => list.map(([color, r, c]) => E.place(b, color, r, c));

test('판 모드 크기와 N', () => {
  const s = E.createBoard('sam'); assert.deepEqual([s.rows, s.cols, s.n, s.gravity], [3, 3, 3, false]);
  const a = E.createBoard('sadrop'); assert.deepEqual([a.rows, a.cols, a.n, a.gravity], [6, 7, 4, true]);
  const f = E.createBoard('sa'); assert.deepEqual([f.rows, f.cols, f.n, f.gravity], [6, 6, 4, false]);
  assert.deepEqual(Object.keys(E.MODES), ['sam', 'sa', 'omok', 'sadrop']); // 낙하는 맨 뒤
  for (const size of [9, 11, 13]) assert.equal(E.createBoard('omok', size).rows, size);
  assert.equal(E.createBoard('omok').rows, 9);
  assert.throws(() => E.createBoard('omok', 15));
  assert.throws(() => E.createBoard('zzz'));
});

test('삼목: 가로·세로·두 대각선 승리', () => {
  const lines = [
    [[0, 0], [0, 1], [0, 2]], [[0, 1], [1, 1], [2, 1]],
    [[0, 0], [1, 1], [2, 2]], [[0, 2], [1, 1], [2, 0]]
  ];
  for (const line of lines) {
    const b = E.createBoard('sam');
    const res = line.map(([r, c]) => E.place(b, B, r, c));
    assert.equal(res[0].win, null); assert.equal(res[1].win, null);
    assert.equal(res[2].win.length, 3);
    assert.equal(E.winner(b), B);
  }
});

test('이미 돌이 있거나 판 밖이면 놓을 수 없음', () => {
  const b = E.createBoard('sam');
  assert.ok(E.place(b, B, 1, 1));
  assert.equal(E.place(b, W, 1, 1), null);
  assert.equal(E.place(b, W, 3, 0), null);
  assert.equal(E.place(b, W, -1, 0), null);
  assert.throws(() => E.place(b, 3, 0, 0));
});

test('삼목: 판이 가득 차면 full, 승자 없음', () => {
  const b = E.createBoard('sam');
  // X O X / X O O / O X X  → 줄 없음
  const r = play(b, [[B,0,0],[W,0,1],[B,0,2],[W,1,1],[B,1,0],[W,1,2],[B,2,1],[W,2,0],[B,2,2]]);
  assert.ok(r.every(m => m && !m.win));
  assert.equal(r[8].full, true); assert.equal(E.isFull(b), true); assert.equal(E.winner(b), 0);
});

test('사목 낙하: 아래부터 쌓이고, 가득 찬 열은 막힘', () => {
  const b = E.createBoard('sadrop');
  assert.equal(E.dropRow(b, 3), 5);
  const m1 = E.place(b, B, 0, 3);           // r는 무시되고 맨 아래로
  assert.deepEqual([m1.r, m1.c], [5, 3]);
  const m2 = E.place(b, W, 99, 3);
  assert.deepEqual([m2.r, m2.c], [4, 3]);
  for (let i = 0; i < 4; i++) E.place(b, i % 2 ? B : W, 0, 3);
  assert.equal(E.dropRow(b, 3), -1);
  assert.equal(E.place(b, B, 0, 3), null);
  assert.equal(E.legalMoves(b).length, 6);  // 7열 중 1열 막힘
  assert.equal(E.canPlace(b, 0, 0), false); // 공중 칸은 불가
  assert.equal(E.canPlace(b, 5, 0), true);
});

test('사목 낙하: 가로·세로·대각선 4목', () => {
  const h = E.createBoard('sadrop');
  const hr = [0, 1, 2, 3].map(c => E.place(h, B, 0, c));
  assert.equal(hr[3].win.length, 4);

  const v = E.createBoard('sadrop');
  const vr = [0, 1, 2, 3].map(() => E.place(v, W, 0, 6));
  assert.equal(vr[3].win.length, 4); assert.equal(E.winner(v), W);

  // 계단 대각선 ↗ : 열0 흑1, 열1 백+흑, 열2 백백+흑, 열3 백백백+흑
  const d = E.createBoard('sadrop');
  play(d, [[B,0,0],[W,0,1],[B,0,1],[W,0,2],[W,0,2],[B,0,2],[W,0,3],[W,0,3],[W,0,3]]);
  assert.equal(E.winner(d), 0);
  const last = E.place(d, B, 0, 3);
  assert.equal(last.win.length, 4); assert.deepEqual([last.r, last.c], [2, 3]);
});

test('오목: 5목 승리, 4목은 아님, 장목(6목)도 승리', () => {
  const b = E.createBoard('omok');
  const r = [0, 1, 2, 3].map(c => E.place(b, B, 4, c));
  assert.ok(r.every(m => !m.win));
  const five = E.place(b, B, 4, 4); assert.equal(five.win.length, 5);

  const c = E.createBoard('omok', 11);
  for (const col of [0, 1, 2, 4, 5]) E.place(c, W, 3, col);
  const six = E.place(c, W, 3, 3);              // 가운데를 채워 6목
  assert.equal(six.win.length, 6);

  const d = E.createBoard('omok', 13);           // 대각선 ↙
  const dr = [0, 1, 2, 3, 4].map(i => E.place(d, B, 2 + i, 10 - i));
  assert.equal(dr[4].win.length, 5);
});

test('사이에 상대 돌이 있으면 끊김', () => {
  const b = E.createBoard('omok');
  play(b, [[B,0,0],[B,0,1],[W,0,2],[B,0,3],[B,0,4],[B,0,5]]);
  assert.equal(E.winner(b), 0);
});

test('되돌리기', () => {
  const b = E.createBoard('sadrop');
  E.place(b, B, 0, 2); E.place(b, W, 0, 2);
  const u = E.undo(b);
  assert.deepEqual([u.r, u.c, u.color], [4, 2, W]);
  assert.equal(E.dropRow(b, 2), 4);
  E.undo(b); assert.equal(E.undo(b), null);
  assert.equal(E.legalMoves(b).length, 7);
});

test('위험 알림과 막아낸 수', () => {
  const b = E.createBoard('sam');
  play(b, [[B,0,0],[W,1,1],[B,0,1]]);       // 흑이 (0,2)에 두면 승리
  assert.deepEqual(E.immediateWins(b, B), [{ r: 0, c: 2 }]);
  assert.deepEqual(E.threats(b), [{ r: 0, c: 2, color: B }]);
  const block = E.place(b, W, 0, 2);
  assert.equal(block.blocked, true);
  const plain = E.place(b, B, 2, 2);
  assert.equal(plain.blocked, false);

  // 낙하 모드: 공중의 승리 칸은 아직 위험 칸이 아님
  const s = E.createBoard('sadrop');
  play(s, [[W,0,1],[W,0,2],[W,0,3],[B,0,1],[B,0,2],[B,0,3]]); // 둘째 줄 흑 3개
  const t = E.threats(s);
  assert.ok(t.some(p => p.color === W && p.r === 5 && p.c === 0));
  assert.ok(!t.some(p => p.color === B));     // (4,0),(4,4)는 아래가 비어 아직 못 둠
});

test('저장·불러오기', () => {
  const b = E.createBoard('omok', 11);
  play(b, [[B,5,5],[W,5,6],[B,6,6]]);
  const json = JSON.parse(JSON.stringify(E.serialize(b)));
  const c = E.deserialize(json);
  assert.deepEqual(c.cells, b.cells); assert.equal(c.rows, 11); assert.equal(c.moves.length, 3);
  const s = E.createBoard('sadrop'); E.place(s, B, 0, 3); E.place(s, W, 0, 3);
  assert.deepEqual(E.deserialize(E.serialize(s)).cells, s.cells);
});

test('모둠 편성: 섞은 뒤 흑·백 번갈아 배정', () => {
  const l = E.makeLineup(6, seq(0.1, 0.9, 0.5, 0.3, 0.7));
  assert.equal(l.order.length, 6);
  assert.deepEqual([...l.order].sort(), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(l.black, [l.order[0], l.order[2], l.order[4]]);
  assert.deepEqual(l.white, [l.order[1], l.order[3], l.order[5]]);
  const odd = E.makeLineup(5);
  assert.equal(odd.black.length, 3); assert.equal(odd.white.length, 2);
  assert.throws(() => E.makeLineup(1)); assert.throws(() => E.makeLineup(9));
});

test('모둠 편성은 무작위 (여러 번 섞으면 결과가 달라짐)', () => {
  const seen = new Set();
  for (let i = 0; i < 50; i++) seen.add(E.makeLineup(6).order.join(''));
  assert.ok(seen.size > 10);
});

test('차례: 흑↔백 교대 고정, 색 안에서 모둠 순환', () => {
  const lineup = { order: [4, 1, 6, 3, 2, 5], black: [4, 6, 2], white: [1, 3, 5] };
  const t = E.createTurns(lineup, { first: B });
  const seen = [E.currentTurn(t)];
  for (let i = 0; i < 7; i++) seen.push(E.advanceTurn(t));
  assert.deepEqual(seen.map(s => s.color), [B, W, B, W, B, W, B, W]);
  assert.deepEqual(seen.map(s => s.group), [4, 1, 6, 3, 2, 5, 4, 1]);
});

test('차례: 홀수 모둠(5개)도 흑백 교대는 유지', () => {
  const lineup = { order: [2, 5, 1, 4, 3], black: [2, 1, 3], white: [5, 4] };
  const t = E.createTurns(lineup, { first: W });
  const seen = [E.currentTurn(t)];
  for (let i = 0; i < 11; i++) seen.push(E.advanceTurn(t));
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i].color, seen[i - 1].color);
  assert.deepEqual(seen.filter(s => s.color === W).map(s => s.group), [5, 4, 5, 4, 5, 4]);
  assert.deepEqual(seen.filter(s => s.color === B).map(s => s.group), [2, 1, 3, 2, 1, 3]);
});

test('차례: 모둠 안에서 학생 번호 돌아가기', () => {
  const lineup = { order: [1, 2], black: [1], white: [2] };
  const t = E.createTurns(lineup, { members: 3 });
  const seen = [E.currentTurn(t)];
  for (let i = 0; i < 7; i++) seen.push(E.advanceTurn(t));
  assert.deepEqual(seen.filter(s => s.group === 1).map(s => s.student), [1, 2, 3, 1]);
  assert.deepEqual(seen.filter(s => s.group === 2).map(s => s.student), [1, 2, 3, 1]);
  const off = E.createTurns(lineup);
  assert.equal(E.currentTurn(off).student, 0);
});

test('무작위 대국 2000판: 엔진 일관성 (승리 직후 종료, 놓은 수 = 돌 수)', () => {
  for (let g = 0; g < 2000; g++) {
    const mode = ['sam', 'sa', 'omok', 'sadrop'][g % 4];
    const b = E.createBoard(mode, mode === 'omok' ? [9, 11, 13][g % 3] : undefined);
    let color = B, mv;
    while (true) {
      const legal = E.legalMoves(b);
      if (!legal.length) break;
      const p = legal[Math.floor(Math.random() * legal.length)];
      mv = E.place(b, color, p.r, p.c);
      assert.ok(mv);
      if (mv.win) { assert.ok(mv.win.length >= b.n); assert.ok(mv.win.every(q => b.cells[q.r * b.cols + q.c] === color)); break; }
      color = E.other(color);
    }
    assert.equal(b.cells.filter(Boolean).length, b.moves.length);
    if (b.gravity) for (let c = 0; c < b.cols; c++) {   // 낙하: 빈칸 아래에 돌이 떠 있으면 안 됨
      let seenEmpty = false;
      for (let r = b.rows - 1; r >= 0; r--) { const v = b.cells[r * b.cols + c]; if (!v) seenEmpty = true; else assert.ok(!seenEmpty); }
    }
  }
});
