/* 퀴즈 오목 (A11) · app.js — 설정 · 모둠 편성 · 게임 진행 · 결과 화면 (기획서 5·6·8·10장)
   두 가지 방식: 교실 모둠 대항(#game) / 태블릿 1대1 마주 보기(#duel)
   로직은 engine.js(판)·flow.js(차례·대국)에 있고, 여기서는 화면과 타이머만 다룹니다. */
{
const E = window.OmokEngine, F = window.OmokFlow, AI = window.OmokAI, SFX = window.OmokSFX;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nm = c => (c === E.BLACK ? '흑' : '백'), cls = c => (c === E.BLACK ? 'b' : 'w');
/* 쉬는 시간 놀이 버전(games/omok/?play): 문제 없이 바로 돌 놓기. 설정은 퀴즈 버전과 따로 저장 */
const PLAY = new URLSearchParams(location.search).has('play');
const CFG_KEY = PLAY ? 'eduCafe.omokPlay.cfg.v1' : 'eduCafe.omok.cfg.v1', SETS_KEY = 'eduCafe.goldenbell.sets.v1';
/* 학생 태블릿용 링크·QR 주소: 실제 사이트(또는 지금 주소가 사이트·내 컴퓨터일 때는 지금 주소) */
const SITE = 'https://mary-park.github.io/mirim-education-cafe/games/omok/';
const baseUrl = () => (/^https?:$/.test(location.protocol) && /github\.io$|^localhost$|^127\./.test(location.hostname) ? location.origin + location.pathname : SITE) + (PLAY ? '?play' : '');

/* ---------- 설정 ---------- */
const MODE_INFO = {
  sam:    { label: '삼목', sub: '3×3 · 1~2학년', best: 3 },
  sa:     { label: '사목', sub: '6×6 · 3~4학년', best: 1 },
  omok:   { label: '오목', sub: '9×9~ · 5~6학년', best: 1 },
  sadrop: { label: '사목 낙하', sub: '7×6 · 조금 어려워요', best: 1, hard: true }
};
const DEF = { way: 'class', mode: 'sam', size: 9, bestOf: 3, groups: 4, members: 4, reshuffle: false, qTime: 30, pTime: 15,
  set: 'o:omok-low-mix', threat: true, big: false, choiceOnly: true, tap: 2,
  hint: 3, theme: 'go', sound: true, vol: 70, foe: 'friend', level: 'easy', order: 'q' };
let cfg = { ...DEF };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); } catch (e) {}
if (!MODE_INFO[cfg.mode]) cfg.mode = 'sam';
if (cfg.way !== 'duel') cfg.way = 'class';
if (!['go', 'cookie', 'paw'].includes(cfg.theme)) cfg.theme = 'go';
if (!AI.LEVELS[cfg.level]) cfg.level = 'easy';
if (cfg.foe !== 'cpu') cfg.foe = 'friend';
if (cfg.order !== 'cell') cfg.order = 'q';
const CELLFIRST = () => !PLAY && cfg.mode === 'sam' && cfg.order === 'cell';   // 삼목 '칸 먼저 고르기'
if (PLAY) {
  document.body.classList.add('playmode'); document.title = '오목 놀이 · 에듀케이션 카페';
  $('heroTitle').textContent = '오목 놀이'; $('heroSub').textContent = '문제 없이 바로! 번갈아 돌을 놓아 먼저 한 줄을 만드는 쉬는 시간 놀이예요.';
  $('h6').textContent = '5. 돌 · 소리';
}
SFX.set({ on: cfg.sound, vol: cfg.vol });
const save = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {} };
const names = { 1: '', 2: '' };          // 1대1 이름 (저장하지 않음)
const DUEL = () => cfg.way === 'duel';
const CPU = () => DUEL() && cfg.foe === 'cpu';         // 컴퓨터와 대결: 나 = 흑(아래), 컴퓨터 = 백(위)
const THEMES = { go: '⚫⚪ 바둑돌', cookie: '🍪 쿠키', paw: '🐾 발자국' };

