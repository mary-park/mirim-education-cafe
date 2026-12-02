/* 퀴즈 오목 (A11) · app.js — 설정 · 모둠 편성 · 게임 진행 · 결과 화면 (기획서 5·6·8·10장)
   두 가지 방식: 교실 모둠 대항(#game) / 태블릿 1대1 마주 보기(#duel)
   로직은 engine.js(판)·flow.js(차례·대국)에 있고, 여기서는 화면과 타이머만 다룹니다. */
{
const E = window.OmokEngine, F = window.OmokFlow;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nm = c => (c === E.BLACK ? '흑' : '백'), cls = c => (c === E.BLACK ? 'b' : 'w');
const CFG_KEY = 'eduCafe.omok.cfg.v1', SETS_KEY = 'eduCafe.goldenbell.sets.v1';

/* ---------- 설정 ---------- */
const MODE_INFO = {
  sam:    { label: '삼목', sub: '3×3 · 1~2학년', best: 3 },
  sa:     { label: '사목', sub: '6×6 · 3~4학년', best: 1 },
  omok:   { label: '오목', sub: '9×9~ · 5~6학년', best: 1 },
  sadrop: { label: '사목 낙하', sub: '7×6 · 조금 어려워요', best: 1, hard: true }
};
const DEF = { way: 'class', mode: 'sam', size: 9, bestOf: 3, groups: 4, members: 4, reshuffle: false, qTime: 30, pTime: 15,
  set: 'o:omok-low-mix', threat: true, big: false, choiceOnly: true, tap: 2 };
let cfg = { ...DEF };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); } catch (e) {}
if (!MODE_INFO[cfg.mode]) cfg.mode = 'sam';
if (cfg.way !== 'duel') cfg.way = 'class';
const save = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {} };
const names = { 1: '', 2: '' };          // 1대1 이름 (저장하지 않음)
const DUEL = () => cfg.way === 'duel';

/* 문제 세트 목록: 오목 예시 · 내 세트 · 골든벨 예시 */
function gbItem(it) {
  if (!Array.isArray(it)) return it;
  const [q, a, ch, img] = it;
  if (Array.isArray(ch) && ch.length >= 2) {
    const ci = typeof a === 'number' ? a - 1 : ch.indexOf(a);
    return { q, a: ch[ci], ch, ci, img };
  }
  return { q, a: String(a), img };
}
function allSets() {
  const list = [];
  for (const s of window.OMOK_SAMPLES || []) list.push({ key: 'o:' + s.id, group: '퀴즈 오목 예시', title: s.title, items: s.items });
  let mine = [];
  try { mine = JSON.parse(localStorage.getItem(SETS_KEY) || '[]'); } catch (e) {}
  for (const s of Array.isArray(mine) ? mine : []) if (s && Array.isArray(s.items) && s.items.length) list.push({ key: 'm:' + s.id, group: '내 세트', title: s.title || '제목 없는 세트', items: s.items.map(gbItem) });
  for (const s of window.GB_SAMPLES || []) list.push({ key: 'g:' + s.id, group: '골든벨 예시 세트', title: s.title, items: (s.items || []).map(gbItem) });
  return list.map(s => ({ ...s, items: s.items.filter(it => it && it.q && (it.a !== undefined && it.a !== '')) }));
}
/* 실제로 낼 문제: 1대1 + 객관식만이면 객관식만 (객관식이 없으면 전부 → 주관식은 상대가 판정) */
function playItems(set) {
  if (DUEL() && cfg.choiceOnly) { const c = set.items.filter(F.isChoice); if (c.length) return c; }
  return set.items;
}
const recommend = () => {
  if (cfg.mode === 'sam') return [cfg.bestOf * 7, cfg.bestOf * 10];
  if (cfg.mode === 'omok') return { 9: [35, 60], 11: [50, 80], 13: [70, 100] }[cfg.size];
  return [25, 40];
};

