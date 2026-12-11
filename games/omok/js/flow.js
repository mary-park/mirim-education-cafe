/* 퀴즈 오목 (A11) · flow.js — 게임 진행 상태 머신 (기획서 4·5장)
   한 차례: 문제(question) → 정답이면 돌 놓기(place) / 오답이면 정답 공개(wrong) 뒤 다음 차례
   판이 끝나면 over. 화면과 분리된 순수 로직 (window.OmokFlow / require) */
(function (root) {
  'use strict';
  const E = root.OmokEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const { BLACK, WHITE } = E;

  /* 문제 뽑기: 섞어서 차례로, 다 쓰면 다시 섞되 직전 문제가 바로 또 나오지 않게 */
  function nextQuestion(g) {
    if (!g.questions.length) return null;
    if (!g.deck.length) {
      g.deck = E.shuffle(g.questions.map((_, i) => i), g.rnd);
      if (g.deck.length > 1 && g.deck[0] === g.lastQ) g.deck.push(g.deck.shift());
    }
    g.lastQ = g.deck.shift();
    return g.lastQ;
  }

  function blankStats(lineup) {
    const s = {};
    for (const grp of lineup.order) s[grp] = { asked: 0, correct: 0, stones: 0, blocks: 0 };
    return s;
  }

  /* 새 게임(한 판). opts: mode, size, groups(모둠 수), members, first(선공 색), lineup(이전 판 편성 유지),
     questions([{q,a,ch?,ci?}]), rnd */
  function createGame(opts = {}) {
    const rnd = opts.rnd || Math.random;
    const lineup = opts.lineup || E.makeLineup(opts.groups || 2, rnd);
    const first = opts.first || (rnd() < 0.5 ? BLACK : WHITE);
    const g = {
      board: E.createBoard(opts.mode || 'sam', opts.size),
      lineup, first,
      turns: E.createTurns(lineup, { first, members: opts.members || 0 }),
      questions: opts.questions || [], deck: [], lastQ: -1, rnd,
      cellFirst: !!opts.cellFirst,                 // 칸 먼저 고르기: pick(칸) → question → 정답이면 그 칸에 자동으로 놓음
      noQuiz: !!opts.noQuiz,                       // 쉬는 시간 놀이: 문제 없이 바로 돌 놓기
      phase: opts.noQuiz ? 'place' : opts.cellFirst ? 'pick' : 'question', q: -1, result: null, pending: null,
      stats: blankStats(lineup), colorCorrect: { 1: 0, 2: 0 },
      winner: 0, outcome: null, decisive: 0, history: []
    };
    g.q = nextQuestion(g);
    return g;
  }

  const turn = g => E.currentTurn(g.turns);
  const question = g => (g.q >= 0 ? g.questions[g.q] : null);

  /* 되돌리기용 스냅샷 (보드는 수 목록, 나머지는 JSON) */
  function snapshot(g) {
    g.history.push(JSON.stringify({
      moves: E.serialize(g.board).moves, turns: g.turns, deck: g.deck, lastQ: g.lastQ,
      phase: g.phase, q: g.q, result: g.result, pending: g.pending, stats: g.stats, colorCorrect: g.colorCorrect,
      winner: g.winner, outcome: g.outcome, decisive: g.decisive
    }));
  }
  function undo(g) {
    const raw = g.history.pop();
    if (!raw) return false;
    const s = JSON.parse(raw);
    const size = g.board.mode === 'omok' ? g.board.rows : undefined;
    g.board = E.deserialize({ mode: g.board.mode, size, moves: s.moves });
    Object.assign(g, { turns: s.turns, deck: s.deck, lastQ: s.lastQ, phase: s.phase, q: s.q, result: s.result, pending: s.pending || null,
      stats: s.stats, colorCorrect: s.colorCorrect, winner: s.winner, outcome: s.outcome, decisive: s.decisive });
    return true;
  }

  /* 객관식 자동 채점: 보기 번호(0~3) → 맞았나. 주관식은 교사·상대가 judge(true/false) */
  const isChoice = item => !!(item && Array.isArray(item.ch) && item.ch.length >= 2 && Number.isInteger(item.ci));
  function check(g, choiceIndex) {
    const item = question(g);
    return isChoice(item) && choiceIndex === item.ci;
  }

  /* 정답/오답 판정 → 정답이면 place 단계, 오답이면 wrong 단계 (정답 공개) */
  function answer(g, correct) {
    if (g.phase !== 'question') return false;
    snapshot(g);
    const t = turn(g), st = g.stats[t.group];
    st.asked++;
    if (correct) {
      st.correct++; g.colorCorrect[t.color]++; g.result = 'correct';
      if (g.pending) { const p = g.pending; g.pending = null; g.phase = 'place'; putStone(g, p.r, p.c); }   // 칸 먼저: 고른 칸에 바로
      else g.phase = 'place';
    } else { g.phase = 'wrong'; g.result = 'wrong'; }
    return true;
  }

  function goNext(g) {
    E.advanceTurn(g.turns);
    g.q = nextQuestion(g);
    g.phase = g.noQuiz ? 'place' : g.cellFirst ? 'pick' : 'question'; g.result = null; g.pending = null;
  }

  /* 칸 먼저 고르기: 놓을 칸을 먼저 찜하고 문제를 풂 (낙하 판은 열만 봄) */
  function pick(g, r, c) {
    if (g.phase !== 'pick') return false;
    if (g.board.gravity) { r = E.dropRow(g.board, c); if (r < 0) return false; }
    else if (!E.canPlace(g.board, r, c)) return false;
    snapshot(g); g.pending = { r, c }; g.phase = 'question'; return true;
  }

  /* 오답 화면에서 다음 차례로 */
  function next(g) {
    if (g.phase !== 'wrong') return false;
    snapshot(g); goNext(g); return true;
  }

  /* 돌 놓기 — place 단계에서만 가능 (문제를 맞혀야 놓을 수 있음) */
  function place(g, r, c) {
    if (g.phase !== 'place') return null;
    const t = turn(g);
    if (!g.board.gravity && !E.canPlace(g.board, r, c)) return null;
    if (g.board.gravity && E.dropRow(g.board, c) < 0) return null;
    snapshot(g);
    const mv = putStone(g, r, c);
    if (!mv) g.history.pop();
    return mv;
  }
  function putStone(g, r, c) {
    const t = turn(g);
    const mv = E.place(g.board, t.color, r, c);
    if (!mv) return null;
    const st = g.stats[t.group];
    st.stones++; if (mv.blocked) st.blocks++;
    mv.group = t.group; mv.student = t.student;
    if (mv.win) { g.phase = 'over'; g.winner = t.color; g.outcome = 'line'; g.decisive = t.group; }
    else if (mv.full) finishByCount(g, 'full');
    else goNext(g);
    return mv;
  }

  /* 판이 가득 차거나 교사가 판을 끝내면: 맞힌 문제 수로 승부 */
  function finishByCount(g, why) {
    const b = g.colorCorrect[BLACK], w = g.colorCorrect[WHITE];
    g.phase = 'over'; g.outcome = why; g.winner = b > w ? BLACK : w > b ? WHITE : 0;
  }
  function endNow(g) {
    if (g.phase === 'over') return false;
    snapshot(g); finishByCount(g, 'ended'); return true;
  }

  /* 교사 도구: 다른 문제로 바꾸기, 차례 넘기기 */
  function swapQuestion(g) {
    if (g.phase !== 'question') return false;
    snapshot(g); g.q = nextQuestion(g); return true;
  }
  function pass(g) {
    if (g.phase === 'over') return false;
    snapshot(g); goNext(g); return true;
  }

  /* 결과 배지: 정답왕(맞힌 수), 결정적 한 수, 철벽 수비(막아낸 수) — 색과 상관없이 선정 */
  function awards(g) {
    const groups = Object.keys(g.stats).map(Number);
    const top = key => {
      const max = Math.max(...groups.map(x => g.stats[x][key]));
      return max > 0 ? groups.filter(x => g.stats[x][key] === max) : [];
    };
    return { quizKing: top('correct'), decisive: g.decisive ? [g.decisive] : [], wall: top('blocks') };
  }
  const colorOfGroup = (g, grp) => (g.lineup.black.includes(grp) ? BLACK : WHITE);

  /* ---------- 여러 판 승부 (기획서 3-2·3-3) ----------
     bestOf 1/3/5 → 먼저 ceil(bestOf/2)판 이긴 색이 우승. 비긴 판도 판 수에 셈.
     bestOf판을 다 했는데 승수가 같으면 전체 맞힌 문제 수 → 같으면 무승부.
     선공은 첫 판 무작위, 다음 판부터 교대. reshuffle이면 판마다 모둠 다시 섞기 */
  function createMatch(opts = {}) {
    const rnd = opts.rnd || Math.random;
    const m = { opts: { ...opts, rnd }, bestOf: opts.bestOf || 1, games: [], wins: { 1: 0, 2: 0 },
                correct: { 1: 0, 2: 0 }, groupTotals: {}, done: false, champion: 0, decidedBy: null, current: null };
    m.current = createGame({ ...opts, rnd });
    return m;
  }
  const winsNeeded = m => Math.ceil(m.bestOf / 2);

  /* 지금 판이 over가 되면 호출 → 기록하고 우승이 정해졌는지 판단 */
  function finishGame(m) {
    const g = m.current;
    if (!g || g.phase !== 'over' || g.recorded) return false;
    g.recorded = true;
    m.games.push({ winner: g.winner, outcome: g.outcome, first: g.first, correct: { ...g.colorCorrect },
                   decisive: g.decisive, lineup: g.lineup });
    if (g.winner) m.wins[g.winner]++;
    m.correct[BLACK] += g.colorCorrect[BLACK]; m.correct[WHITE] += g.colorCorrect[WHITE];
    for (const grp in g.stats) {
      const t = m.groupTotals[grp] || (m.groupTotals[grp] = { asked: 0, correct: 0, stones: 0, blocks: 0, decisive: 0 });
      for (const k of ['asked', 'correct', 'stones', 'blocks']) t[k] += g.stats[grp][k];
      if (+grp === g.decisive) t.decisive++;
    }
    const need = winsNeeded(m);
    if (m.wins[BLACK] >= need || m.wins[WHITE] >= need) {
      m.done = true; m.champion = m.wins[BLACK] >= need ? BLACK : WHITE; m.decidedBy = 'wins';
    } else if (m.games.length >= m.bestOf) {
      m.done = true;
      if (m.wins[BLACK] !== m.wins[WHITE]) { m.champion = m.wins[BLACK] > m.wins[WHITE] ? BLACK : WHITE; m.decidedBy = 'wins'; }
      else if (m.correct[BLACK] !== m.correct[WHITE]) { m.champion = m.correct[BLACK] > m.correct[WHITE] ? BLACK : WHITE; m.decidedBy = 'correct'; }
      else { m.champion = 0; m.decidedBy = 'draw'; }
    }
    return true;
  }

  /* 다음 판 시작 (우승이 정해지지 않았을 때) */
  function nextGame(m) {
    if (m.done) return null;
    const prev = m.current, o = m.opts;
    const lineup = o.reshuffle ? E.makeLineup(prev.lineup.order.length, o.rnd) : prev.lineup;
    m.current = createGame({ ...o, lineup, first: E.other(prev.first) });
    return m.current;
  }

  /* 대국 전체 배지: 모둠 누적 기록 기준 (색과 상관없이) */
  function matchAwards(m) {
    const groups = Object.keys(m.groupTotals).map(Number);
    const top = key => {
      const max = Math.max(0, ...groups.map(x => m.groupTotals[x][key]));
      return max > 0 ? groups.filter(x => m.groupTotals[x][key] === max) : [];
    };
    return { quizKing: top('correct'), decisive: top('decisive'), wall: top('blocks') };
  }

  const api = { createGame, turn, question, isChoice, check, answer, next, place, pick, endNow, swapQuestion, pass, undo, awards, colorOfGroup,
    createMatch, finishGame, nextGame, matchAwards, winsNeeded };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OmokFlow = api;
})(typeof window !== 'undefined' ? window : globalThis);