/* 문제 세트 목록: 오목 예시 · 내 세트 · 골든벨 예시 */
function gbItem(it) {
  if (!Array.isArray(it)) return it;
  const [q, a, ch, img] = it;   // 골든벨 예시 배열 형식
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
  $('orderField').hidden = $('orderNote').hidden = cfg.mode !== 'sam';
  opts($('orderOpts'), [['q', '문제 먼저'], ['cell', '칸 먼저 고르기']], cfg.order, v => cfg.order = v);
  $('orderNote').textContent = cfg.order === 'cell' ? '놓을 칸을 먼저 찜하고 문제를 풀어요. 맞히면 그 칸에 돌이 놓이고, 틀리면 빈칸으로 돌아가요.' : '문제를 맞힌 다음에 놓을 칸을 골라요.';
  opts($('qtOpts'), [[0, '끄기'], [20, '20초'], [30, '30초'], [60, '60초']], cfg.qTime, v => cfg.qTime = +v);
  opts($('ptOpts'), [[0, '끄기'], [15, '15초'], [30, '30초']], cfg.pTime, v => cfg.pTime = +v);
  opts($('tapOpts'), [[2, '두 번 눌러 놓기'], [1, '한 번에 놓기']], cfg.tap, v => cfg.tap = +v);
  opts($('foeOpts'), [['friend', '👫 친구와 마주 보기'], ['cpu', '🤖 컴퓨터와']], cfg.foe, v => cfg.foe = v);
  opts($('lvOpts'), Object.entries(AI.LEVELS).map(([k, l]) => [k, l.label]), cfg.level, v => cfg.level = v);
  $('lvField').hidden = !CPU(); $('nameWField').hidden = CPU();
  $('nameBLabel').textContent = CPU() ? '● 내 이름 (흑)' : '● 흑 (아래쪽)';
  $('nameB').placeholder = CPU() ? '나' : '흑돌';
  $('duelNote').textContent = CPU() ? '혼자 연습하는 모드예요. 컴퓨터도 문제를 풀고, 맞히면 돌을 놓아요. 이름은 저장하지 않아요.'
    : '이름은 저장하지 않아요. 태블릿을 책상에 눕혀 두고 마주 앉아요. 세로로 두면 판이 더 커요.';
  opts($('hintOpts'), [[0, '끄기'], [3, '판마다 3번'], [99, '마음껏']], cfg.hint, v => cfg.hint = +v);
  opts($('themeOpts'), Object.entries(THEMES).map(([k, t]) => [k, `<span class="tdemo t-${k}"><span class="stone b"></span><span class="stone w"></span></span>${t.split(' ')[1]}`]), cfg.theme, v => { cfg.theme = v; applyTheme(); });
  opts($('soundOpts'), [[1, '🔊 켜기'], [0, '🔇 끄기']], cfg.sound ? 1 : 0, v => { cfg.sound = v === '1'; SFX.set({ on: cfg.sound }); if (cfg.sound) { SFX.init(); SFX.stone(); } });
  $('vol').value = cfg.vol; $('volTxt').textContent = cfg.vol; $('vol').disabled = !cfg.sound;
  $('groups').value = cfg.groups; $('members').value = cfg.members;
  $('reshuffle').checked = cfg.reshuffle; $('threat').checked = cfg.threat; $('big').checked = cfg.big;
  $('choiceOnly').checked = cfg.choiceOnly; $('nameB').value = names[1]; $('nameW').value = names[2];
  const sets = allSets();
  if (!sets.some(s => s.key === cfg.set)) cfg.set = sets[0] ? sets[0].key : '';
  const groups = [...new Set(sets.map(s => s.group))];
  $('setSel').innerHTML = groups.map(gp => `<optgroup label="${esc(gp)}">${sets.filter(s => s.group === gp).map(s => `<option value="${esc(s.key)}" ${s.key === cfg.set ? 'selected' : ''}>${esc(s.title)} (${s.items.length}문항)</option>`).join('')}</optgroup>`).join('');
  const cur = sets.find(s => s.key === cfg.set);
  $('delSet').hidden = !(cur && cur.key.startsWith('m:'));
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
$('vol').oninput = () => { cfg.vol = +$('vol').value; $('volTxt').textContent = cfg.vol; SFX.set({ vol: cfg.vol }); save(); };
$('vol').onchange = () => { SFX.init(); SFX.stone(); };
function applyTheme() { document.body.dataset.theme = cfg.theme; }
function soundIcons() { for (const id of ['soundBtn', 'dSound']) { $(id).textContent = cfg.sound ? '🔊' : '🔇'; $(id).setAttribute('aria-pressed', String(!cfg.sound)); } }
const toggleSound = () => { cfg.sound = !cfg.sound; SFX.set({ on: cfg.sound }); save(); soundIcons(); if (cfg.sound) { SFX.init(); SFX.stone(); } toast(cfg.sound ? '소리를 켰어요' : '소리를 껐어요'); };
$('soundBtn').onclick = toggleSound; $('dSound').onclick = toggleSound;

/* ---------- 문제 세트 만들기 (5단계): 표 붙여넣기 · 엑셀 · 공유 링크 — 공통 문제 라이브러리 shared/qset/qset.js ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function readMine() { try { const a = JSON.parse(localStorage.getItem(SETS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function writeMine(list) { try { localStorage.setItem(SETS_KEY, JSON.stringify(list)); return true; } catch (e) { toast('브라우저 저장 공간이 꽉 찼어요'); return false; } }
const cleanItem = x => { const o = { q: String(x.q || '').trim(), a: String(x.a ?? '').trim() };
  if (Array.isArray(x.ch) && x.ch.filter(c => String(c || '').trim()).length >= 2 && Number.isInteger(x.ci)) { o.ch = [0, 1, 2, 3].map(j => String(x.ch[j] || '')); o.ci = Math.min(3, Math.max(0, x.ci)); o.a = o.ch[o.ci]; }
  if (x.img && /^https?:\/\//i.test(x.img)) o.img = x.img; if (x.hint) o.hint = String(x.hint).trim(); return o; };
/* 내 세트에 저장(같은 이름·같은 문제면 다시 만들지 않음) → 그 세트를 고름 */
function addMine(title, items) {
  const list = readMine(), clean = items.map(cleanItem).filter(x => x.q && x.a);
  const same = list.find(s => s && s.title === title && JSON.stringify((s.items || []).map(cleanItem)) === JSON.stringify(clean));
  const set = same || { id: uid(), title, items: clean, updated: Date.now() };
  if (!same) { list.unshift(set); if (!writeMine(list)) return null; }
  cfg.set = 'm:' + set.id; save(); return set;
}

/* 표 붙여넣기 창 */
const modal = $('pasteModal');
$('pasteOpen').onclick = () => { modal.hidden = false; $('pasteInfo').textContent = ''; $('pasteTitle').focus(); };
$('pasteCancel').onclick = () => { modal.hidden = true; };
modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) modal.hidden = true; });
$('pasteSave').onclick = () => {
  const rows = EduQSet.parseTable($('pasteBox').value);
  if (!rows.length) { $('pasteInfo').textContent = '붙여넣은 내용이 없어요'; return; }
  const r = EduQSet.rowsToItems(rows, { requireAnswer: true });
  if (!r.items.length) { $('pasteInfo').textContent = '문제를 찾지 못했어요. A열 문제 · B열 정답 순서인지 확인해 주세요'; return; }
  const title = $('pasteTitle').value.trim() || `새 세트 ${new Date().toLocaleDateString('ko-KR')}`;
  if (!addMine(title, r.items)) return;
  modal.hidden = true; $('pasteBox').value = ''; $('pasteTitle').value = '';
  drawSetup();
  toast(`'${title}' ${r.items.length}문제를 저장했어요${r.noAns ? ` · 정답 빈칸 ${r.noAns}줄은 뺐어요` : ''}${r.bad ? ` · 객관식 ${r.bad}개는 정답을 ①로 정해 뒀어요` : ''}`);
};

/* 엑셀 파일 열기 (브라우저 안에서만 읽음, 서버로 보내지 않음). 시트마다 세트 하나 */
const XLSX_SRCS = ['https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'];
let xlsxP = null;
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return xlsxP || (xlsxP = new Promise((res, rej) => { let k = 0; const next = () => { if (k >= XLSX_SRCS.length) { xlsxP = null; rej(new Error('load')); return; }
    const sc = document.createElement('script'); sc.src = XLSX_SRCS[k++]; sc.onload = () => window.XLSX ? res(window.XLSX) : next(); sc.onerror = () => { sc.remove(); next(); }; document.head.appendChild(sc); }; next(); }));
}
$('openFile').onclick = () => { $('xlsFile').value = ''; $('xlsFile').click(); };
$('xlsFile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const base = f.name.replace(/\.[^.]+$/, '');
  try {
    let sheets;
    if (/\.(csv|tsv|txt)$/i.test(f.name)) sheets = [{ name: base, rows: EduQSet.parseTable(await f.text()) }];
    else {
      toast('엑셀 파일을 읽는 중이에요…');
      const X = await loadXlsx(), wb = X.read(await f.arrayBuffer(), { type: 'array' });
      sheets = wb.SheetNames.map(n => ({ name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }) }));
    }
    let made = 0, total = 0, first = null;
    for (const sh of sheets) {
      const r = EduQSet.rowsToItems(sh.rows, { requireAnswer: true }); if (!r.items.length) continue;
      const set = addMine(sheets.length > 1 ? `${base} · ${sh.name}` : base, r.items); if (!set) break;
      first = first || set; made++; total += r.items.length;
    }
    if (!made) { toast('문제를 찾지 못했어요. A열 문제 · B열 정답 형식인지 확인해 주세요'); return; }
    cfg.set = 'm:' + first.id; save(); drawSetup();
    toast(`${made}개 세트, ${total}문제를 가져왔어요`);
  } catch (err) { console.error(err); toast('파일을 읽지 못했어요. 인터넷 연결을 확인하거나 표 붙여넣기를 써 주세요'); }
};
$('getTemplate').onclick = async () => { const r = await EduQSet.downloadTemplate(); toast(EduQSet.TEMPLATE_MSG[r]); };
$('delSet').onclick = () => {
  if (!cfg.set.startsWith('m:')) return;
  if (!confirmQuit.armedFor('del')) { toast('한 번 더 누르면 이 세트를 지워요 (다른 게임의 내 세트에서도 사라져요)'); return; }
  writeMine(readMine().filter(s => 'm:' + s.id !== cfg.set)); cfg.set = ''; save(); drawSetup(); toast('세트를 지웠어요');
};