function opts(el, list, value, onPick) {
  el.innerHTML = list.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(v) === String(value)}">${t}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { onPick(b.dataset.v); drawSetup(); save(); } };
}
function miniGrid(m) {
  const mm = E.MODES[m], c = Math.min(mm.cols, 7), r = Math.min(mm.rows, 6);
  return `<span class="grid" style="grid-template-columns:repeat(${c},9px)">${'<i></i>'.repeat(c * r)}</span>`;
}
function drawSetup() {
  opts($('wayOpts'), [['class', '🖥 교실 모둠 대항'], ['duel', '📱 태블릿 1대1']], cfg.way, v => cfg.way = v);
  $('classOpts').hidden = DUEL(); $('duelOpts').hidden = !DUEL();
  $('toLineup').textContent = DUEL() ? '대결 시작 ▶' : '모둠 편성하기 ▶';
  $('modeOpts').innerHTML = Object.keys(E.MODES).map(m => { const i = MODE_INFO[m];
    return `<button class="mode ${i.hard ? 'hard' : ''}" data-v="${m}" aria-pressed="${cfg.mode === m}">${miniGrid(m)}<b>${i.label}</b><small>${i.sub}</small></button>`; }).join('');
  $('sizeField').hidden = cfg.mode !== 'omok';
  opts($('sizeOpts'), [[9, '9×9'], [11, '11×11'], [13, '13×13']], cfg.size, v => cfg.size = +v);
  opts($('bestOpts'), [[1, '1판'], [3, '3판 2승'], [5, '5판 3승']], cfg.bestOf, v => cfg.bestOf = +v);
  opts($('qtOpts'), [[0, '끄기'], [20, '20초'], [30, '30초'], [60, '60초']], cfg.qTime, v => cfg.qTime = +v);
  opts($('ptOpts'), [[0, '끄기'], [15, '15초'], [30, '30초']], cfg.pTime, v => cfg.pTime = +v);
  opts($('tapOpts'), [[2, '두 번 눌러 놓기'], [1, '한 번에 놓기']], cfg.tap, v => cfg.tap = +v);
  $('groups').value = cfg.groups; $('members').value = cfg.members;
  $('reshuffle').checked = cfg.reshuffle; $('threat').checked = cfg.threat; $('big').checked = cfg.big;
  $('choiceOnly').checked = cfg.choiceOnly; $('nameB').value = names[1]; $('nameW').value = names[2];
  const sets = allSets();
  if (!sets.some(s => s.key === cfg.set)) cfg.set = sets[0] ? sets[0].key : '';
  const groups = [...new Set(sets.map(s => s.group))];
  $('setSel').innerHTML = groups.map(gp => `<optgroup label="${esc(gp)}">${sets.filter(s => s.group === gp).map(s => `<option value="${esc(s.key)}" ${s.key === cfg.set ? 'selected' : ''}>${esc(s.title)} (${s.items.length}문항)</option>`).join('')}</optgroup>`).join('');
  const cur = sets.find(s => s.key === cfg.set);
  if (cur) {
    const choice = cur.items.filter(F.isChoice).length, use = playItems(cur).length, [lo, hi] = recommend();
    let info = `객관식 ${choice} · 주관식 ${cur.items.length - choice}문항 · 이 판에 권장 약 ${lo}~${hi}문항`;
    if (DUEL() && cfg.choiceOnly) info += choice ? ` · 1대1에서는 객관식 ${choice}문항만 내요` : ' · 객관식이 없어 주관식은 상대가 ⭕/❌로 판정해요';
    $('setInfo').innerHTML = esc(info) + (use < lo ? ` <span class="warn">— 문항이 적어 같은 문제가 다시 나올 수 있어요</span>` : '');
  }
}
$('modeOpts').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  cfg.mode = b.dataset.v; cfg.bestOf = MODE_INFO[cfg.mode].best;
  cfg.threat = cfg.mode !== 'omok';             // 오목은 위험 알림 끄기 권장
  drawSetup(); save();
};
$('groups').innerHTML = [2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}">${n}모둠</option>`).join('');
$('groups').onchange = () => { cfg.groups = +$('groups').value; save(); };
$('members').onchange = () => { cfg.members = +$('members').value; save(); };
$('reshuffle').onchange = () => { cfg.reshuffle = $('reshuffle').checked; save(); };
$('threat').onchange = () => { cfg.threat = $('threat').checked; save(); };
$('big').onchange = () => { cfg.big = $('big').checked; save(); };
$('choiceOnly').onchange = () => { cfg.choiceOnly = $('choiceOnly').checked; drawSetup(); save(); };
$('nameB').oninput = () => names[1] = $('nameB').value.trim();
$('nameW').oninput = () => names[2] = $('nameW').value.trim();
$('setSel').onchange = () => { cfg.set = $('setSel').value; drawSetup(); save(); };

/* ---------- 화면 전환 ---------- */
function show(id) {
  for (const s of ['setup', 'lineup', 'game', 'duel', 'final']) $(s).hidden = s !== id;
  if (id === 'setup' || id === 'lineup') document.body.dataset.turn = 'w';
  document.body.classList.toggle('big', cfg.big && !DUEL() && (id === 'game' || id === 'final'));
  try { window.scrollTo(0, 0); } catch (e) {}
}
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }

