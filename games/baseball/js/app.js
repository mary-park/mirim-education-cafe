/* 홈런! 야구 퀴즈 (A10) · app.js — 설정 화면, 게임 상태 머신, 작전판 UI, 키보드 */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS = ['#ff4d5e','#2a7bff','#f2a900','#8a5cf6','#10b39a','#ff6fb5'];
const DEF_NAMES = ['원두 팀','머핀 팀','라테 팀','쿠키 팀','와플 팀','마카롱 팀'];
const SAMPLE = {title:'예시 세트 · 교과 혼합 24문항', items:[
 ['대한민국의 수도는?','서울','부산','인천','대전'],['물이 끓는 온도는?','100도','0도','50도','200도'],
 ['1년은 몇 개월일까요?','12개월','10개월','11개월','13개월'],['무지개는 몇 가지 색일까요?','7가지','5가지','6가지','8가지'],
 ['곤충의 다리는 몇 개일까요?','6개','4개','8개','10개'],['7 × 8 = ?','56','54','48','64'],
 ['훈민정음을 만든 왕은?','세종대왕','태조','정조','광개토대왕'],['태양계에서 가장 큰 행성은?','목성','토성','지구','화성'],
 ['식물이 햇빛을 받아 양분을 만드는 과정은?','광합성','증발','호흡','소화'],['우리나라의 나라꽃은?','무궁화','진달래','개나리','장미'],
 ['삼각형 세 각의 크기의 합은?','180도','90도','270도','360도'],['지구에서 가장 넓은 바다는?','태평양','대서양','인도양','북극해'],
 ['독도가 속한 도는?','경상북도','강원도','전라남도','제주도'],['물이 얼면 무엇이 될까요?','얼음','수증기','구름','이슬'],
 ['1시간은 몇 분일까요?','60분','30분','90분','100분'],['‘사과’를 영어로 하면?','apple','banana','grape','orange'],
 ['온몸으로 피를 보내는 기관은?','심장','폐','위','간'],['100 ÷ 4 = ?','25','20','24','40'],
 ['직각은 몇 도일까요?','90도','45도','60도','180도'],['거북선으로 유명한 조선의 장군은?','이순신','강감찬','을지문덕','권율'],
 ['가장 작은 두 자리 수는?','10','1','11','99'],['자석의 같은 극끼리 가까이 하면?','밀어낸다','끌어당긴다','붙는다','변화가 없다'],
 ['정사각형의 변은 몇 개일까요?','4개','3개','5개','6개'],['일주일은 며칠일까요?','7일','5일','6일','10일']
].map(r => ({q:r[0], a:r[1], w:r.slice(2), hint:''}))};
const PKEYS = Object.keys(PITCHES);
/* 쉬는 시간 놀이 모드(play.html, <body data-mode="play">): 문제 없이 매번 바로 투수·타자 작전을 골라요 (3층 생활·게임 선반) */
const PLAY = document.body.dataset.mode === 'play';
const PLAY_SET = {title:'', items:[{q:'', a:'', w:[], hint:''}]};
const CFG_KEY = PLAY ? 'educafe.baseballplay.cfg' : 'educafe.baseball.cfg';