/* 공유 링크: 골든벨과 같은 형식(#s=, 서버 없이 주소 안에 압축). 힌트도 함께 담음 */
function b64u(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const b = atob(str), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function encodeSet(title, items) {
  const rows = items.map(cleanItem).map(x => { const mc = F.isChoice(x), url = x.img || '', r = [x.q, x.a];
    if (mc || url || x.hint) r.push(mc ? x.ch : 0, mc ? x.ci : 0); if (url || x.hint) r.push(url); if (x.hint) r.push(x.hint); return r; });
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 2, t: title, i: rows }));
  if ('CompressionStream' in window) { try { const st = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); return 'z' + b64u(new Uint8Array(await new Response(st).arrayBuffer())); } catch (e) {} }
  return 'u' + b64u(bytes);
}
async function decodeSet(code) {
  let bytes = unb64u(code.slice(1));
  if (code[0] === 'z') { const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); bytes = new Uint8Array(await new Response(st).arrayBuffer()); }
  const o = JSON.parse(new TextDecoder().decode(bytes));
  return { title: String(o.t || '공유받은 세트'), items: (o.i || []).map(([q, a, ch, ci, img, hint]) => cleanItem({ q, a, ch: Array.isArray(ch) ? ch : null, ci: +ci || 0, img, hint })).filter(x => x.q && x.a) };
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (_) {} ta.remove(); } }
$('copyLink').onclick = async () => {
  const set = allSets().find(s => s.key === cfg.set); if (!set || !set.items.length) { toast('문제 세트를 골라 주세요'); return; }
  const url = location.href.split('#')[0] + '#s=' + await encodeSet(set.title, set.items);
  await copyText(url); toast(`링크를 복사했어요 (${url.length.toLocaleString()}자). 링크 안에 정답도 들어 있어요`);
};
let shared = null;
/* 링크 뒤 설정값(#…&way=duel&mode=sam&size=9&best=3&foe=cpu&lv=easy&order=cell) → 설정에 반영 */
function applyLinkOpts(h) {
  const get = k => (h.match(new RegExp('[#&]' + k + '=(\\w+)')) || [])[1];
  const way = get('way'), mode = get('mode'), size = +get('size'), best = +get('best'), foe = get('foe'), lv = get('lv'), order = get('order');
  let any = false;
  if (way === 'duel' || way === 'class') { cfg.way = way; any = true; }
  if (mode && MODE_INFO[mode]) { cfg.mode = mode; cfg.bestOf = MODE_INFO[mode].best; cfg.threat = mode !== 'omok'; any = true; }
  if ([9, 11, 13].includes(size)) cfg.size = size;
  if ([1, 3, 5].includes(best)) cfg.bestOf = best;
  if (foe === 'cpu' || foe === 'friend') cfg.foe = foe;
  if (lv && AI.LEVELS[lv]) cfg.level = lv;
  if (order === 'cell' || order === 'q') cfg.order = order;
  return any;
}
async function checkHash() {
  const h = location.hash; if (!h) return;
  const fromLink = applyLinkOpts(h);
  const mm = h.match(/[#&]s=([zu][A-Za-z0-9_-]+)/);
  if (!mm) {
    if (fromLink) { save(); drawSetup(); history.replaceState(null, '', location.pathname + location.search); toast('선생님이 보낸 설정으로 맞췄어요. 시작을 눌러요!'); }
    return;
  }
  try {
    shared = await decodeSet(mm[1]);
    if (!shared.items.length) throw new Error('empty');
    $('sharedTitle').textContent = `${shared.title} (${shared.items.length}문제)`; $('sharedBanner').hidden = false; drawSetup();
  } catch (e) { toast('공유 링크를 읽지 못했어요. 링크가 잘렸는지 확인해 주세요'); }
}

/* ---------- 7단계: 태블릿용 링크 · QR (지금 고른 판·세트로 1대1이 미리 골라진 주소) ---------- */
let qrFoe = 'friend', qrUrl = '';
function linkOpts(foe) {
  const o = { way: 'duel', mode: cfg.mode, best: cfg.bestOf };
  if (cfg.mode === 'omok') o.size = cfg.size;
  if (CELLFIRST()) o.order = 'cell';
  if (foe === 'friend') o.foe = 'friend'; else { o.foe = 'cpu'; o.lv = foe; }
  return Object.entries(o).map(([k, v]) => `${k}=${v}`).join('&');
}
async function drawQr() {
  const set = allSets().find(s => s.key === cfg.set);
  if (!PLAY && (!set || !set.items.length)) { toast('문제 세트를 골라 주세요'); return false; }
  opts($('qrFoe'), [['friend', '👫 친구와'], ['easy', '🤖 쉬움'], ['normal', '🤖 보통'], ['hard', '🤖 어려움']], qrFoe, v => { qrFoe = v; drawQr(); });
  const m0 = MODE_INFO[cfg.mode];
  $('qrWhat').textContent = `학생 태블릿에서 이 QR을 찍으면 '태블릿 1대1'로 ${m0.label}${cfg.mode === 'omok' ? ` ${cfg.size}×${cfg.size}` : ''} · ${cfg.bestOf > 1 ? `${cfg.bestOf}판 ${Math.ceil(cfg.bestOf / 2)}승` : '1판'}${CELLFIRST() ? ' · 칸 먼저 고르기' : ''}${PLAY ? '' : ` · '${set.title}' 세트`}가 골라진 채로 열려요.`;
  qrUrl = baseUrl() + '#' + linkOpts(qrFoe) + (PLAY ? '' : '&s=' + await encodeSet(set.title, set.items));
  $('qrUrl').textContent = qrUrl;
  try {
    const q = qrcode(0, 'L'); q.addData(qrUrl); q.make();
    const n = q.getModuleCount();
    $('qrImg').innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true, alt: '태블릿용 링크 QR 코드' });
    $('qrFullImg').innerHTML = $('qrImg').innerHTML;
    $('qrMsg').textContent = n > 97 ? '문항이 많아 QR이 촘촘해요. 크게 띄워서 찍어 주세요' : '태블릿 카메라로 찍어요';
    $('qrBig').disabled = false;
  } catch (e) {
    $('qrImg').innerHTML = '<p class="note" style="padding:20px">QR에 담기에는 링크가 너무 길어요.</p>';
    $('qrMsg').textContent = `문항이 많아 QR을 만들 수 없어요 (${qrUrl.length.toLocaleString()}자). 링크를 복사해 보내거나, 문항을 60개쯤으로 줄인 세트를 써 주세요.`;
    $('qrBig').disabled = true;
  }
  $('qrFullTxt').textContent = `📱 카메라로 찍어요 · ${m0.label} 1대1${qrFoe === 'friend' ? '' : ` · 🤖 ${AI.LEVELS[qrFoe].label}`}`;
  return true;
}
$('qrOpen').onclick = async () => { if (await drawQr()) $('qrModal').hidden = false; };
$('qrClose').onclick = () => $('qrModal').hidden = true;
$('qrModal').addEventListener('click', e => { if (e.target === $('qrModal')) $('qrModal').hidden = true; });
$('qrCopy').onclick = async () => { await copyText(qrUrl); toast(PLAY ? '링크를 복사했어요' : '링크를 복사했어요. 링크 안에 정답도 들어 있어요'); };
$('qrBig').onclick = () => { $('qrFull').hidden = false; try { $('qrFull').requestFullscreen?.().catch(() => {}); } catch (e) {} };
const closeQrFull = () => { $('qrFull').hidden = true; try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} };
$('qrFullClose').onclick = closeQrFull;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('qrFull').hidden) closeQrFull(); else $('qrModal').hidden = true; } });

