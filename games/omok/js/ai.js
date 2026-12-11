/* 퀴즈 오목 (A11) · ai.js — 컴퓨터와 대결 (기획서 6-5, 2차)
   화면과 분리된 순수 로직 (window.OmokAI / require). engine.js 다음에 불러옴.
   쉬움: 바로 이기는 칸은 대개 두고, 막기는 가끔 놓침, 나머지는 돌 근처 아무 데나
   보통: 이기기 → 막기 → 줄 점수(내 줄 키우기 + 상대 줄 끊기)가 가장 높은 칸
   어려움: 삼목은 끝까지 다 따져 보는 완전 탐색(절대 지지 않음),
           나머지 판은 3~4수 앞까지 읽는 탐색(알파-베타, 둘 만한 칸만 골라서) */
(function (root) {
  'use strict';
  const E = root.OmokEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  const LEVELS = {
    easy:   { label: '쉬움', takeWin: 0.85, block: 0.55, correct: 0.55 },
    normal: { label: '보통', takeWin: 1,    block: 1,    correct: 0.75 },
    hard:   { label: '어려움', takeWin: 1,  block: 1,    correct: 0.9 }
  };

  const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

  /* 이미 놓인 돌에서 dist칸 안의 빈칸만 (판이 비었으면 가운데 근처) */
  function nearMoves(b, moves, dist) {
    if (!b.moves.length) {
      const cr = (b.rows - 1) / 2, cc = (b.cols - 1) / 2;
      const best = Math.min(...moves.map(p => Math.abs(p.r - cr) + Math.abs(p.c - cc)));
      return moves.filter(p => Math.abs(p.r - cr) + Math.abs(p.c - cc) <= best + (b.gravity ? 0 : 1));
    }
    const near = moves.filter(p => b.moves.some(m => Math.abs(m.r - p.r) <= dist && Math.abs(m.c - p.c) <= dist));
    return near.length ? near : moves;
  }

  /* (r,c)에 두었을 때의 점수: 이 칸을 지나는 길이 n짜리 창마다
     상대 돌이 없으면 내 돌 수만큼, 내 돌이 없으면 상대 돌 수만큼(막기) 점수 */
  function scoreCell(b, r, c, color) {
    const opp = E.other(color), n = b.n;
    let score = 0;
    for (const [dr, dc] of DIRS) {
      for (let k = 0; k < n; k++) {
        const r0 = r - dr * k, c0 = c - dc * k, r1 = r0 + dr * (n - 1), c1 = c0 + dc * (n - 1);
        if (r0 < 0 || r0 >= b.rows || c0 < 0 || c0 >= b.cols || r1 < 0 || r1 >= b.rows || c1 < 0 || c1 >= b.cols) continue;
        let mine = 0, theirs = 0;
        for (let i = 0; i < n; i++) {
          const v = b.cells[(r0 + dr * i) * b.cols + (c0 + dc * i)];
          if (v === color) mine++; else if (v === opp) theirs++;
        }
        if (theirs === 0) score += Math.pow(10, mine) * 1.1;   // 내 줄 키우기 (공격을 조금 더 좋아함)
        if (mine === 0 && theirs > 0) score += Math.pow(10, theirs);  // 상대 줄 끊기
      }
    }
    return score;
  }

  /* 낙하 모드: 여기 두면 바로 위 칸이 열려 상대가 이기게 되면 큰 감점 */
  function opensWinAbove(b, p, color) {
    if (!b.gravity || p.r === 0) return false;
    b.cells[p.r * b.cols + p.c] = color;
    const bad = !!E.winLineAt(b, p.r - 1, p.c, E.other(color));
    b.cells[p.r * b.cols + p.c] = E.EMPTY;
    return bad;
  }

  /* ---------- 삼목 완전 탐색 (3×3은 경우의 수가 적어 끝까지 계산) ----------
     점수: 이기면 +(10-수), 지면 -(10-수), 비기면 0 — 빨리 이기고 늦게 지는 쪽을 고름 */
  const memo = new Map();
  function solve(b, color) {
    const key = b.cells.join('') + color;
    if (memo.has(key)) return memo.get(key);
    let best = -Infinity;
    const moves = E.legalMoves(b);
    if (!moves.length) best = 0;
    for (const p of moves) {
      const mv = E.place(b, color, p.r, p.c);
      const v = mv.win ? 10 - b.moves.length : mv.full ? 0 : -solve(b, E.other(color));
      E.undo(b);
      if (v > best) best = v;
    }
    memo.set(key, best);
    return best;
  }
  function perfectMove(b, color, rnd) {
    let best = [], top = -Infinity;
    for (const p of E.legalMoves(b)) {
      const mv = E.place(b, color, p.r, p.c);
      const v = mv.win ? 10 - b.moves.length : mv.full ? 0 : -solve(b, E.other(color));
      E.undo(b);
      if (v > top) { top = v; best = [p]; } else if (v === top) best.push(p);
    }
    return pick(best, rnd);
  }

  /* ---------- 어려움 (삼목 말고): 몇 수 앞까지 읽는 탐색 (알파-베타) ----------
     판 점수: 길이 n짜리 모든 창에서, 상대 돌이 없으면 내 돌 수만큼 +, 내 돌이 없으면 상대 돌 수만큼 − */
  function evalBoard(b, color) {
    const opp = E.other(color), n = b.n;
    let score = 0;
    for (const [dr, dc] of DIRS) {
      for (let r0 = 0; r0 < b.rows; r0++) for (let c0 = 0; c0 < b.cols; c0++) {
        const r1 = r0 + dr * (n - 1), c1 = c0 + dc * (n - 1);
        if (r1 < 0 || r1 >= b.rows || c1 < 0 || c1 >= b.cols) continue;
        let mine = 0, theirs = 0;
        for (let i = 0; i < n; i++) {
          const v = b.cells[(r0 + dr * i) * b.cols + (c0 + dc * i)];
          if (v === color) mine++; else if (v === opp) theirs++;
        }
        if (!theirs && mine) score += Math.pow(8, mine);
        else if (!mine && theirs) score -= Math.pow(8, theirs);
      }
    }
    return score;
  }
  const WIN = 1e9;
  /* 둘 만한 칸만 추려서 좋은 순서로 (가지치기가 잘 되게) */
  function candidates(b, color, k) {
    const moves = E.legalMoves(b);
    const wins = moves.filter(p => E.winLineAt(b, p.r, p.c, color));
    if (wins.length) return { wins };
    const must = moves.filter(p => E.winLineAt(b, p.r, p.c, E.other(color)));
    if (must.length) return { list: must };                           // 막아야 하는 칸뿐
    const near = nearMoves(b, moves, b.n >= 5 ? 2 : 1);
    const list = near.map(p => ({ p, s: scoreCell(b, p.r, p.c, color) })).sort((x, y) => y.s - x.s).slice(0, k).map(x => x.p);
    return { list };
  }
  function negamax(b, color, depth, alpha, beta, k) {
    const cand = candidates(b, color, k);
    if (cand.wins) return WIN - b.moves.length;                       // 바로 이길 수 있음
    if (!cand.list.length) return 0;                                  // 둘 곳 없음 = 무승부
    if (depth === 0) return evalBoard(b, color);
    let best = -Infinity;
    for (const p of cand.list) {
      const mv = E.place(b, color, p.r, p.c);
      const v = mv.full ? 0 : -negamax(b, E.other(color), depth - 1, -beta, -alpha, k);
      E.undo(b);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  function hardMove(b, color, rnd) {
    if (b.rows * b.cols <= 9) return perfectMove(b, color, rnd);
    const cells = b.rows * b.cols, depth = cells <= 49 ? 4 : 3, k = cells <= 49 ? 9 : 8;
    const cand = candidates(b, color, k + 2);
    if (cand.wins) return pick(cand.wins, rnd);
    if (cand.list.length === 1) return cand.list[0];
    let best = [], top = -Infinity;
    for (const p of cand.list) {
      const mv = E.place(b, color, p.r, p.c);
      let v = mv.full ? 0 : -negamax(b, E.other(color), depth - 1, -Infinity, Infinity, k);
      E.undo(b);
      if (Math.abs(v) < WIN / 2) v *= 1 + rnd() * 0.03;               // 비슷하면 조금씩 다르게
      if (v > top + 1e-9) { top = v; best = [p]; } else if (Math.abs(v - top) <= 1e-9) best.push(p);
    }
    return pick(best, rnd);
  }

  /* 컴퓨터가 둘 칸 {r, c} (둘 곳이 없으면 null) */
  function chooseMove(b, color, level = 'easy', rnd = Math.random) {
    const L = LEVELS[level] || LEVELS.easy;
    const moves = E.legalMoves(b);
    if (!moves.length) return null;
    if (level === 'hard') return hardMove(b, color, rnd);
    const wins = E.immediateWins(b, color);
    if (wins.length && rnd() < L.takeWin) return pick(wins, rnd);
    const blocks = E.immediateWins(b, E.other(color));
    if (blocks.length && rnd() < L.block) return pick(blocks, rnd);

    const cand = nearMoves(b, moves, b.n >= 5 ? 2 : 1);
    if (level !== 'normal') {
      /* 쉬움: 절반은 그럭저럭 좋은 칸(점수 상위 1/3), 절반은 근처 아무 데나 */
      if (rnd() < 0.5) {
        const sorted = cand.map(p => ({ p, s: scoreCell(b, p.r, p.c, color) })).sort((x, y) => y.s - x.s);
        return pick(sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 3))), rnd).p;
      }
      return pick(cand, rnd);
    }
    let best = [], top = -Infinity;
    for (const p of cand) {
      let s = scoreCell(b, p.r, p.c, color) * (1 + rnd() * 0.08);   // 같은 점수면 조금씩 다르게
      if (opensWinAbove(b, p, color)) s -= 1e6;
      if (s > top + 1e-9) { top = s; best = [p]; } else if (Math.abs(s - top) <= 1e-9) best.push(p);
    }
    return pick(best, rnd);
  }

  /* 컴퓨터가 문제를 맞힐지 (실력별 정답률) */
  const answers = (level, rnd = Math.random) => rnd() < (LEVELS[level] || LEVELS.easy).correct;

  const api = { LEVELS, chooseMove, answers, scoreCell };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OmokAI = api;
})(typeof window !== 'undefined' ? window : globalThis);
