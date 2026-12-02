/* 퀴즈 오목 (A11) · engine.js — 판 엔진 (기획서 3·5장)
   화면과 분리된 순수 로직. 브라우저에서는 window.OmokEngine, 노드에서는 require()로 씁니다.
   돌: 0 = 빈칸, 1 = 흑, 2 = 백 */
(function (root) {
  'use strict';

  const EMPTY = 0, BLACK = 1, WHITE = 2;
  const other = c => (c === BLACK ? WHITE : BLACK);

  /* 판 모드 (기획서 3장). 선택지 순서 = 이 순서. 사목 기본은 자유 6×6, 낙하는 맨 뒤 */
  const MODES = {
    sam:    { id: 'sam',    name: '삼목',        rows: 3, cols: 3, n: 3, gravity: false },
    sa:     { id: 'sa',     name: '사목',        rows: 6, cols: 6, n: 4, gravity: false },
    omok:   { id: 'omok',   name: '오목',        rows: 9, cols: 9, n: 5, gravity: false, sizes: [9, 11, 13] },
    sadrop: { id: 'sadrop', name: '사목(낙하)',  rows: 6, cols: 7, n: 4, gravity: true  }  // 선택지 맨 뒤 (저학년에게 어려움)
  };
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]]; // 가로 · 세로 · 대각선 ↘ · 대각선 ↙

  /* ---------- 판 만들기 ---------- */
  function createBoard(modeId, size) {
    const m = MODES[modeId];
    if (!m) throw new Error('알 수 없는 판 모드: ' + modeId);
    let rows = m.rows, cols = m.cols;
    if (m.sizes && size) {
      if (!m.sizes.includes(+size)) throw new Error('오목 판 크기는 9·11·13 중 하나: ' + size);
      rows = cols = +size;
    }
    return { mode: m.id, rows, cols, n: m.n, gravity: m.gravity,
             cells: new Array(rows * cols).fill(EMPTY), moves: [] };
  }

  const inside = (b, r, c) => r >= 0 && r < b.rows && c >= 0 && c < b.cols;
  const at = (b, r, c) => b.cells[r * b.cols + c];

  /* 낙하 모드: 열 c에 넣으면 멈출 행 (가득 차면 -1). 0행이 맨 위 */
  function dropRow(b, c) {
    if (c < 0 || c >= b.cols) return -1;
    for (let r = b.rows - 1; r >= 0; r--) if (at(b, r, c) === EMPTY) return r;
    return -1;
  }

  /* 이 칸에 둘 수 있나 (낙하 모드는 그 열의 맨 아래 빈칸만) */
  function canPlace(b, r, c) {
    if (!inside(b, r, c) || at(b, r, c) !== EMPTY) return false;
    return b.gravity ? dropRow(b, c) === r : true;
  }

  /* 둘 수 있는 칸 목록 [{r,c}] */
  function legalMoves(b) {
    const list = [];
    if (b.gravity) {
      for (let c = 0; c < b.cols; c++) { const r = dropRow(b, c); if (r >= 0) list.push({ r, c }); }
    } else {
      for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (at(b, r, c) === EMPTY) list.push({ r, c });
    }
    return list;
  }

  /* 같은 색으로 (r,c)를 지나는 가장 긴 줄. 장목(N개 넘음)도 그대로 셈 */
  function lineThrough(b, r, c, color, dr, dc) {
    const cells = [{ r, c }];
    for (const s of [1, -1]) {
      let rr = r + dr * s, cc = c + dc * s;
      while (inside(b, rr, cc) && at(b, rr, cc) === color) {
        s === 1 ? cells.push({ r: rr, c: cc }) : cells.unshift({ r: rr, c: cc });
        rr += dr * s; cc += dc * s;
      }
    }
    return cells;
  }

  /* (r,c)에 color 돌이 있다고 보고 N목 이상이면 그 줄(가장 긴 것), 아니면 null */
  function winLineAt(b, r, c, color) {
    let best = null;
    for (const [dr, dc] of DIRS) {
      const line = lineThrough(b, r, c, color, dr, dc);
      if (line.length >= b.n && (!best || line.length > best.length)) best = line;
    }
    return best;
  }

  /* ---------- 돌 놓기 · 되돌리기 ---------- */
  /* 낙하 모드는 c만 보고 r을 계산(r 인자는 무시). 결과: {r,c,color,win:줄|null,blocked,full} 또는 null */
  function place(b, color, r, c) {
    if (color !== BLACK && color !== WHITE) throw new Error('돌 색은 1(흑) 또는 2(백)');
    if (b.gravity) r = dropRow(b, c);
    if (!canPlace(b, r, c)) return null;
    const blocked = immediateWins(b, other(color)).some(p => p.r === r && p.c === c);
    b.cells[r * b.cols + c] = color;
    const win = winLineAt(b, r, c, color);
    const mv = { r, c, color, win, blocked, full: legalMoves(b).length === 0 };
    b.moves.push(mv);
    return mv;
  }

  function undo(b) {
    const mv = b.moves.pop();
    if (mv) b.cells[mv.r * b.cols + mv.c] = EMPTY;
    return mv || null;
  }

  const isFull = b => legalMoves(b).length === 0;
  const lastMove = b => b.moves[b.moves.length - 1] || null;
  const winner = b => { const m = lastMove(b); return m && m.win ? m.color : EMPTY; };

  /* color가 지금 바로 두면 이기는 칸 목록 (위험 알림 · 막기 판정에 씀) */
  function immediateWins(b, color) {
    const out = [];
    for (const p of legalMoves(b)) if (winLineAt(b, p.r, p.c, color)) out.push(p);
    return out;
  }

  /* 위험 알림: 어느 색이든 다음 한 수로 완성되는 칸 → [{r,c,color}] */
  function threats(b) {
    return [BLACK, WHITE].flatMap(color => immediateWins(b, color).map(p => ({ ...p, color })));
  }

  /* ---------- 저장 · 불러오기 (새로고침 뒤 이어 하기용) ---------- */
  function serialize(b) {
    return { mode: b.mode, size: b.mode === 'omok' ? b.rows : undefined,
             moves: b.moves.map(m => [m.r, m.c, m.color]) };
  }
  function deserialize(o) {
    const b = createBoard(o.mode, o.size);
    for (const [r, c, color] of o.moves || []) if (!place(b, color, r, c)) throw new Error('저장된 수가 맞지 않음');
    return b;
  }

  /* ---------- 모둠 편성 · 차례 (기획서 5장) ---------- */
  function shuffle(arr, rnd = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* 모둠 1~count를 섞어 흑·백에 번갈아 배정. 홀수면 흑이 하나 더 많음 */
  function makeLineup(count, rnd = Math.random) {
    if (!(count >= 2 && count <= 8)) throw new Error('모둠 수는 2~8');
    const order = shuffle(Array.from({ length: count }, (_, i) => i + 1), rnd);
    return { order, black: order.filter((_, i) => i % 2 === 0), white: order.filter((_, i) => i % 2 === 1) };
  }

  /* 차례 진행기: 색은 항상 흑↔백 교대, 색 안에서는 편성 순서대로 모둠 순환.
     members(모둠 인원)를 주면 모둠마다 학생 번호 1→2→…도 돌아감. first: 선공 색 */
  function createTurns(lineup, { first = BLACK, members = 0 } = {}) {
    return { lineup, color: first, idx: { 1: 0, 2: 0 }, student: {}, members, count: 0 };
  }
  /* 지금 차례 정보 (상태를 바꾸지 않음) */
  function currentTurn(t) {
    const list = t.color === BLACK ? t.lineup.black : t.lineup.white;
    const group = list[t.idx[t.color] % list.length];
    const student = t.members ? ((t.student[group] || 0) % t.members) + 1 : 0;
    return { color: t.color, group, student, turnNo: t.count + 1 };
  }
  /* 차례를 넘김 (정답이든 오답이든 한 번 쓰면 넘김) */
  function advanceTurn(t) {
    const cur = currentTurn(t);
    if (t.members) t.student[cur.group] = (t.student[cur.group] || 0) + 1;
    t.idx[t.color]++;
    t.color = other(t.color);
    t.count++;
    return currentTurn(t);
  }

  const api = { EMPTY, BLACK, WHITE, MODES, other, createBoard, dropRow, canPlace, legalMoves, place, undo,
    isFull, lastMove, winner, winLineAt, immediateWins, threats, serialize, deserialize,
    shuffle, makeLineup, createTurns, currentTurn, advanceTurn };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OmokEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