function adoptShared() {
  if (!shared) return; const set = addMine(shared.title, shared.items);
  $('sharedBanner').hidden = true; history.replaceState(null, '', location.pathname + location.search);
  drawSetup(); return set;
}
$('sharedSave').onclick = () => { if (adoptShared()) toast('내 세트에 저장했어요'); };
$('sharedPlay').onclick = () => { if (adoptShared()) $('toLineup').click(); };

/* ---------- 화면 전환 ---------- */
function show(id) {
  for (const s of ['setup', 'lineup', 'game', 'duel', 'final']) $(s).hidden = s !== id;
  if (id === 'setup' || id === 'lineup') document.body.dataset.turn = 'w';
  document.body.classList.toggle('big', cfg.big && !DUEL() && (id === 'game' || id === 'final'));
  try { window.scrollTo(0, 0); } catch (e) {}
}
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }

/* 모둠/선수 이름: 모둠 대항은 "3모둠", 1대1은 입력한 이름(없으면 흑돌·백돌) */
const gname = x => !DUEL() ? x + '모둠' : CPU() && x === 2 ? `🤖 컴퓨터(${AI.LEVELS[cfg.level].label})` : (names[x] || (x === 1 ? (CPU() ? '나' : '흑돌') : '백돌'));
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
  if (!PLAY && (!set || !set.items.length)) { toast('문제 세트를 골라 주세요'); return; }
  if (DUEL()) { const f = Math.random() < 0.5 ? E.BLACK : E.WHITE; startMatch({ order: [1, 2], black: [1], white: [2] }, f); toast(CPU() && f === E.WHITE ? '컴퓨터가 먼저 시작해요!' : `${gname(f === E.BLACK ? 1 : 2)} 먼저 시작해요!`); return; }
  show('lineup'); shuffleLineup();
};
$('backSetup').onclick = () => { drawSetup(); show('setup'); };
$('reshuffleBtn').onclick = shuffleLineup;
$('startBtn').onclick = () => startMatch(lineup, first);

/* ---------- 게임 공통 ---------- */
let m = null, reveal = false, hoverCol = -1, answering = false, ghost = -1;
let hint = { key: '', text: '', drop: -1 };      // 지금 문제에 쓴 힌트 (문제가 바뀌면 사라짐)
let lastThreats = 0;                              // 위험 알림 소리: 위험 칸이 새로 생길 때만
const cpu = { id: 0, says: '', picked: -1 };      // 컴퓨터 차례 진행 (예약된 동작)
const cpuTurn = () => !!m && CPU() && G().phase !== 'over' && F.turn(G()).color === E.WHITE;
const qKey = g => [m.games.length, g.turns.count, g.q, g.history.length].join('|');
const G = () => m.current;
const bEl = () => $(DUEL() ? 'dboard' : 'board');
function startMatch(lu, firstColor) {
  const set = allSets().find(s => s.key === cfg.set) || { items: [] };
  m = F.createMatch({ noQuiz: PLAY, cellFirst: CELLFIRST(), mode: cfg.mode, size: cfg.mode === 'omok' ? cfg.size : undefined, bestOf: cfg.bestOf, lineup: lu, first: firstColor,
    members: DUEL() ? 0 : cfg.members, reshuffle: !DUEL() && cfg.reshuffle, questions: PLAY ? [] : playItems(set) });
  $('threat2').checked = cfg.threat;
  $('duel').classList.toggle('cpu', CPU());
  cpuCancel(); soundIcons();
  setupBoard(); show(DUEL() ? 'duel' : 'game'); render();
}
function setupBoard() {
  const b = G().board, el = bEl();
  el.style.gridTemplateColumns = `repeat(${b.cols},minmax(0,1fr))`;
  for (const x of [el, $('duel')]) x.style.setProperty('--ar', `${b.cols}/${b.rows}`);
  el.innerHTML = b.cells.map((_, i) => `<button class="cell" data-i="${i}" aria-label="${Math.floor(i / b.cols) + 1}행 ${i % b.cols + 1}열"></button>`).join('');
  reveal = false; answering = false; ghost = -1; lastThreats = 0; hint = { key: '', text: '', drop: -1 };
  G().hintsUsed = { 1: 0, 2: 0 };
}
function render() {
  const g = G(), over = g.phase === 'over', t = F.turn(g);
  document.body.dataset.turn = over ? (g.winner === E.WHITE ? 'w' : g.winner === E.BLACK ? 'b' : 'w') : cls(t.color);
  if (g.phase !== 'place' && g.phase !== 'pick') ghost = -1;
  if (g.phase !== 'question' || hint.key !== qKey(g)) hint = { key: '', text: '', drop: -1 };
  renderBoard();
  DUEL() ? renderDuel() : renderClass();
  syncTimer();
  cpuDrive();
}
function renderBoard() {
  const g = G(), b = g.board, t = F.turn(g), over = g.phase === 'over', el = bEl();
  const last = E.lastMove(b), win = last && last.win ? last.win : [];
  const thr = (DUEL() ? cfg.threat : $('threat2').checked) && !over ? E.threats(b) : [];
  if (thr.length > lastThreats) SFX.threat();
  lastThreats = thr.length;
  const placing = g.phase === 'place' || g.phase === 'pick';
  el.classList.toggle('placing', placing);
  const pend = g.pending ? g.pending.r * b.cols + g.pending.c : -1;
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
    c.classList.toggle('pend', i === pend && !v);
    if (v && !c.firstChild) c.innerHTML = `<span class="stone ${cls(v)}"></span>`;
    if (!v && c.firstChild) c.innerHTML = '';
  });
}
const winsDots = c => m.bestOf > 1 ? `<span class="wins">${Array.from({ length: F.winsNeeded(m) }, (_, i) => `<i class="${i < m.wins[c] ? 'on' : ''}"></i>`).join('')}</span>` : '';
const timerHtml = () => `<div class="timer" id="timer"><div class="bar"><i id="tbar" style="width:100%"></i></div><span class="sec" id="tsec"></span><button id="tpause" title="P">⏸</button></div><p class="timeup" id="timeup" hidden></p>`;
const choicesHtml = (item, cpuSide) => `<div class="choices">${item.ch.map((c, i) => {
  const gone = i === hint.drop, cls2 = cpuSide && cpu.picked >= 0 ? (i === item.ci ? ' ok' : i === cpu.picked ? ' no' : '') : '';
  return `<button ${cpuSide ? 'data-cpu' : `data-ch="${i}"`} class="${gone ? 'gone' : ''}${cls2}" ${gone || cpuSide ? 'disabled' : ''}>${i + 1}. ${esc(c)}</button>`; }).join('')}</div>`;