/* 모둠/선수 이름: 모둠 대항은 "3모둠", 1대1은 입력한 이름(없으면 흑돌·백돌) */
const gname = x => DUEL() ? (names[x] || (x === 1 ? '흑돌' : '백돌')) : x + '모둠';
const gnames = list => list.map(gname).join(' · ');

/* ---------- 모둠 편성 ---------- */
let lineup = null, first = E.BLACK;
function shuffleLineup() {
  lineup = E.makeLineup(cfg.groups); first = Math.random() < 0.5 ? E.BLACK : E.WHITE;
  const deck = $('deck'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  deck.innerHTML = Array.from({ length: cfg.groups }, (_, i) => `<div class="gcard" style="--dx:${Math.round((Math.random() - .5) * 120)}px">${i + 1}</div>`).join('');
  deck.hidden = false; $('teams').hidden = true; $('oddNote').textContent = ''; $('firstBox').textContent = '';
  $('startBtn').disabled = true; $('reshuffleBtn').disabled = true;
  deck.classList.remove('mix'); void deck.offsetWidth; deck.classList.add('mix');
  setTimeout(() => {
    deck.hidden = true;
    const team = (c, list) => `<div class="team ${cls(c)}"><h2><span class="dot ${cls(c)}"></span>${nm(c)}</h2><div class="gs">${list.map((g, i) => `<div class="gcard" style="animation-delay:${i * .12}s">${g}</div>`).join('')}</div></div>`;
    $('teams').innerHTML = team(E.BLACK, lineup.black) + team(E.WHITE, lineup.white);
    $('teams').hidden = false;
    $('oddNote').textContent = lineup.order.length % 2 ? '모둠 수가 홀수라 백 모둠이 차례를 조금 더 자주 받아요.' : '';
    $('firstBox').innerHTML = `첫 판 먼저 두는 색: <span class="dot ${cls(first)}" style="vertical-align:middle"></span> ${nm(first)}` + (cfg.bestOf > 1 ? ' <span class="note">(판마다 번갈아요)</span>' : '');
    $('startBtn').disabled = false; $('reshuffleBtn').disabled = false;
  }, reduce ? 50 : 1500);
}
$('toLineup').onclick = () => {
  const set = allSets().find(s => s.key === cfg.set);
  if (!set || !set.items.length) { toast('문제 세트를 골라 주세요'); return; }
  if (DUEL()) { const f = Math.random() < 0.5 ? E.BLACK : E.WHITE; startMatch({ order: [1, 2], black: [1], white: [2] }, f); toast(`${gname(f === E.BLACK ? 1 : 2)} 먼저 시작해요!`); return; }
  show('lineup'); shuffleLineup();
};
$('backSetup').onclick = () => { drawSetup(); show('setup'); };
$('reshuffleBtn').onclick = shuffleLineup;
$('startBtn').onclick = () => startMatch(lineup, first);

/* ---------- 게임 공통 ---------- */
let m = null, reveal = false, hoverCol = -1, answering = false, ghost = -1;
const G = () => m.current;
const bEl = () => $(DUEL() ? 'dboard' : 'board');
function startMatch(lu, firstColor) {
  const set = allSets().find(s => s.key === cfg.set);
  m = F.createMatch({ mode: cfg.mode, size: cfg.mode === 'omok' ? cfg.size : undefined, bestOf: cfg.bestOf, lineup: lu, first: firstColor,
    members: DUEL() ? 0 : cfg.members, reshuffle: !DUEL() && cfg.reshuffle, questions: playItems(set) });
  $('threat2').checked = cfg.threat;
  setupBoard(); show(DUEL() ? 'duel' : 'game'); render();
}
function setupBoard() {
  const b = G().board, el = bEl();
  el.style.gridTemplateColumns = `repeat(${b.cols},minmax(0,1fr))`;
  for (const x of [el, $('duel')]) x.style.setProperty('--ar', `${b.cols}/${b.rows}`);
  el.innerHTML = b.cells.map((_, i) => `<button class="cell" data-i="${i}" aria-label="${Math.floor(i / b.cols) + 1}행 ${i % b.cols + 1}열"></button>`).join('');
  reveal = false; answering = false; ghost = -1;
}
function render() {
  const g = G(), over = g.phase === 'over', t = F.turn(g);
  document.body.dataset.turn = over ? (g.winner === E.WHITE ? 'w' : g.winner === E.BLACK ? 'b' : 'w') : cls(t.color);
  if (g.phase !== 'place') ghost = -1;
  renderBoard();
  DUEL() ? renderDuel() : renderClass();
  syncTimer();
}
function renderBoard() {
  const g = G(), b = g.board, t = F.turn(g), over = g.phase === 'over', el = bEl();
  const last = E.lastMove(b), win = last && last.win ? last.win : [];
  const thr = (DUEL() ? cfg.threat : $('threat2').checked) && !over ? E.threats(b) : [];
  const placing = g.phase === 'place';
  el.classList.toggle('placing', placing);
  el.style.setProperty('--hov', t.color === E.BLACK ? '#1d1a18' : '#fff');
  if (!DUEL()) $('lock').hidden = placing || over;
  el.querySelectorAll('.cell').forEach(c => {
    const i = +c.dataset.i, r = Math.floor(i / b.cols), col = i % b.cols, v = b.cells[i];
    c.classList.toggle('on', !!v);
    c.classList.toggle('win', win.some(p => p.r === r && p.c === col));
    c.classList.toggle('last', !!last && last.r === r && last.c === col);
    const th = thr.filter(p => p.r === r && p.c === col);
    c.classList.toggle('threat', th.length > 0); c.classList.toggle('tw', th.length > 0 && th.every(p => p.color === E.WHITE));
    c.classList.toggle('col-hi', placing && b.gravity && !DUEL() && col === hoverCol);
    c.classList.toggle('ghost', placing && i === ghost);
    if (v && !c.firstChild) c.innerHTML = `<span class="stone ${cls(v)}"></span>`;
    if (!v && c.firstChild) c.innerHTML = '';
  });
}
const winsDots = c => m.bestOf > 1 ? `<span class="wins">${Array.from({ length: F.winsNeeded(m) }, (_, i) => `<i class="${i < m.wins[c] ? 'on' : ''}"></i>`).join('')}</span>` : '';
const timerHtml = () => `<div class="timer" id="timer"><div class="bar"><i id="tbar" style="width:100%"></i></div><span class="sec" id="tsec"></span><button id="tpause" title="P">⏸</button></div><p class="timeup" id="timeup" hidden></p>`;
const choicesHtml = item => `<div class="choices">${item.ch.map((c, i) => `<button data-ch="${i}">${i + 1}. ${esc(c)}</button>`).join('')}</div>`;
const whyText = g => ({ line: `${g.board.n}목 완성!`, full: '판이 가득 찼어요 — 맞힌 문제 수로 승부', ended: '판을 끝냈어요 — 맞힌 문제 수로 승부' }[g.outcome]);
const roundBtn = () => m.done ? `<button class="main" data-act="toFinal">${m.bestOf > 1 ? '최종 결과 보기 ▶' : '결과 화면 ▶'}</button>`
  : `<button class="main" data-act="nextGame">다음 판 ▶</button>`;

/* ---------- 교실 모둠 대항 화면 ---------- */
function renderClass() {
  const g = G(), b = g.board, t = F.turn(g), over = g.phase === 'over', need = F.winsNeeded(m);
  const side = c => { const list = c === E.BLACK ? g.lineup.black : g.lineup.white;
    return `<div class="side ${cls(c)} ${!over && t.color === c ? 'on' : ''}"><span class="dot ${cls(c)}"></span><b>${nm(c)}</b>${winsDots(c)}<span class="gs">${gnames(list)}</span><span class="n">정답 ${g.colorCorrect[c]}</span></div>`; };
  const roundTxt = m.bestOf > 1 ? `${m.games.length + (g.recorded ? 0 : 1)}판째<br>${m.bestOf}판 ${need}승` : `${E.MODES[b.mode].name}<br>${b.cols}×${b.rows}`;
  $('score').innerHTML = side(E.BLACK) + `<div class="round">${roundTxt}</div>` + side(E.WHITE);
  $('undo').disabled = !g.history.length || g.recorded;
  $('swap').disabled = g.phase !== 'question'; $('pass').disabled = over; $('end').disabled = over;
  $('bigBtn').setAttribute('aria-pressed', cfg.big);
  const p = $('panel'), item = F.question(g);
  const head = `<div class="turn"><span class="dot ${cls(t.color)}"></span><div>${nm(t.color)} · ${t.group}모둠 차례<small>${t.student ? t.student + '번 학생이 풀고 놓아요' : '모둠이 함께 풀어요'}</small></div></div>`;
  if (g.phase === 'question') {
    p.innerHTML = head + timerHtml() + (item.img ? `<img class="qimg" src="${esc(item.img)}" alt="">` : '') + `<p class="qtext">${esc(item.q)}</p>` + (F.isChoice(item) ? choicesHtml(item)
      : reveal ? `<p class="ans">정답: <b>${esc(item.a)}</b></p><div class="row"><button class="main" data-j="1">⭕ 맞혔어요</button><button data-j="0">❌ 틀렸어요</button></div>`
               : `<div class="row"><button class="main" data-reveal>정답 보기</button></div>`);
  } else if (g.phase === 'place') {
    p.innerHTML = head + `<p class="msg ok">정답! 🎉</p>` + timerHtml() + `<p class="qtext" style="font-size:22px">판에서 ${nm(t.color)}돌을 놓을 ${b.gravity ? '열' : '칸'}을 고르세요.</p>`;
  } else if (g.phase === 'wrong') {
    p.innerHTML = head + `<p class="msg no">아쉬워요!</p><p class="ans">정답: <b>${esc(item.a)}</b></p><p class="note">이번 차례는 돌을 놓지 못해요.</p><div class="row"><button class="main" data-next>다음 차례 ▶</button></div>`;
  } else {
    const r = g.winner ? `<div class="turn"><span class="dot ${cls(g.winner)}"></span><div>${nm(g.winner)} 승리!<small>${whyText(g)}</small></div></div>` : `<div class="turn"><div>무승부<small>${whyText(g)}</small></div></div>`;
    const a = F.awards(g), mk = (label, list) => list.length ? `<span class="badge">${label} ${esc(gnames(list))}</span>` : '';
    const rows = g.lineup.order.map(x => { const s = g.stats[x]; return `<tr><td>${F.colorOfGroup(g, x) === E.BLACK ? '●' : '○'} ${gname(x)}</td><td>${s.correct}/${s.asked}</td><td>${s.stones}</td><td>${s.blocks}</td></tr>`; }).join('');
    const series = m.bestOf > 1 ? `<p class="note">지금까지 흑 ${m.wins[1]}승 · 백 ${m.wins[2]}승 (${need}승 먼저 하면 우승)</p>` : '';
    const nextInfo = m.done ? '' : `<span class="note">다음 판 먼저: ${nm(E.other(g.first))}${m.opts.reshuffle ? ' · 모둠 다시 섞음' : ''}</span>`;
    p.innerHTML = r + series + `<div class="badges">${mk('🏆 정답왕', a.quizKing)}${mk('⭐ 결정적 한 수', a.decisive)}${mk('🛡 철벽 수비', a.wall)}</div>
      <table><thead><tr><th>모둠</th><th>정답/문제</th><th>놓은 돌</th><th>막아냄</th></tr></thead><tbody>${rows}</tbody></table><div class="row">${roundBtn()}${nextInfo}</div>`;
  }
}

/* ---------- 태블릿 1대1 화면 (흑 = 아래, 백 = 위쪽 180° 회전) ---------- */
function renderDuel() {
  const g = G(), t = F.turn(g), over = g.phase === 'over';
  for (const c of [E.BLACK, E.WHITE]) {
    const z = $(c === E.BLACK ? 'zoneB' : 'zoneW'), mine = !over && t.color === c;
    z.classList.toggle('me', mine); z.classList.toggle('wait', !over && !mine);
    z.innerHTML = zoneHtml(g, c, mine);
  }
  $('dUndo').disabled = !g.history.length || g.recorded;
}
function zoneHtml(g, c, mine) {
  const item = F.question(g), choice = F.isChoice(item), other = gname(E.other(c) === E.BLACK ? 1 : 2);
  let html = `<div class="who"><span class="dot ${cls(c)}"></span>${esc(gname(c === E.BLACK ? 1 : 2))}${winsDots(c)}<span class="n">정답 ${g.colorCorrect[c]}</span></div>`;
  if (g.phase === 'over') {
    html += g.winner === c ? `<p class="msg ok">이겼어요! 🎉</p>` : g.winner ? `<p class="msg no">아쉽게 졌어요</p>` : `<p class="msg">비겼어요</p>`;
    html += `<p class="waiting">${whyText(g)}${m.bestOf > 1 ? ` · ${m.wins[c]}승 ${m.wins[E.other(c)]}패` : ''}</p><div class="row">${roundBtn()}</div>`;
  } else if (mine) {
    if (g.phase === 'question') {
      html += timerHtml() + (item.img ? `<img class="qimg" src="${esc(item.img)}" alt="">` : '') + `<p class="qtext">${esc(item.q)}</p>` + (choice ? choicesHtml(item)
        : reveal ? `<p class="ans">정답: <b>${esc(item.a)}</b></p><p class="waiting">${esc(other)}이(가) 맞았는지 판정해요</p>`
                 : `<p class="waiting">답을 말한 뒤 눌러요</p><div class="row"><button class="main" data-reveal>정답 보기</button></div>`);
    } else if (g.phase === 'place') {
      html += `<p class="msg ok">정답! 🎉</p>` + timerHtml() + `<p class="waiting">판에서 ${g.board.gravity ? '열' : '칸'}을 ${cfg.tap === 2 ? '<b>두 번</b> 눌러' : '눌러'} 돌을 놓아요</p>`;
    } else if (g.phase === 'wrong') {
      html += `<p class="msg no">아쉬워요!</p><p class="ans">정답: <b>${esc(item.a)}</b></p><div class="row"><button class="main" data-next>다음 ▶</button></div>`;
    }
  } else {
    if (g.phase === 'question' && reveal && !choice) {
      html += `<p class="ans">정답: <b>${esc(item.a)}</b></p><p class="waiting">${esc(other)}의 답이 맞았나요?</p><div class="row"><button class="main" data-j="1">⭕ 맞았어요</button><button data-j="0">❌ 틀렸어요</button></div>`;
    } else if (g.phase === 'question') html += `<p class="waiting">${esc(other)}이(가) 문제를 푸는 중… 답을 말하지 말고 기다려요 🤫</p>`;
    else if (g.phase === 'place') html += `<p class="waiting">${esc(other)}이(가) 돌을 놓는 중… 어디를 막을지 생각해 봐요</p>`;
    else html += `<p class="waiting">${esc(other)}이(가) 틀렸어요. 곧 내 차례예요!</p><div class="row"><button data-next>다음 ▶</button></div>`;
  }
  return html;
}

function afterChange() {
  const g = G();
  if (g.phase === 'over' && !g.recorded) { F.finishGame(m); if (g.outcome === 'line') confetti(); }
  render();
}

/* ---------- 타이머 ---------- */
const T = { key: '', kind: '', total: 0, used: 0, start: 0, paused: false, fired: false, id: 0 };
function syncTimer() {
  const g = G(), key = [m.games.length, g.recorded, g.turns.count, g.phase, g.q, reveal, g.history.length].join('|');
  if (key !== T.key) {
    T.key = key; T.fired = false; T.paused = false; T.used = 0; T.start = performance.now();
    T.kind = g.phase === 'question' && !reveal && !answering && cfg.qTime ? 'q' : g.phase === 'place' && cfg.pTime ? 'p' : '';
    T.total = T.kind === 'q' ? cfg.qTime : T.kind === 'p' ? cfg.pTime : 0;
    clearInterval(T.id); if (T.kind) T.id = setInterval(tick, 100);
  }
  const box = $('timer'); if (box) box.hidden = !T.kind;
  const pb = $('tpause'); if (pb) pb.onclick = togglePause;
  tick();
}
const leftSec = () => Math.max(0, T.total - (T.used + (T.paused ? 0 : (performance.now() - T.start) / 1000)));
function togglePause() {
  if (!T.kind || T.fired) return;
  if (T.paused) { T.paused = false; T.start = performance.now(); } else { T.used += (performance.now() - T.start) / 1000; T.paused = true; }
  tick();
}
function tick() {
  if (!T.kind) return;
  const left = leftSec(), bar = $('tbar'), sec = $('tsec'), box = $('timer'), pb = $('tpause');
  if (bar) bar.style.width = (left / T.total * 100) + '%';
  if (sec) sec.textContent = Math.ceil(left);
  if (box) { box.classList.toggle('low', left <= 5 && left > 0); box.classList.toggle('paused', T.paused); }
  if (pb) pb.textContent = T.paused ? '▶' : '⏸';
  $('dPause').textContent = T.paused ? '▶' : '⏸';
  if (left <= 0 && !T.fired) {
    T.fired = true; clearInterval(T.id);
    const g = G();
    if (T.kind === 'q' && g.phase === 'question') {
      const item = F.question(g);
      if (F.isChoice(item)) { markChoices(-1, item.ci); answering = true; setTimeout(() => { answering = false; F.answer(g, false); afterChange(); }, 900); toast('시간이 끝났어요!'); }
      else { reveal = true; render(); toast('시간이 끝났어요! 정답을 확인해요'); }
    } else if (T.kind === 'p') { const tu = $('timeup'); if (tu) { tu.hidden = false; tu.textContent = '⏰ 상의 시간이 끝났어요! 얼른 놓아요'; } }
  }
}

/* ---------- 입력 ---------- */
function markChoices(picked, ci) {
  document.querySelectorAll('.choices button').forEach((x, k) => { x.disabled = true; if (k === ci) x.classList.add('ok'); else if (k === picked) x.classList.add('no'); });
}
function onPanelClick(e) {
  const btn = e.target.closest('button'); if (!btn || !m) return;
  const g = G();
  if (btn.dataset.ch !== undefined && g.phase === 'question' && !answering) {
    const i = +btn.dataset.ch, ok = F.check(g, i);
    answering = true; clearInterval(T.id); T.kind = '';
    markChoices(i, F.question(g).ci);
    setTimeout(() => { answering = false; F.answer(g, ok); afterChange(); }, 700);
  } else if (btn.hasAttribute('data-reveal')) { reveal = true; render(); }
  else if (btn.dataset.j !== undefined) { F.answer(g, btn.dataset.j === '1'); reveal = false; afterChange(); }
  else if (btn.hasAttribute('data-next')) { if (F.next(g)) afterChange(); }
  else if (btn.dataset.act === 'nextGame') { F.nextGame(m); setupBoard(); render(); }
  else if (btn.dataset.act === 'toFinal') showFinal();
}
for (const id of ['panel', 'zoneB', 'zoneW']) $(id).addEventListener('click', onPanelClick);

function tryPlace(i) {
  const g = G(), b = g.board;
  let r = Math.floor(i / b.cols); const c = i % b.cols;
  if (b.gravity) { r = E.dropRow(b, c); if (r < 0) return; }
  else if (!E.canPlace(b, r, c)) return;
  const target = r * b.cols + c;
  if (DUEL() && cfg.tap === 2 && ghost !== target) { ghost = target; renderBoard(); return; }   /* 첫 번째 누름: 미리 보기 */
  ghost = -1;
  if (F.place(g, r, c)) { reveal = false; afterChange(); }
}
for (const id of ['board', 'dboard']) $(id).addEventListener('click', e => {
  const el = e.target.closest('.cell'); if (!el || !m || G().phase !== 'place') return;
  tryPlace(+el.dataset.i);
});
$('board').addEventListener('pointermove', e => {
  if (!m || !G().board.gravity) return;
  const el = e.target.closest('.cell'), c = el ? +el.dataset.i % G().board.cols : -1;
  if (c === hoverCol) return;
  hoverCol = c;
  const placing = G().phase === 'place';
  document.querySelectorAll('#board .cell').forEach(x => x.classList.toggle('col-hi', placing && +x.dataset.i % G().board.cols === c));
});
const undo = () => { if (answering) return; reveal = false; ghost = -1; if (F.undo(G())) render(); };
$('undo').onclick = undo; $('dUndo').onclick = undo;
$('swap').onclick = () => { if (answering) return; reveal = false; if (F.swapQuestion(G())) render(); };
$('pass').onclick = () => { if (answering) return; reveal = false; if (F.pass(G())) afterChange(); };
$('end').onclick = () => { if (answering) return; if (F.endNow(G())) afterChange(); };
$('threat2').onchange = render;
$('bigBtn').onclick = () => { cfg.big = !cfg.big; save(); document.body.classList.toggle('big', cfg.big); render(); };
$('dPause').onclick = togglePause;
const quit = () => { if (confirmQuit()) { clearInterval(T.id); drawSetup(); show('setup'); } };
$('quit').onclick = quit; $('dQuit').onclick = quit;
function confirmQuit() {   /* 브라우저 confirm 대신 두 번 누르기 */
  if (confirmQuit.armed) { confirmQuit.armed = false; return true; }
  confirmQuit.armed = true; toast('한 번 더 누르면 처음 화면으로 가요'); setTimeout(() => confirmQuit.armed = false, 2500); return false;
}
const fullscreen = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('전체 화면을 열 수 없어요')); } catch (e) { toast('전체 화면을 열 수 없어요'); } };
$('full').onclick = fullscreen; $('dFull').onclick = fullscreen;
document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? '⛶ 전체 화면 끄기' : '⛶ 전체 화면'; });
document.addEventListener('keydown', e => {
  if (($('game').hidden && $('duel').hidden) || !m || e.target.closest('select,input')) return;
  const g = G();
  if (/^[1-4]$/.test(e.key) && g.phase === 'question') document.querySelector(`[data-ch="${+e.key - 1}"]`)?.click();
  else if ((e.key === 'Enter' || e.key === ' ') && g.phase === 'wrong') { e.preventDefault(); if (F.next(g)) afterChange(); }
  else if ((e.key === 'Enter' || e.key === ' ') && g.phase === 'question' && !F.isChoice(F.question(g)) && !reveal) { e.preventDefault(); reveal = true; render(); }
  else if (e.key === 'Enter' && g.phase === 'over') { e.preventDefault(); document.querySelector('[data-act]')?.click(); }
  else if (e.key === 'z' || e.key === 'Z') undo();
  else if (e.key === 'p' || e.key === 'P') togglePause();
});