/* ---------- 설정 ---------- */
let cfg = {teams:4, rounds:2, chances:3, time:30, pitchSel:true, bars:true, speed:1, sound:true, pass:true, gfx:'high', volume:.7, source:'sample', savedId:'', names:DEF_NAMES.slice()};
try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); } catch(e){}
const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch(e){} };
const SEGS = {
  segTeams:['teams',[2,3,4,5,6].map(v=>[v,v+'팀'])],
  segRounds:['rounds',[[2,'1이닝 · 2라운드 · 약 20분'],[4,'2이닝 · 4라운드 · 약 40분']]],
  segChances:['chances',[2,3,5].map(v=>[v,v+'번'])],
  segTime:['time',[[0,'끄기'],[20,'20초'],[30,'30초'],[60,'60초']]],
  segPitch:['pitchSel',[[true,'켜기'],[false,'끄기(저학년)']]],
  segBars:['bars',[[true,'켜기'],[false,'끄기']]],
  segSpeed:['speed',[[1,'보통'],[0.5,'빠르게']]],
  segGfx:['gfx',[['high','보통'],['light','가볍게'],['off','3D 끄기']]],
  segSound:['sound',[[true,'켜기'],[false,'끄기']]],
  segPass:['pass',[[true,'다른 팀에게 기회'],[false,'바로 다음 팀으로']]],
  segSource:['source',[['sample','예시 세트'],['saved','내 세트·골든벨 세트'],['paste','표 붙여넣기'],['link','공유 링크']]]
};
if (PLAY) SEGS.segRounds[1] = [[2,'1이닝 · 2라운드 · 약 10분'],[4,'2이닝 · 4라운드 · 약 20분']];   // 문제가 없어서 더 빨리 끝나요
let linkSet = null, linkErr = '';
function parsePaste(txt){
  /* 공통 문제 표 형식 (shared/qset/qset.js): 문제 | 정답 | 보기1~4 | 그림 주소 | 힌트 · 머리글이 있으면 '오답1~3' 열도 읽음 */
  if (window.EduQSet) return EduQSet.parse(txt).items.map(it => QSET.item(it.ch.length ? {q:it.q, ch:it.ch, ci:it.ci, a:it.a, hint:it.hint} : {q:it.q, a:it.a, hint:it.hint})).filter(Boolean);
  const rows = txt.split(/\r?\n/).map(l => l.split('\t').map(s => s.trim())).filter(r => r[0] && r[1]);
  if (rows.length && /^문제/.test(rows[0][0])) rows.shift();
  return rows.map(r => QSET.item({q:r[0], a:r[1]})).filter(Boolean);
}
function currentSet(){
  if (PLAY) return PLAY_SET;
  if (cfg.source === 'saved'){ const s = cfg.savedId && QSET.load(cfg.savedId); return s && s.items.length ? s : null; }
  if (cfg.source === 'paste'){ const items = parsePaste($('paste').value); return items.length ? {title:'붙여넣은 세트', items} : null; }
  if (cfg.source === 'link') return linkSet;
  return SAMPLE;
}
function renderSetInfo(){
  const s = currentSet(), info = $('setInfo');
  if (s) info.innerHTML = `<b>${esc(s.title)}</b> · ${s.items.length}문항` + (s.items.length < 8 ? ' <span class="err">· 8문항 이상을 권장해요</span>' : '');
  else info.innerHTML = `<span class="err">${esc(cfg.source==='link' && linkErr ? linkErr : cfg.source==='saved' ? '세트를 골라 주세요' : cfg.source==='link' ? '공유 링크를 붙여넣고 불러오기를 누르세요' : '문제를 붙여넣어 주세요')}</span>`;
  $('mkShare').disabled = !s || !window.LZString;
  $('copyTsv').disabled = !s || !window.EduQSet;
  $('startBtn').disabled = !s;
}
function renderSetup(){
  for (const id in SEGS){
    const [key, opts] = SEGS[id];
    $(id).innerHTML = opts.map(([v,l]) => `<button type="button" data-v='${JSON.stringify(v)}' aria-pressed="${cfg[key]===v}">${l}</button>`).join('');
  }
  $('teamNames').innerHTML = Array.from({length:cfg.teams}, (_,i) =>
    `<label class="tn"><img src="img/team${i+1}.webp" alt=""><input aria-label="${i+1}번 팀 이름" data-i="${i}" maxlength="10" value="${esc(cfg.names[i]||DEF_NAMES[i])}" style="border-left:8px solid ${COLORS[i]}"></label>`).join('');
  ['Saved','Paste','Link'].forEach(k => $('src'+k).classList.toggle('hide', cfg.source !== k.toLowerCase()));
  const list = QSET.list();
  $('srcSaved').innerHTML = list.length
    ? `<select id="savedSel" aria-label="저장 세트"><option value="">세트를 고르세요</option>${[...new Set(list.map(s=>s.group))].map(g=>`<optgroup label="${esc(g)}">${list.filter(s=>s.group===g).map(s=>`<option value="${esc(s.id)}" ${s.id===cfg.savedId?'selected':''}>${esc(s.title)}${s.count!=null?` (${esc(s.count)}문항)`:''}</option>`).join('')}</optgroup>`).join('')}</select>`
    : '<p class="small" style="margin:0">이 브라우저에 저장한 세트가 없어요. 문제 세트 편집기에서 세트를 만들면 여기에 나타나요.</p>';
  renderSetInfo(); soundLabel();
  $('vol1').value = $('vol2').value = Math.round(cfg.volume*100);
}
document.querySelectorAll('#setup .seg').forEach(el => el.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const key = SEGS[el.id][0], v = JSON.parse(b.dataset.v), before = cfg[key];
  cfg[key] = v; saveCfg(); renderSetup(); $('shareBox').classList.add('hide');
  if (key === 'gfx' && v !== before){ $('gfxNote').textContent = '화면 품질을 바꾸는 중이에요…'; setTimeout(() => location.reload(), 150); }   // 3D 화면은 처음 불러올 때 만들어져서 다시 불러와요
}));
$('teamNames').addEventListener('input', e => { cfg.names[+e.target.dataset.i] = e.target.value.trim(); saveCfg(); });
$('srcSaved').addEventListener('change', e => { cfg.savedId = e.target.value; saveCfg(); renderSetInfo(); });
$('paste').addEventListener('input', renderSetInfo);
function loadLink(v){ try { linkSet = QSET.decode(v); linkErr = ''; } catch(e){ linkSet = null; linkErr = e.message==='lz' ? '압축 해제 도구를 불러오지 못했어요 (인터넷 연결 확인)' : '링크가 잘렸거나 손상됐어요. 보낸 분께 다시 받아 주세요.'; } renderSetInfo(); }
$('linkLoad').onclick = () => loadLink($('linkIn').value);
$('mkShare').onclick = () => {
  const s = currentSet(); if (!s) return;
  const url = QSET.encode(s); $('shareOut').value = url; $('shareBox').classList.remove('hide');
  const n = url.length - QSET.SHARE_BASE.length;
  $('shareNote').textContent = `링크 길이 ${n.toLocaleString()}자 · ` + (n > 8000 ? '너무 길어요. 문항을 나누거나 JSON 파일로 공유하세요.' : n > 2000 ? '메신저에서 잘리지 않는지 확인해 주세요.' : '링크를 받은 사람은 누구나 문제 내용을 볼 수 있어요.');
};
$('copyTsv').onclick = async () => {
  const s = currentSet(); if (!s || !window.EduQSet) return;
  const ok = await EduQSet.copyItems(s.items), b = $('copyTsv');
  b.textContent = ok ? `✓ ${s.items.length}문항 복사됨` : '복사 실패';
  setTimeout(() => b.textContent = '📋 엑셀용 복사', 2000);
};
$('shareCopy').onclick = async () => { try { await navigator.clipboard.writeText($('shareOut').value); $('shareCopy').textContent = '복사됨'; } catch(e){ $('shareOut').select(); $('shareCopy').textContent = 'Ctrl+C로 복사'; } setTimeout(()=>$('shareCopy').textContent='복사', 1800); };
const setVol = v => { cfg.volume = v/100; saveCfg(); SFX.init(); SFX.setVol(cfg.volume); $('vol1').value = $('vol2').value = v; };
$('vol1').oninput = e => setVol(+e.target.value); $('vol2').oninput = e => setVol(+e.target.value);
function soundLabel(){ $('tSound').textContent = cfg.sound ? '소리 끄기' : '소리 켜기'; }