/* 💡 힌트: 세트의 힌트 → 없으면 객관식은 틀린 보기 하나 지우기, 주관식은 정답의 첫 소리(초성) */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const chosung = s => [...String(s)].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch === ' ' ? ' ' : ch; }).join('');
function hintLeft(g, color) { return cfg.hint >= 99 ? Infinity : Math.max(0, cfg.hint - ((g.hintsUsed || {})[color] || 0)); }
function hintHtml(g, color) {
  if (!cfg.hint) return '';
  if (hint.key === qKey(g)) return hint.text ? `<p class="hinttxt">💡 ${esc(hint.text)}</p>` : '';
  const left = hintLeft(g, color);
  return `<div class="hintrow"><button class="hintbtn" data-hint ${left ? '' : 'disabled'}>💡 힌트${cfg.hint < 99 ? ` <small>(${left}번 남음)</small>` : ''}</button></div>`;
}
function useHint(g) {
  const t = F.turn(g), item = F.question(g);
  if (g.phase !== 'question' || !item || hint.key === qKey(g) || !hintLeft(g, t.color)) return;
  g.hintsUsed = g.hintsUsed || { 1: 0, 2: 0 }; g.hintsUsed[t.color]++;
  hint = { key: qKey(g), text: '', drop: -1 };
  if (item.hint) hint.text = item.hint;
  else if (F.isChoice(item)) { const wrong = item.ch.map((_, i) => i).filter(i => i !== item.ci && String(item.ch[i]).trim()); hint.drop = wrong[Math.floor(Math.random() * wrong.length)]; hint.text = '틀린 보기 하나를 지웠어요'; }
  else hint.text = `첫 소리: ${chosung(item.a)} (${[...String(item.a).replace(/\s/g, '')].length}글자)`;
  SFX.hint(); render();
}
const whyText = g => PLAY ? ({ line: `${g.board.n}목 완성!`, full: '판이 가득 찼어요 — 비겼어요', ended: '판을 끝냈어요 — 비겼어요' }[g.outcome])
  : ({ line: `${g.board.n}목 완성!`, full: '판이 가득 찼어요 — 맞힌 문제 수로 승부', ended: '판을 끝냈어요 — 맞힌 문제 수로 승부' }[g.outcome]);
const pendNote = g => g.pending ? `<p class="pendnote">📍 찜한 칸: ${g.board.gravity ? `${g.pending.c + 1}열` : `${g.pending.r + 1}행 ${g.pending.c + 1}열`} — 맞히면 여기에 놓여요</p>` : '';
const roundBtn = () => m.done ? `<button class="main" data-act="toFinal">${m.bestOf > 1 ? '최종 결과 보기 ▶' : '결과 화면 ▶'}</button>`
  : `<button class="main" data-act="nextGame">다음 판 ▶</button>`;