/* ---------- 최종 결과 ---------- */
function showFinal() {
  clearInterval(T.id);
  const c = m.champion, last = G();
  const why = { wins: m.bestOf > 1 ? `${DUEL() ? gname(1) : '흑'} ${m.wins[1]}승 · ${DUEL() ? gname(2) : '백'} ${m.wins[2]}승` : '', correct: `판 승수가 같아 맞힌 문제 수로 결정 (흑 ${m.correct[1]} · 백 ${m.correct[2]})`, draw: '판 승수도, 맞힌 문제 수도 같아요' }[m.decidedBy];
  const a = F.matchAwards(m), mk = (label, list) => list.length ? `<span class="badge">${label} ${esc(gnames(list))}</span>` : '';
  const games = m.games.map((x, i) => `<span>${i + 1}판 ${x.winner ? (x.winner === 1 ? '● 흑' : '○ 백') + ' 승' : '무승부'}${x.outcome === 'line' ? '' : ' (정답 수)'}</span>`).join('');
  const groups = Object.keys(m.groupTotals).map(Number).sort((x, y) => x - y);
  const rows = groups.map(x => { const s = m.groupTotals[x]; return `<tr><td>${m.opts.reshuffle ? '' : (F.colorOfGroup(last, x) === E.BLACK ? '● ' : '○ ')}${esc(gname(x))}</td><td>${s.correct}/${s.asked}</td><td>${s.stones}</td><td>${s.blocks}</td><td>${s.decisive}</td></tr>`; }).join('');
  const champName = c ? (DUEL() ? gname(c === E.BLACK ? 1 : 2) : nm(c)) : '';
  $('final').innerHTML = `<h1>${c ? `<span class="dot ${cls(c)}"></span>${esc(champName)} 우승!` : '무승부!'}</h1><p class="sub">${esc(why)}</p>
    ${c && !DUEL() ? `<p class="sub">${gnames(c === E.BLACK ? last.lineup.black : last.lineup.white)} 모두 축하해요!</p>` : ''}
    <div class="games">${games}</div>
    <div class="card"><h2>${DUEL() ? '두 사람 기록' : '모둠별 기록'}</h2><div class="badges">${mk('🏆 정답왕', a.quizKing)}${mk('⭐ 결정적 한 수', a.decisive)}${mk('🛡 철벽 수비', a.wall)}</div>
    <table><thead><tr><th>${DUEL() ? '이름' : '모둠'}</th><th>정답/문제</th><th>놓은 돌</th><th>막아냄</th><th>결정적 한 수</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row" style="justify-content:center"><button class="main" id="againSame">${DUEL() ? '한 번 더 대결' : '같은 편성으로 다시'}</button>${DUEL() ? '' : '<button id="againNew">모둠 다시 편성</button>'}<button id="toSetup">설정으로</button></div>`;
  show('final');
  document.body.dataset.turn = c === E.BLACK ? 'b' : 'w';
  if (c) confetti();
  $('againSame').onclick = () => startMatch(last.lineup, E.other(last.first));
  if ($('againNew')) $('againNew').onclick = () => { show('lineup'); shuffleLineup(); };
  $('toSetup').onclick = () => { drawSetup(); show('setup'); };
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('confetti'), colors = ['#F2B33D', '#E2483D', '#2F8A4F', '#2f7fd1', '#fff', '#1d1a18'];
  box.innerHTML = Array.from({ length: 70 }, () => `<i style="left:${Math.random() * 100}%;background:${colors[Math.floor(Math.random() * colors.length)]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .6}s"></i>`).join('');
  setTimeout(() => box.innerHTML = '', 4800);
}

drawSetup();
show('setup');
}