/* ---------- 게임 상태 ---------- */
let G = null, timerId = null, playing = false;
const shuffle = a => { a = a.slice(); for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
function newGame(){
  const set = currentSet(); if (!set) return;
  const teams = Array.from({length:cfg.teams}, (_,i) => ({name:cfg.names[i]||DEF_NAMES[i], color:COLORS[i], emb:`img/team${i+1}.webp`, score:0}));
  const modes = cfg.rounds === 4 ? ['pitch','bat','pitch','bat'] : ['pitch','bat'];
  G = {items:set.items, title:set.title||'', deck:[], teams, modes, round:0, turn:0, order:[], derby:false, state:'roundIntro', cur:null};
  hist = [];
  buildOrder(); show('game'); go('roundIntro');
}
function buildOrder(ids){
  const list = ids || G.teams.map((_,i)=>i), n = G.derby ? 1 : cfg.chances; G.order = [];
  for (let c=0;c<n;c++) G.order.push(...list);
  G.turn = 0;
}
function nextQ(){ if (!G.deck.length) G.deck = shuffle(G.items); return G.deck.pop(); }
const mode = () => G.derby ? 'bat' : G.modes[G.round];
const actor = () => G.cur && G.cur.actor != null && G.state !== 'roundIntro' ? G.cur.actor : G.order[G.turn];  // 지금 도전 중인 팀 (기회를 받은 팀 포함)
const team = () => G.teams[actor()];
function castFor(i){
  const me = G.teams[i], op = G.teams[(i+1) % G.teams.length];  // 상대 = 다음 팀
  mode()==='pitch' ? S3.setCast(op.color, me.color, op.emb, me.emb) : S3.setCast(me.color, op.color, me.emb, op.emb);
}

function go(st){
  G.state = st; clearInterval(timerId);
  if (st === 'roundIntro' || st === 'question'){
    S3.reset(); hideCut();
    castFor(G.order[G.turn]);
    S3.showZone && S3.showZone(false);
  }
  if (st === 'miss') setTimeout(()=>SFX.groan(), 100);
  if (st === 'question'){
    const it = nextQ(); G.cur = {item:it, opts: it.w && it.w.length ? shuffle([it.a, ...it.w]) : null, zone:null, pitch:cfg.pitchSel ? null : 'none', answered:false, actor:G.order[G.turn], tried:[G.order[G.turn]], elim:[]};
    if (mode()==='bat') G.cur.forecast = PKEYS[Math.floor(Math.random()*4)];
    if (cfg.time && !PLAY) startTimer();
  }
  if (st === 'roundIntro' || st === 'question') checkpoint();
  saveGame();
  if (PLAY && st === 'question') return go('choose');   // 놀이 모드: 문제 없이 바로 작전 고르기
  if (st === 'choose'){ if (G.cur.actor !== G.order[G.turn]) castFor(G.cur.actor); S3.toAim && S3.toAim(); setTimeout(() => { S3.showZone ? S3.showZone(G.state === 'choose' || G.state === 'anim') : $('zone').classList.remove('hide'); fitChoose(); }, 650); }
  render();
}
function startTimer(){
  G.cur.left = cfg.time;
  timerId = setInterval(() => {
    G.cur.left--; const t = $('tbar'); if (t) t.style.width = (G.cur.left/cfg.time*100)+'%';
    if (G.cur.left <= 0){ clearInterval(timerId); if (G.cur.opts) answer(null); else { SFX.ding(false); const t = $('tbar'); if (t) t.parentNode.outerHTML = '<p class="small" style="color:#ffd23f;margin:0">⏰ 시간 끝! 맞혔는지 골라 주세요.</p>'; } }
  }, 1000);
}
function answer(choice){
  if (G.state !== 'question' || G.cur.answered) return;
  G.cur.answered = true; clearInterval(timerId);
  const ok = choice === G.cur.item.a; G.cur.choice = choice; SFX.ding(ok);
  if (!ok && choice != null) G.cur.elim.push(choice);
  G.cur.showRight = ok || !canPass();
  render();
  setTimeout(() => ok ? go('choose') : wrong(), 900*cfg.speed);
}
function judge(ok){ SFX.ding(ok); ok ? go('choose') : wrong(); }
/* 틀렸을 때: 아직 도전하지 않은 팀에게 기회 (골든벨 퀴즈와 같은 방식) */
function passLeft(){ return G.derby ? [] : G.teams.map((_,j)=>j).filter(j => !G.cur.tried.includes(j)); }
function canPass(){
  if (!cfg.pass || G.teams.length < 2 || !passLeft().length) return false;
  return !G.cur.opts || G.cur.opts.filter(o => !G.cur.elim.includes(o)).length >= 2;
}
function wrong(){ canPass() ? go('steal') : go('miss'); }
function giveChance(j){
  if (G.state !== 'steal') return;
  G.cur.actor = j; G.cur.tried.push(j); G.cur.answered = false; G.cur.choice = null; G.cur.showRight = false;
  G.state = 'question'; SFX.crowd(.25, 1); if (cfg.time) startTimer(); saveGame(); render();
}
function randomChance(){
  if (G.state !== 'steal' || G.cur.rolling) return;
  const left = passLeft(), pick = left[Math.floor(Math.random()*left.length)], btns = [...document.querySelectorAll('[data-give]')];
  G.cur.rolling = true; let k = 0, n = btns.length*4 + left.indexOf(pick);
  const step = () => {
    btns.forEach((b,i) => b.classList.toggle('roll', i === k % btns.length)); SFX.ding && SFX.tone && SFX.ok() && SFX.tone(SFX.ctx.currentTime, .05, 'square', 660, 0, .05);
    if (k++ < n) setTimeout(step, 50 + k*7); else setTimeout(() => { G.cur.rolling = false; giveChance(pick); }, 400);
  };
  step();
}
function advance(){
  if (G.state === 'roundIntro'){ SFX.crowd(.3, 1.4); S3.cheer(.6); return go('question'); }
  if (G.state === 'miss' || G.state === 'result'){
    G.turn++;
    if (G.turn < G.order.length) return go('question');
    if (!G.derby && G.round < G.modes.length-1){ G.round++; buildOrder(); return go('roundIntro'); }
    return checkEnd();
  }
}
function checkEnd(){
  const top = Math.max(...G.teams.map(t=>t.score));
  const tied = G.teams.map((t,i)=>t.score===top?i:-1).filter(i=>i>=0);
  if (tied.length > 1){ G.derby = true; buildOrder(tied); return go('roundIntro'); }
  showEnd();
}
async function play(){
  if (G.state !== 'choose' || !G.cur.zone || (mode()==='pitch' && !G.cur.pitch)) return;
  G.state = 'anim'; render();
  const c = G.cur, m = mode(), t = team();
  c.out = m === 'pitch' ? resolvePitch(c.zone, c.pitch==='none'?null:c.pitch) : resolveBat(c.zone, c.forecast);
  playing = true;
  if (S3.ok) await S3.play(m, c, FX); else await new Promise(r => setTimeout(r, 500));
  if (!playing) return;           // 건너뛰기로 이미 처리됨
  finishPlay();
}
function finishPlay(){
  if (!playing) return; playing = false;
  const c = G.cur, m = mode();
  team().score += c.out.pts;
  const big = m==='pitch' ? {ball:'볼', strike:'스트라이크!', out:'아웃!'}[c.out.res] : c.out.res==='hr' ? 'HOME RUN!' : c.out.label + '!';
  FX.cutin(big, `+${c.out.pts}점`, team().color, team().emb);
  if (m==='bat' && ['hr','xbh','single'].includes(c.out.res) || m==='pitch' && c.out.res==='out') S3.cheer(.8);
  go('result');
}
function skipAnim(){ if (!playing) return; S3.skip(); finishPlay(); }

/* ---------- 화면 효과 ---------- */
const RM = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX = {
  speed(sec){ const s = $('speed'); if (RM()) return; s.classList.add('on'); s.getAnimations().forEach(a=>a.cancel()); s.animate([{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.7},{opacity:0}], {duration:sec*1000*cfg.speed, fill:'forwards'}).onfinish = () => s.classList.remove('on'); },
  impact(){ if (RM()) return; $('flash').animate([{opacity:.95,background:'#fff'},{opacity:.85,background:'#1d1633',offset:.25},{opacity:.6,background:'#fff',offset:.5},{opacity:0}], {duration:260}); },
  puff(){ if (RM()) return; $('flash').animate([{opacity:.25},{opacity:0}], {duration:120}); },
  pitchName(n){ const el = $('pitchName'); el.textContent = n + '!'; el.animate([{opacity:0,transform:'rotate(-10deg) scale(.4)'},{opacity:1,transform:'rotate(-10deg) scale(1.1)',offset:.2},{opacity:1,transform:'rotate(-10deg) scale(1)',offset:.8},{opacity:0,transform:'rotate(-10deg) translateX(40px)'}], {duration:900*cfg.speed, fill:'forwards'}); },
  cutin(txt, sub, color, emb){
    $('cutEmb').src = emb || ''; $('cutEmb').style.display = emb ? '' : 'none';
    $('cutTxt').textContent = txt; $('cutSub').textContent = sub; const b = $('cutBand'); b.style.setProperty('--tc', color);
    b.getAnimations().forEach(a=>a.cancel());
    b.animate([{transform:'skewY(-5deg) translateX(-115%)'},{transform:'skewY(-5deg) translateX(4%)',offset:.14},{transform:'skewY(-5deg) translateX(0)',offset:.2},{transform:'skewY(-5deg) translateX(0)',opacity:1,offset:.86},{transform:'skewY(-5deg) translateX(30%)',opacity:0}], {duration:2300, easing:'cubic-bezier(.2,.9,.3,1)', fill:'forwards'});
  },
  fireworks(){
    if (RM()) return;
    const fx = $('fx'), cols = ['#ffd23f','#ff4d5e','#ffffff','#5ec4ff','#7ee08a','#ff8ad1'];
    [[25,22],[72,18],[50,34],[35,12],[64,30]].forEach(([cx,cy], k) => setTimeout(() => {
      SFX.pop();
      for (let i=0;i<48;i++){
        const p = document.createElement('i'), a = Math.random()*Math.PI*2, d = 90+Math.random()*190;
        p.style.cssText = `left:${cx}%;top:${cy}%;background:${cols[(i+k)%cols.length]};color:${cols[(i+k)%cols.length]}`; fx.appendChild(p);
        p.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d+60}px) scale(.3)`,opacity:0}], {duration:1300, easing:'cubic-bezier(.1,.7,.3,1)', fill:'forwards'}).onfinish = () => p.remove();
      }
    }, k*260));
  }
};
function hideCut(){ const b = $('cutBand'); b.getAnimations().forEach(a=>a.cancel()); }

/* ---------- 화면 ---------- */
function show(id){ ['setup','game','end'].forEach(s => $(s).classList.toggle('hide', s!==id)); }
function renderBoard(){
  $('rdLabel').textContent = G.derby ? '홈런 더비' : `${Math.floor(G.round/2)+1}이닝 ${mode()==='pitch'?'수비 · 투수':'공격 · 타자'}`;
  $('teams').innerHTML = G.teams.map((t,i) => `<div class="tm ${actor()===i && G.state!=='roundIntro'?'on':''}">
    <img class="emb" src="${t.emb}" alt=""><span class="nm">${esc(t.name)}</span><span class="sc">${t.score}</span>
    <button type="button" data-adj="${i}" data-d="-1" aria-label="${esc(t.name)} 1점 빼기">−</button><button type="button" data-adj="${i}" data-d="1" aria-label="${esc(t.name)} 1점 더하기">+</button></div>`).join('');
}
function renderZone(){
  const c = G.cur, m = mode(), canPick = G.state === 'choose';
  const good = m==='pitch' ? (c && c.pitch && c.pitch!=='none' ? PITCHES[c.pitch].good : []) : (c && c.forecast && canPick ? PITCHES[c.forecast].good : []);
  $('zone').innerHTML = Array.from({length:9}, (_,i) => {
    const z = i+1, cls = [good.includes(z)?'good':'', c && c.zone===z?'sel':''].join(' ');
    return `<button type="button" data-z="${z}" class="${cls}" ${canPick?'':'disabled'} aria-label="${z}번 칸">${canPick?z:''}</button>`;
  }).join('');
  const fc = $('forecast');
  fc.classList.toggle('hide', !(m==='bat' && c && c.forecast && ['choose','anim'].includes(G.state)));
  if (c && c.forecast) fc.textContent = `투수: “${PITCHES[c.forecast].name}${c.forecast==='change'?'을':'를'} 던져 볼까~?”`;
}
function mini(good){ return `<span class="mini" aria-hidden="true">${Array.from({length:9},(_,i)=>`<i class="${good.includes(i+1)?'g':''}"></i>`).join('')}</span>`; }
function barsHTML(){
  const c = G.cur; if (!cfg.bars || !c.zone) return cfg.bars ? '<p class="small" style="color:#b9c2e6">칸을 고르면 결과 확률이 막대로 보여요.</p>' : '';
  let rows;
  if (mode()==='pitch'){ const p = pitchProbs(c.zone, c.pitch==='none'?null:c.pitch); rows = [['볼 (1점)',p.ball],['스트라이크 (2점)',p.strike],['아웃 (3점)',p.out]]; }
  else { const p = batProbs(c.zone, c.forecast); rows = [['홈런 (5점)',p.hr],['장타 (4점)',p.xbh],['1루타 (3점)',p.single],['파울·헛스윙 (2점)',p.foul],['아웃 (1점)',p.out]]; }
  return `<div class="bars">${rows.map(([l,v])=>`<div class="bar"><span>${l}</span><u><i style="width:${v}%"></i></u><em>${Math.round(v)}%</em></div>`).join('')}</div>`;
}
function render(){
  renderBoard(); renderZone();
  const t = team(), c = G.cur, m = mode(), P = $('panel');
  const who = `<div class="who"><img class="emb" src="${t.emb}" alt="">${esc(t.name)} 차례</div>`;
  if (G.state === 'roundIntro'){
    const inn = Math.floor(G.round/2)+1;
    const msg = G.derby ? ['홈런 더비!', PLAY ? '동점 팀만 타격 1회씩! 점수가 높은 팀이 우승해요.' : '동점 팀만 문제 1개씩. 맞히면 타격 1회, 점수가 높은 팀이 우승해요.']
      : m==='pitch' ? [`${inn}이닝 수비`,(PLAY?'투수가 되어 던질 칸':'문제를 맞히면 투수가 되어 던질 칸')+(cfg.pitchSel?'과 구종':'')+'을 골라요.<br>볼 1점 · 스트라이크 2점 · 아웃 3점']
      : [`${inn}이닝 공격`,(PLAY?'타자가 되어 공이 올 칸을 노려요.':'문제를 맞히면 타자가 되어 공이 올 칸을 노려요.')+'<br>아웃 1 · 파울·헛스윙 2 · 1루타 3 · 2·3루타 4 · 홈런 5점'];
    P.innerHTML = `<h2>${msg[0]}</h2><p style="margin:0">${msg[1]}</p><button class="btn-main" data-act="next" type="button">PLAY BALL!</button>`;
    return;
  }
  const qBlock = `<div class="q">${esc(c.item.q)}</div>`;
  if (G.state === 'question'){
    const tm = cfg.time ? `<div class="timer"><i id="tbar" style="width:${c.left/cfg.time*100}%"></i></div>` : '';
    const body = c.opts
      ? `<div class="opts">${c.opts.map((o,i)=>{ const out = c.elim.includes(o) && o !== c.choice; const cls = out ? 'out' : c.answered ? (o===c.item.a && c.showRight?'right':o===c.choice?'wrong':'') : ''; return `<button type="button" data-opt="${i}" class="${cls}" ${out?'disabled':''}><b>${i+1}</b>${esc(o)}</button>`; }).join('')}</div><button type="button" data-act="none" ${c.answered?'disabled':''}>⏭ 아무도 못 맞혔어요</button>`
      : `<div class="row"><button class="btn-main" data-act="ok" type="button">⭕ 맞혔어요</button><button type="button" data-act="ng">❌ 틀렸어요</button></div>`;
    const hint = c.item.hint ? `<details><summary>힌트</summary>${esc(c.item.hint)}</details>` : '';
    const chance = c.tried.length > 1 ? '<span class="chance">기회 도전!</span>' : '';
    P.innerHTML = who.replace('</div>', chance + '</div>') + tm + qBlock + body + hint; return;
  }
  if (G.state === 'steal'){
    const left = passLeft(), done = c.tried.map(j => esc(G.teams[j].name)).join(', ');
    P.innerHTML = who + `<h2>아쉬워요!</h2><p style="margin:0">어떤 팀에게 기회를 줄까요?</p><div class="give">${left.map(j => `<button type="button" data-give="${j}" style="--tc:${G.teams[j].color}"><img class="emb" src="${G.teams[j].emb}" alt="">${esc(G.teams[j].name)}</button>`).join('')}</div><div class="row"><button class="btn-main" data-act="rand" type="button">🎲 랜덤으로 뽑기</button><button type="button" data-act="skip">기회 없이 정답 공개</button></div><p class="small" style="color:#b9c2e6;margin:0">이미 도전한 팀: ${done}</p>`; return;
  }
  if (G.state === 'reveal'){
    P.innerHTML = who + qBlock + `<div class="ans">정답: <b>${esc(c.item.a)}</b></div><div class="row"><button class="btn-main" data-act="ok" type="button">맞혔어요</button><button type="button" data-act="ng">틀렸어요</button></div>`; return;
  }
  if (G.state === 'miss'){
    P.innerHTML = who + `<h2>기회 무산!</h2><div class="ans">정답: <b>${esc(c.item.a)}</b></div><p class="small" style="color:#b9c2e6;margin:0">0점 · 다음 팀으로 넘어가요.</p><button class="btn-main" data-act="next" type="button">다음 팀</button>`; return;
  }
  if (G.state === 'choose' || G.state === 'anim'){
    const pitchCards = m==='pitch' && cfg.pitchSel ? `<div class="jua" style="font-size:20px">구종</div><div class="pitches">${PKEYS.map((k,i)=>`<button type="button" class="pc" data-p="${k}" aria-pressed="${c.pitch===k}">${mini(PITCHES[k].good)}<span><strong>${'ASDF'[i]} · ${PITCHES[k].name}</strong><span>${PITCHES[k].desc}</span></span></button>`).join('')}</div>` : '';
    const guide = (PLAY ? '' : `<span class="ansline">⭕ 정답: <b>${esc(c.item.a)}</b></span>`) + (m==='pitch' ? '스트라이크 존에서 던질 칸을 고르세요.' : '투수의 말을 보고 공이 올 칸을 노리세요. 노란 칸이 그 구종이 잘 들어가는 줄이에요.');
    const ready = c.zone && (m==='bat' || c.pitch);
    P.innerHTML = who + `<p style="margin:0">${guide}</p>` + pitchCards + barsHTML() +
      `<button class="btn-main" data-act="play" type="button" ${ready && G.state==='choose'?'':'disabled'}>${m==='pitch'?'던지기!':'치기!'}</button>` +
      (G.state==='anim' ? '<p class="small" style="color:#b9c2e6;margin:0">화면이나 Space를 누르면 연출을 건너뛰어요.</p>' : ''); return;
  }
  if (G.state === 'result'){
    const extra = m==='bat' ? `<p class="small" style="color:#b9c2e6;margin:0">실제 공: ${c.out.actual}번 칸 · 노린 칸: ${c.zone}번</p>` : '';
    P.innerHTML = who + `<h2>${esc(c.out.label)} +${c.out.pts}점</h2>` + extra + `<button class="btn-main" data-act="next" type="button">다음</button>`;
  }
}
function showEnd(){
  clearInterval(timerId); clearSave();
  const ranked = G.teams.slice().sort((a,b)=>b.score-a.score);
  const pod = [ranked[1],ranked[0],ranked[2]].filter(Boolean), h = {0:220,1:160,2:120};
  $('podium').innerHTML = pod.map(t => { const r = ranked.indexOf(t); return `<div class="pod" style="background:${t.color};height:${h[r]}px"><img src="${t.emb}" alt=""><span>${r+1}위</span><span>${esc(t.name)}</span><b>${t.score}점</b></div>`; }).join('');
  $('rank').innerHTML = ranked.map((t,i)=>`<li><span>${i+1}위 ${esc(t.name)}</span><span>${t.score}점</span></li>`).join('');
  show('end'); SFX.crowd(.5, 3);
}
function simTable(){
  const s = simulate(10000), head = '<tr><th>구종</th>'+Array.from({length:9},(_,i)=>`<th>${i+1}</th>`).join('')+'<th>차이</th></tr>';
  const tbl = (obj, title) => `<h3 style="margin:14px 0 6px">${title}</h3><table>${head}${PKEYS.map(k=>`<tr><td>${PITCHES[k].name}</td>${obj[k].map(v=>`<td>${v.toFixed(2)}</td>`).join('')}<td>${(Math.max(...obj[k])-Math.min(...obj[k])).toFixed(2)}</td></tr>`).join('')}</table>`;
  $('simBody').innerHTML = tbl(s.pitch,'투수: 그 구종으로 각 칸에 던졌을 때') + tbl(s.bat,'타자: 그 구종 예고에서 각 칸을 노렸을 때') + '<p class="small">목표: 같은 구종 안에서 칸별 차이 0.4점 안팎</p>';
  $('simDlg').showModal();
}

/* ---------- 이벤트 ---------- */
const start = () => { if (loadSave() && !confirm('하던 경기가 있어요. 지우고 새 경기를 시작할까요?')) return; SFX.init(); newGame(); };
$('startBtn').onclick = start; $('again').onclick = start;
document.addEventListener('pointerdown', () => SFX.init());
$('tSound').onclick = () => { cfg.sound = !cfg.sound; saveCfg(); soundLabel(); SFX.init(); };
$('toSetup').onclick = () => { show('setup'); renderSetup(); updResume(); };
$('tHome').onclick = () => { clearInterval(timerId); S3.skip(); playing = false; show('setup'); renderSetup(); updResume(); };
$('tSkip').onclick = () => { if (!G || G.state==='anim') return; if (G.state==='roundIntro') return advance(); G.state='miss'; advance(); };
$('tSwap').onclick = () => { if (G && ['question','reveal'].includes(G.state)) go('question'); };
$('tSim').onclick = simTable; $('simClose').onclick = () => $('simDlg').close();
$('stage').addEventListener('click', e => { if (G && G.state === 'anim' && !e.target.closest('#zone,.board')) skipAnim(); });
$('teams').addEventListener('click', e => { const b = e.target.closest('[data-adj]'); if (!b) return; if (G.state === 'anim') return; checkpoint(); const t = G.teams[+b.dataset.adj]; t.score = Math.max(0, t.score + (+b.dataset.d)); checkpoint(); saveGame(); renderBoard(); });
$('zone').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (b && G.state==='choose'){ G.cur.zone = +b.dataset.z; render(); } });
$('panel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.opt != null) return answer(G.cur.opts[+b.dataset.opt]);
  if (b.dataset.give != null) return giveChance(+b.dataset.give);
  if (b.dataset.p && G.state==='choose'){ G.cur.pitch = b.dataset.p; return render(); }
  ({next:advance, reveal:()=>go('reveal'), ok:()=>{ if (G.state==='question'){ clearInterval(timerId); judge(true); } else judge(true); }, ng:()=>{ clearInterval(timerId); judge(false); }, none:()=>{ if (G.state==='question' && !G.cur.answered){ clearInterval(timerId); SFX.ding(false); go('miss'); } }, rand:randomChance, skip:()=>go('miss'), play})[b.dataset.act]?.();
});
const NUMPAD = {Numpad7:1,Numpad8:2,Numpad9:3,Numpad4:4,Numpad5:5,Numpad6:6,Numpad1:7,Numpad2:8,Numpad3:9};
document.addEventListener('keydown', e => {
  if (!G || $('game').classList.contains('hide') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('simDlg').open) return;
  if (e.code === 'Space' || e.key === 'Enter'){ e.preventDefault(); if (G.state==='anim') return skipAnim(); if (G.state==='choose') return play(); if (G.state==='reveal') return; return advance(); }
  if (G.state === 'question' && G.cur.opts && /^[1-4]$/.test(e.key)){ const o = G.cur.opts[+e.key-1]; if (o != null) answer(o); return; }
  if (G.state === 'choose'){
    const z = NUMPAD[e.code] || (/^Digit[1-9]$/.test(e.code) ? +e.key : 0);
    if (z){ G.cur.zone = z; return render(); }
    const pi = 'asdf'.indexOf(e.key.toLowerCase());
    if (pi >= 0 && mode()==='pitch' && cfg.pitchSel){ G.cur.pitch = PKEYS[pi]; render(); }
  }
});

/* ---------- 시작 ---------- */
window.simulate = simulate;
/* 휴대폰·태블릿: 점수판을 장면 밖으로 */
(() => { const bd = document.querySelector('.board'), mq = matchMedia('(max-width:900px)');
  const place = () => { if (mq.matches){ bd.classList.add('out'); $('panel').before(bd); } else { bd.classList.remove('out'); $('stage').append(bd); } };
  place(); mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place); })();
/* 휴대폰·세로 화면: 칸을 고를 때 스트라이크 존과 구종 고르기가 한 화면에 보이게 스크롤 */
function fitChoose(){
  if (!matchMedia('(max-width:900px),(max-aspect-ratio:5/4)').matches || G.state !== 'choose') return;
  const z = $('zone').getBoundingClientRect(); if (!z.height) return;
  window.scrollBy({top: z.top - 10, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
}
if (S3.mount) S3.mount($('stage'), $('zone'));
if (!S3.ok){ if (S3.gfx === 'off') $('nogl').textContent = '3D 끄기: 가벼운 간단한 화면으로 진행해요. (게임 준비 → 화면 품질에서 바꿀 수 있어요)'; $('nogl').classList.remove('hide'); S3.showZone = v => $('zone').classList.toggle('hide', !v); }
const fromPage = PLAY ? null : QSET.fromPage();
if (fromPage){
  if (fromPage.set && fromPage.id){ cfg.source = 'saved'; cfg.savedId = fromPage.id; }
  else if (fromPage.set){ cfg.source = 'link'; linkSet = fromPage.set; $('linkIn').value = location.href; }
  else { cfg.source = 'link'; linkErr = fromPage.error; }
}
renderSetup();

/* ---------- 전체 화면 · 느린 컴퓨터 알림 ---------- */
function fsLabel(){ const b = $('tFull'); if (b) b.textContent = document.fullscreenElement ? '⛶ 전체 화면 끄기' : '⛶ 전체 화면'; }
$('tFull').addEventListener('click', () => {
  try { if (document.fullscreenElement) document.exitFullscreen(); else (document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : Promise.reject()).catch(() => {}); } catch(e){}
});
document.addEventListener('fullscreenchange', fsLabel); fsLabel();
window.addEventListener('bb-slow', () => {
  if (cfg.gfx !== 'high' || sessionStorage.getItem('bbSlowShown')) return;
  try { sessionStorage.setItem('bbSlowShown', '1'); } catch(e){}
  const d = document.createElement('div'); d.className = 'slowtip';
  d.innerHTML = '화면이 조금 느린 것 같아요. <b>화면 품질을 \'가볍게\'</b>로 바꾸면 더 부드러워져요. <button type="button" id="slowGo">가볍게로 바꾸기</button><button type="button" id="slowNo">괜찮아요</button>';
  document.body.appendChild(d);
  $('slowGo').onclick = () => { cfg.gfx = 'light'; saveCfg(); location.reload(); };
  $('slowNo').onclick = () => d.remove();
});

/* ---------- 되돌리기 · 새로고침 뒤 이어 하기 ----------
   기록 시점: 라운드 소개·새 문제를 시작할 때, 점수를 손으로 고칠 때.
   되돌리기를 누르면 '이번 문제를 시작한 때'로, 그 상태에서 한 번 더 누르면 앞 문제를 시작한 때로 돌아가요. */
const KEY_GAME = PLAY ? 'educafe.baseballplay.game.v1' : 'educafe.baseball.game.v1';
let hist = [];
function pack(){                                         // 문제 목록은 한 번만 저장하고, 덱·현재 문제는 번호로
  const idx = it => G.items.indexOf(it);
  const o = Object.assign({}, G, {items:undefined, deck:G.deck.map(idx)});
  if (G.cur) o.cur = Object.assign({}, G.cur, {item:idx(G.cur.item), rolling:false});
  return JSON.stringify(o);
}
function unpack(str, items){
  const o = JSON.parse(str); o.items = items; o.deck = o.deck.map(i => items[i]);
  if (o.cur) o.cur.item = items[o.cur.item];
  return o;
}
const keyOf = str => { const o = JSON.parse(str); return JSON.stringify([PLAY && o.state === 'question' ? 'choose' : o.state, o.round, o.turn, o.derby, o.teams.map(t=>t.score), o.cur && o.cur.item, o.cur && o.cur.actor, o.cur && o.cur.tried.length, o.cur && o.cur.answered]); };
function checkpoint(){
  if (!G) return; const p = pack();
  if (!hist.length || keyOf(hist[hist.length-1]) !== keyOf(p)) hist.push(p);
  if (hist.length > 80) hist.splice(0, hist.length - 80);
  updUndo();
}
function updUndo(){ const b = $('tUndo'); if (!b) return; b.disabled = !G || hist.length < 1 || (hist.length === 1 && keyOf(hist[0]) === keyOf(pack())); }
function undo(){
  if (!G || G.state === 'anim' || playing) return;
  const now = keyOf(pack());
  while (hist.length && keyOf(hist[hist.length-1]) === now) hist.pop();
  if (!hist.length){ updUndo(); return; }
  G = unpack(hist[hist.length-1], G.items);
  if (G.cur){ G.cur.answered = false; G.cur.choice = null; G.cur.showRight = false; }
  restoreView(); saveGame(); toast('한 단계 되돌렸어요');
}
function restoreView(){                                 // 저장된 상태를 화면에 다시 그리기 (새 문제를 뽑지 않음)
  clearInterval(timerId); playing = false;
  if (G.state === 'anim' || PLAY && G.state === 'question') G.state = 'choose';
  S3.reset(); hideCut(); castFor(G.order[G.turn]); S3.showZone && S3.showZone(false);
  show('game');
  if (G.state === 'choose'){ if (G.cur.actor !== G.order[G.turn]) castFor(G.cur.actor); S3.toAim && S3.toAim(); setTimeout(() => { S3.showZone ? S3.showZone(G.state === 'choose') : $('zone').classList.remove('hide'); fitChoose(); }, 650); }
  if (G.state === 'question' && cfg.time && !G.cur.answered) startTimer();
  render(); updUndo();
}
function saveGame(){
  if (!G) return;
  const keep = {teams:cfg.teams, rounds:cfg.rounds, chances:cfg.chances, time:cfg.time, pitchSel:cfg.pitchSel, bars:cfg.bars, speed:cfg.speed, pass:cfg.pass};
  try { localStorage.setItem(KEY_GAME, JSON.stringify({v:1, at:Date.now(), items:G.items, cfg:keep, g:pack(), hist})); }
  catch(e){ try { hist = hist.slice(-10); localStorage.setItem(KEY_GAME, JSON.stringify({v:1, at:Date.now(), items:G.items, cfg:keep, g:pack(), hist})); } catch(e2){} }
  updUndo();
}
function loadSave(){ try { const s = JSON.parse(localStorage.getItem(KEY_GAME) || 'null'); return s && s.v === 1 && s.g && Array.isArray(s.items) ? s : null; } catch(e){ return null; } }
function clearSave(){ try { localStorage.removeItem(KEY_GAME); } catch(e){} hist = []; updResume(); }
function updResume(){
  const s = loadSave(), box = $('resumeBox'); if (!box) return;
  box.classList.toggle('hide', !s || !$('game').classList.contains('hide'));
  if (!s) return;
  const g = JSON.parse(s.g), top = g.teams.slice().sort((a,b)=>b.score-a.score)[0];
  const where = g.derby ? '홈런 더비' : `${Math.floor(g.round/2)+1}이닝 ${g.modes[g.round]==='pitch'?'수비':'공격'}`;
  $('resumeInfo').textContent = `${g.title ? g.title + ' · ' : ''}${where} · ${g.teams.length}팀 · 1등 ${top.name} ${top.score}점`;
}
function resumeGame(){
  const s = loadSave(); if (!s) return updResume();
  Object.assign(cfg, s.cfg); saveCfg(); renderSetup();
  G = unpack(s.g, s.items); hist = Array.isArray(s.hist) ? s.hist : [];
  SFX.init(); restoreView(); toast('하던 경기를 이어서 해요');
}
function toast(msg){
  let t = document.getElementById('bbToast');
  if (!t){ t = document.createElement('div'); t.id = 'bbToast'; t.className = 'bbtoast'; t.setAttribute('role','status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2000);
}
$('tUndo').onclick = undo;
$('resumeGo').onclick = resumeGame;
$('resumeDiscard').onclick = () => { if (confirm('하던 경기를 지울까요? 점수와 진행 기록이 사라져요.')) clearSave(); };
window.__bb = {get G(){ return G; }, get hist(){ return hist; }};
updResume();