/* ---------- 교실 모둠 대항 화면 ---------- */
function renderClass() {
  const g = G(), b = g.board, t = F.turn(g), over = g.phase === 'over', need = F.winsNeeded(m);
  const side = c => { const list = c === E.BLACK ? g.lineup.black : g.lineup.white;
    return `<div class="side ${cls(c)} ${!over && t.color === c ? 'on' : ''}"><span class="dot ${cls(c)}"></span><b>${nm(c)}</b>${winsDots(c)}<span class="gs">${gnames(list)}</span><span class="n qcol">정답 ${g.colorCorrect[c]}</span></div>`; };
  const roundTxt = m.bestOf > 1 ? `${m.games.length + (g.recorded ? 0 : 1)}판째<br>${m.bestOf}판 ${need}승` : `${E.MODES[b.mode].name}<br>${b.cols}×${b.rows}`;
  $('score').innerHTML = side(E.BLACK) + `<div class="round">${roundTxt}</div>` + side(E.WHITE);
  $('undo').disabled = !g.history.length || g.recorded;
  $('swap').disabled = g.phase !== 'question'; $('pass').disabled = over; $('end').disabled = over;
  $('bigBtn').setAttribute('aria-pressed', cfg.big);
  const p = $('panel'), item = F.question(g);
  const head = `<div class="turn"><span class="dot ${cls(t.color)}"></span><div>${nm(t.color)} · ${t.group}모둠 차례<small>${t.student ? t.student + (PLAY ? '번 학생이 놓아요' : '번 학생이 풀고 놓아요') : PLAY ? '모둠이 상의해서 놓아요' : '모둠이 함께 풀어요'}</small></div></div>`;
  if (g.phase === 'pick') {
    p.innerHTML = head + timerHtml() + `<p class="qtext" style="font-size:22px">먼저 ${nm(t.color)}돌을 놓을 칸을 찜해요.</p><p class="note">칸을 고르면 문제가 나와요. 맞히면 그 칸에 돌이 놓여요.</p>`;
  } else if (g.phase === 'question') {
    p.innerHTML = head + pendNote(g) + timerHtml() + (item.img ? `<img class="qimg" src="${esc(item.img)}" alt="">` : '') + `<p class="qtext">${esc(item.q)}</p>` + hintHtml(g, t.color) + (F.isChoice(item) ? choicesHtml(item)
      : reveal ? `<p class="ans">정답: <b>${esc(item.a)}</b></p><div class="row"><button class="main" data-j="1">⭕ 맞혔어요</button><button data-j="0">❌ 틀렸어요</button></div>`
               : `<div class="row"><button class="main" data-reveal>정답 보기</button></div>`);
  } else if (g.phase === 'place') {
    p.innerHTML = head + (PLAY ? '' : `<p class="msg ok">정답! 🎉</p>`) + timerHtml() + `<p class="qtext" style="font-size:22px">판에서 ${nm(t.color)}돌을 놓을 ${b.gravity ? '열' : '칸'}을 고르세요.</p>`;
  } else if (g.phase === 'wrong') {
    p.innerHTML = head + `<p class="msg no">아쉬워요!</p><p class="ans">정답: <b>${esc(item.a)}</b></p><p class="note">이번 차례는 돌을 놓지 못해요.</p><div class="row"><button class="main" data-next>다음 차례 ▶</button></div>`;
  } else {
    const r = g.winner ? `<div class="turn"><span class="dot ${cls(g.winner)}"></span><div>${nm(g.winner)} 승리!<small>${whyText(g)}</small></div></div>` : `<div class="turn"><div>무승부<small>${whyText(g)}</small></div></div>`;
    const a = F.awards(g), mk = (label, list) => list.length ? `<span class="badge">${label} ${esc(gnames(list))}</span>` : '';
    const rows = g.lineup.order.map(x => { const s = g.stats[x]; return `<tr><td>${F.colorOfGroup(g, x) === E.BLACK ? '●' : '○'} ${gname(x)}</td><td class="qcol">${s.correct}/${s.asked}</td><td>${s.stones}</td><td>${s.blocks}</td></tr>`; }).join('');
    const series = m.bestOf > 1 ? `<p class="note">지금까지 흑 ${m.wins[1]}승 · 백 ${m.wins[2]}승 (${need}승 먼저 하면 우승)</p>` : '';
    const nextInfo = m.done ? '' : `<span class="note">다음 판 먼저: ${nm(E.other(g.first))}${m.opts.reshuffle ? ' · 모둠 다시 섞음' : ''}</span>`;
    p.innerHTML = r + series + `<div class="badges">${PLAY ? '' : mk('🏆 정답왕', a.quizKing)}${mk('⭐ 결정적 한 수', a.decisive)}${mk('🛡 철벽 수비', a.wall)}</div>
      <table><thead><tr><th>모둠</th><th class="qcol">정답/문제</th><th>놓은 돌</th><th>막아냄</th></tr></thead><tbody>${rows}</tbody></table><div class="row">${roundBtn()}${nextInfo}</div>`;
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
  let html = `<div class="who"><span class="dot ${cls(c)}"></span>${esc(gname(c === E.BLACK ? 1 : 2))}${winsDots(c)}<span class="n qcol">정답 ${g.colorCorrect[c]}</span></div>`;
  if (g.phase === 'over') {
    html += g.winner === c ? `<p class="msg ok">이겼어요! 🎉</p>` : g.winner ? `<p class="msg no">아쉽게 졌어요</p>` : `<p class="msg">비겼어요</p>`;
    html += `<p class="waiting">${whyText(g)}${m.bestOf > 1 ? ` · ${m.wins[c]}승 ${m.wins[E.other(c)]}패` : ''}</p><div class="row">${roundBtn()}</div>`;
  } else if (CPU() && c === E.WHITE) {
    html += cpuZoneHtml(g, item);
  } else if (mine) {
    if (g.phase === 'pick') {
      html += timerHtml() + `<p class="waiting">먼저 돌을 놓을 ${g.board.gravity ? '열' : '칸'}을 ${cfg.tap === 2 ? '<b>두 번</b> 눌러' : '눌러'} 찜해요. 그다음 문제가 나와요</p>`;
    } else if (g.phase === 'question') {
      html += pendNote(g) + timerHtml() + (item.img ? `<img class="qimg" src="${esc(item.img)}" alt="">` : '') + `<p class="qtext">${esc(item.q)}</p>` + hintHtml(g, c) + (choice ? choicesHtml(item)
        : reveal && CPU() ? `<p class="ans">정답: <b>${esc(item.a)}</b></p><p class="waiting">내 답이 맞았나요? 스스로 판정해요</p><div class="row"><button class="main" data-j="1">⭕ 맞았어요</button><button data-j="0">❌ 틀렸어요</button></div>`
        : reveal ? `<p class="ans">정답: <b>${esc(item.a)}</b></p><p class="waiting">${esc(other)}이(가) 맞았는지 판정해요</p>`
                 : `<p class="waiting">답을 말한 뒤 눌러요</p><div class="row"><button class="main" data-reveal>정답 보기</button></div>`);
    } else if (g.phase === 'place') {
      html += (PLAY ? '' : `<p class="msg ok">정답! 🎉</p>`) + timerHtml() + `<p class="waiting">판에서 ${g.board.gravity ? '열' : '칸'}을 ${cfg.tap === 2 ? '<b>두 번</b> 눌러' : '눌러'} 돌을 놓아요</p>`;
    } else if (g.phase === 'wrong') {
      html += `<p class="msg no">아쉬워요!</p><p class="ans">정답: <b>${esc(item.a)}</b></p><div class="row"><button class="main" data-next>다음 ▶</button></div>`;
    }
  } else if (CPU()) {
    html += g.phase === 'question' ? `<p class="waiting">🤖 컴퓨터가 문제를 푸는 중… 같이 풀어 봐요!</p>`
      : g.phase === 'place' || g.phase === 'pick' ? `<p class="waiting">🤖 컴퓨터가 돌을 놓을 곳을 고르는 중… 어디를 막을지 생각해 봐요</p>`
      : `<p class="waiting">🤖 컴퓨터가 틀렸어요. 곧 내 차례예요!</p>`;
  } else {
    if (g.phase === 'question' && reveal && !choice) {
      html += `<p class="ans">정답: <b>${esc(item.a)}</b></p><p class="waiting">${esc(other)}의 답이 맞았나요?</p><div class="row"><button class="main" data-j="1">⭕ 맞았어요</button><button data-j="0">❌ 틀렸어요</button></div>`;
    } else if (g.phase === 'question') html += `<p class="waiting">${esc(other)}이(가) 문제를 푸는 중… 답을 말하지 말고 기다려요 🤫</p>`;
    else if (g.phase === 'place' || g.phase === 'pick') html += `<p class="waiting">${esc(other)}이(가) ${g.phase === 'pick' ? '칸을 찜하는' : '돌을 놓는'} 중… 어디를 막을지 생각해 봐요</p>`;
    else html += `<p class="waiting">${esc(other)}이(가) 틀렸어요. 곧 내 차례예요!</p><div class="row"><button data-next>다음 ▶</button></div>`;
  }
  return html;
}

/* 컴퓨터 쪽 영역: 문제와 보기를 그대로 보여 주고, 고른 답을 표시 */
function cpuZoneHtml(g, item) {
  if (g.phase === 'question') {
    const body = (g.pending ? pendNote(g).replace('맞히면 여기에 놓여요', '컴퓨터가 찜한 칸') : '') + (F.isChoice(item) ? choicesHtml(item, true) : cpu.says ? `<p class="ans">🤖 "${esc(cpu.says)}"</p>` : '');
    return `<p class="qtext">${esc(item.q)}</p>${body}<p class="waiting">${cpu.picked >= 0 || cpu.says ? '' : '🤖 생각하는 중…'}</p>`;
  }
  if (g.phase === 'place') return PLAY ? `<p class="waiting">🤖 돌을 놓을 곳을 고르는 중…</p>` : `<p class="msg ok">🤖 정답!</p><p class="waiting">돌을 놓을 곳을 고르는 중…</p>`;
  if (g.phase === 'pick') return `<p class="waiting">🤖 찜할 칸을 고르는 중…</p>`;
  return `<p class="msg no">🤖 틀렸어요!</p><p class="ans">정답: <b>${esc(item.a)}</b></p>`;
}
/* 컴퓨터 차례 진행: 문제 풀기 → (정답) 돌 놓기 / (오답) 정답 공개 뒤 넘기기. 한 번에 하나씩 예약 */
function cpuCancel() { clearTimeout(cpu.id); cpu.id = 0; cpu.says = ''; cpu.picked = -1; }
function cpuDrive() {
  if (!cpuTurn() || cpu.id) return;
  const g = G(), item = F.question(g), slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.5 : 1;
  const later = (ms, fn) => { cpu.id = setTimeout(() => { cpu.id = 0; if (m && G() === g && cpuTurn()) fn(); }, ms * slow); };
  if (g.phase === 'question') {
    later(1400 + Math.random() * 1200, () => {
      const ok = AI.answers(cfg.level);
      if (F.isChoice(item)) { const wrong = item.ch.map((_, i) => i).filter(i => i !== item.ci); cpu.picked = ok ? item.ci : wrong[Math.floor(Math.random() * wrong.length)]; }
      else cpu.says = ok ? item.a : '음… 모르겠어요';
      renderDuel();
      later(900, () => { cpu.says = ''; cpu.picked = -1; answerNow(g, ok); afterChange(); });
    });
  } else if (g.phase === 'place') {
    later(700 + Math.random() * 500, () => { const p = AI.chooseMove(g.board, E.WHITE, cfg.level); if (p) placeAt(g, p.r, p.c); });
  } else if (g.phase === 'pick') {
    later(700 + Math.random() * 500, () => { const p = AI.chooseMove(g.board, E.WHITE, cfg.level); if (p && F.pick(g, p.r, p.c)) render(); });
  } else if (g.phase === 'wrong') later(1800, () => { if (F.next(g)) afterChange(); });
}

/* 정답·오답 처리 (칸 먼저 고르기면 정답일 때 찜한 칸에 바로 돌이 놓임) */
function answerNow(g, ok) {
  const before = g.board.moves.length;
  ok ? SFX.correct() : SFX.wrong();
  F.answer(g, ok);
  if (g.board.moves.length > before) setTimeout(() => SFX.stone(), 350);
}
function afterChange() {
  const g = G();
  if (g.phase === 'over' && !g.recorded) {
    F.finishGame(m);
    if (g.outcome === 'line') { confetti(); SFX.win(); cutin(g); } else SFX.draw();
  }
  render();
}

/* ---------- 타이머 ---------- */
const T = { key: '', kind: '', total: 0, used: 0, start: 0, paused: false, fired: false, id: 0 };
function syncTimer() {
  const g = G(), key = [m.games.length, g.recorded, g.turns.count, g.phase, g.q, reveal, g.history.length].join('|');
  if (key !== T.key) {
    T.key = key; T.fired = false; T.paused = false; T.used = 0; T.start = performance.now();
    T.kind = cpuTurn() ? '' : g.phase === 'question' && !reveal && !answering && cfg.qTime ? 'q' : (g.phase === 'place' || g.phase === 'pick') && cfg.pTime ? 'p' : '';
    T.lastSec = -1;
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
  if (left <= 5 && left > 0 && !T.paused && Math.ceil(left) !== T.lastSec) { T.lastSec = Math.ceil(left); SFX.tick(); }
  if (box) { box.classList.toggle('low', left <= 5 && left > 0); box.classList.toggle('paused', T.paused); }
  if (pb) pb.textContent = T.paused ? '▶' : '⏸';
  $('dPause').textContent = T.paused ? '▶' : '⏸';
  if (left <= 0 && !T.fired) {
    T.fired = true; clearInterval(T.id);
    const g = G();
    if (T.kind === 'q' && g.phase === 'question') {
      const item = F.question(g);
      if (F.isChoice(item)) { markChoices(-1, item.ci); answering = true; SFX.wrong(); setTimeout(() => { answering = false; F.answer(g, false); afterChange(); }, 900); toast('시간이 끝났어요!'); }
      else { reveal = true; render(); toast('시간이 끝났어요! 정답을 확인해요'); }
    } else if (T.kind === 'p') { const tu = $('timeup'); if (tu) { tu.hidden = false; tu.textContent = '⏰ 상의 시간이 끝났어요! 얼른 놓아요'; } }
  }
}

/* ---------- 입력 ---------- */
function markChoices(picked, ci) {
  document.querySelectorAll('.choices button[data-ch]').forEach(x => { const k = +x.dataset.ch; x.disabled = true; if (k === ci) x.classList.add('ok'); else if (k === picked) x.classList.add('no'); });
}
function onPanelClick(e) {
  const btn = e.target.closest('button'); if (!btn || !m) return;
  const g = G();
  if (btn.hasAttribute('data-hint')) { useHint(g); return; }
  if (cpuTurn() && !btn.dataset.act) return;
  if (btn.dataset.ch !== undefined && g.phase === 'question' && !answering) {
    const i = +btn.dataset.ch, ok = F.check(g, i);
    ok ? SFX.correct() : SFX.wrong();
    answering = true; clearInterval(T.id); T.kind = '';
    markChoices(i, F.question(g).ci);
    setTimeout(() => { answering = false; const before = g.board.moves.length; F.answer(g, ok); if (g.board.moves.length > before) SFX.stone(); afterChange(); }, 700);
  } else if (btn.hasAttribute('data-reveal')) { reveal = true; render(); }
  else if (btn.dataset.j !== undefined) { answerNow(g, btn.dataset.j === '1'); reveal = false; afterChange(); }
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
  if (g.phase === 'pick') { if (F.pick(g, r, c)) { SFX.hint(); render(); } return; }
  placeAt(g, r, c);
}
function placeAt(g, r, c) {
  const mv = F.place(g, r, c);
  if (!mv) return;
  g.board.gravity ? SFX.drop() : SFX.stone();
  reveal = false; afterChange();
}
for (const id of ['board', 'dboard']) $(id).addEventListener('click', e => {
  const el = e.target.closest('.cell'); if (!el || !m || !['place', 'pick'].includes(G().phase) || cpuTurn()) return;
  tryPlace(+el.dataset.i);
});
$('board').addEventListener('pointermove', e => {
  if (!m || !G().board.gravity) return;
  const el = e.target.closest('.cell'), c = el ? +el.dataset.i % G().board.cols : -1;
  if (c === hoverCol) return;
  hoverCol = c;
  const placing = G().phase === 'place' || G().phase === 'pick';
  document.querySelectorAll('#board .cell').forEach(x => x.classList.toggle('col-hi', placing && +x.dataset.i % G().board.cols === c));
});
const undo = () => {
  if (answering || !m) return; reveal = false; ghost = -1;
  if (!F.undo(G())) return;
  if (CPU()) { cpuCancel(); while (cpuTurn() && F.undo(G())); }   // 컴퓨터 차례는 건너뛰고 내 차례까지 되돌림
  render();
};
$('undo').onclick = undo; $('dUndo').onclick = undo;
$('swap').onclick = () => { if (answering) return; reveal = false; if (F.swapQuestion(G())) render(); };
$('pass').onclick = () => { if (answering) return; reveal = false; if (F.pass(G())) afterChange(); };
$('end').onclick = () => { if (answering) return; if (F.endNow(G())) afterChange(); };
$('threat2').onchange = render;
$('bigBtn').onclick = () => { cfg.big = !cfg.big; save(); document.body.classList.toggle('big', cfg.big); render(); };
$('dPause').onclick = togglePause;
const quit = () => { if (confirmQuit()) { clearInterval(T.id); cpuCancel(); drawSetup(); show('setup'); } };
$('quit').onclick = quit; $('dQuit').onclick = quit;
confirmQuit.armedFor = key => {   /* 두 번 누르기 확인 (key별) */
  if (confirmQuit.k === key) { confirmQuit.k = ''; return true; }
  confirmQuit.k = key; clearTimeout(confirmQuit.kt); confirmQuit.kt = setTimeout(() => confirmQuit.k = '', 2500); return false;
};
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
  if (cpuTurn() && !(e.key === 'z' || e.key === 'Z')) return;
  if (e.key === 'h' || e.key === 'H') { if (cfg.hint) useHint(g); return; }
  if (/^[1-4]$/.test(e.key) && g.phase === 'question') document.querySelector(`[data-ch="${+e.key - 1}"]`)?.click();
  else if ((e.key === 'Enter' || e.key === ' ') && g.phase === 'wrong') { e.preventDefault(); if (F.next(g)) afterChange(); }
  else if ((e.key === 'Enter' || e.key === ' ') && g.phase === 'question' && !F.isChoice(F.question(g)) && !reveal) { e.preventDefault(); reveal = true; render(); }
  else if (e.key === 'Enter' && g.phase === 'over') { e.preventDefault(); document.querySelector('[data-act]')?.click(); }
  else if (e.key === 'z' || e.key === 'Z') undo();
  else if (e.key === 'p' || e.key === 'P') togglePause();
});

/* ---------- 최종 결과 ---------- */
function showFinal() {
  clearInterval(T.id); cpuCancel();
  const c = m.champion, last = G();
  const why = { wins: m.bestOf > 1 ? `${DUEL() ? gname(1) : '흑'} ${m.wins[1]}승 · ${DUEL() ? gname(2) : '백'} ${m.wins[2]}승` : '', correct: `판 승수가 같아 맞힌 문제 수로 결정 (흑 ${m.correct[1]} · 백 ${m.correct[2]})`, draw: '판 승수도, 맞힌 문제 수도 같아요' }[m.decidedBy];
  const a = F.matchAwards(m), mk = (label, list) => list.length ? `<span class="badge">${label} ${esc(gnames(list))}</span>` : '';
  const games = m.games.map((x, i) => `<span>${i + 1}판 ${x.winner ? (x.winner === 1 ? '● 흑' : '○ 백') + ' 승' : '무승부'}${x.outcome === 'line' ? '' : ' (정답 수)'}</span>`).join('');
  const groups = Object.keys(m.groupTotals).map(Number).sort((x, y) => x - y);
  const rows = groups.map(x => { const s = m.groupTotals[x]; return `<tr><td>${m.opts.reshuffle ? '' : (F.colorOfGroup(last, x) === E.BLACK ? '● ' : '○ ')}${esc(gname(x))}</td><td class="qcol">${s.correct}/${s.asked}</td><td>${s.stones}</td><td>${s.blocks}</td><td>${s.decisive}</td></tr>`; }).join('');
  const champName = c ? (DUEL() ? gname(c === E.BLACK ? 1 : 2) : nm(c)) : '';
  $('final').innerHTML = `<h1>${c ? `<span class="dot ${cls(c)}"></span>${esc(champName)} 우승!` : '무승부!'}</h1><p class="sub">${esc(why)}</p>
    ${c && !DUEL() ? `<p class="sub">${gnames(c === E.BLACK ? last.lineup.black : last.lineup.white)} 모두 축하해요!</p>` : ''}
    <div class="games">${games}</div>
    <div class="card"><h2>${DUEL() ? '두 사람 기록' : '모둠별 기록'}</h2><div class="badges">${PLAY ? '' : mk('🏆 정답왕', a.quizKing)}${mk('⭐ 결정적 한 수', a.decisive)}${mk('🛡 철벽 수비', a.wall)}</div>
    <table><thead><tr><th>${DUEL() ? '이름' : '모둠'}</th><th class="qcol">정답/문제</th><th>놓은 돌</th><th>막아냄</th><th>결정적 한 수</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row" style="justify-content:center"><button class="main" id="againSame">${DUEL() ? '한 번 더 대결' : '같은 편성으로 다시'}</button>${DUEL() ? '' : '<button id="againNew">모둠 다시 편성</button>'}<button id="toSetup">설정으로</button></div>`;
  show('final');
  document.body.dataset.turn = c === E.BLACK ? 'b' : 'w';
  if (c) { confetti(); SFX.win(); }
  $('againSame').onclick = () => startMatch(last.lineup, E.other(last.first));
  if ($('againNew')) $('againNew').onclick = () => { show('lineup'); shuffleLineup(); };
  $('toSetup').onclick = () => { drawSetup(); show('setup'); };
}
/* ⭐ 결정적 한 수 컷인: 줄을 완성한 모둠(학생)·사람을 크게 */
function cutin(g) {
  const last = E.lastMove(g.board), el = $('cutin'); if (!last) return;
  const who = DUEL() ? gname(last.color === E.BLACK ? 1 : 2) : `${last.group}모둠${last.student ? ` · ${last.student}번 학생` : ''}`;
  el.innerHTML = `<div><span class="stone ${cls(last.color)}"></span><b>⭐ 결정적 한 수!</b><small>${esc(who)}</small></div>`;
  el.hidden = false; setTimeout(() => SFX.swoosh(), 60);
  clearTimeout(cutin.t); cutin.t = setTimeout(() => el.hidden = true, 1900);
}
$('cutin').onclick = () => $('cutin').hidden = true;
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('confetti'), colors = ['#F2B33D', '#E2483D', '#2F8A4F', '#2f7fd1', '#fff', '#1d1a18'];
  box.innerHTML = Array.from({ length: 70 }, () => `<i style="left:${Math.random() * 100}%;background:${colors[Math.floor(Math.random() * colors.length)]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .6}s"></i>`).join('');
  setTimeout(() => box.innerHTML = '', 4800);
}

applyTheme(); soundIcons();
drawSetup();
show('setup');
checkHash();
}
