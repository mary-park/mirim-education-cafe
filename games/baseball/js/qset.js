/* 홈런! 퀴즈 베이스볼 (A10) · qset.js — 문제 세트 연결: 골든벨 내 세트(eduCafe.goldenbell.sets.v1)·골든벨 예시 세트·편집기 세트(educafe.v1.*), #set= 공유 링크 */
/* ---------- 문제 세트 연결 (0단계 편집기 형식) ---------- */
const QSET = {
  SHARE_BASE: 'https://mary-park.github.io/mirim-education-cafe/games/baseball/#set=',
  read(k){ try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e){ return null; } },
  item(x){
    if (Array.isArray(x)) x = typeof x[1] === 'number' && Array.isArray(x[2]) ? {q:x[0], ch:x[2], ci:x[1]-1} : {q:x[0], a:x[1], w:x[2], hint:x[3], cat:x[4], lv:x[5], img:x[6]};
    if (!x || typeof x !== 'object') return null;
    if (Array.isArray(x.ch)){ const ans = x.ch[x.ci] ?? x.a; x = Object.assign({}, x, {a:ans, w:x.ch.filter((c,i) => i !== x.ci)}); }  // 골든벨 객관식 {ch, ci}
    const q = String(x.q ?? '').trim(), a = String(x.a ?? '').trim();
    if (!q || !a) return null;
    const w = (Array.isArray(x.w) ? x.w : x.w ? [x.w] : []).map(v => String(v).trim()).filter(v => v && v !== a).slice(0,3);
    return {q, a, w, hint: x.hint ? String(x.hint) : ''};
  },
  normalize(s){
    let title = '', items = s;
    if (s && !Array.isArray(s)){ title = s.title || s.t || ''; items = s.items || s.i || []; }
    else if (Array.isArray(s) && typeof s[0] === 'string' && Array.isArray(s[1])){ title = s[0]; items = s[1]; }
    items = (items || []).map(x => QSET.item(x)).filter(Boolean);
    return {title: String(title || '공유받은 세트'), items};
  },
  /* 저장 세트 3곳: 골든벨·주사위와 같은 '내 세트', 골든벨 예시 세트(../goldenbell/samples.js), 0단계 편집기(educafe.v1.*) */
  list(){
    const out = [];
    const gb = QSET.read('eduCafe.goldenbell.sets.v1');
    (Array.isArray(gb) ? gb : []).filter(s => s && Array.isArray(s.items)).forEach(s => out.push({id:'my:'+s.id, group:'내 세트', title:String(s.title || '제목 없는 세트'), count:s.items.length}));
    (Array.isArray(window.GB_SAMPLES) ? window.GB_SAMPLES : []).forEach(s => out.push({id:'smp:'+s.id, group:'골든벨 예시 세트', title:String(s.title), count:(s.items||[]).length}));
    const idx = QSET.read('educafe.v1.index');
    const arr = Array.isArray(idx) ? idx : idx && Array.isArray(idx.sets) ? idx.sets : [];
    arr.filter(s => s && s.id != null).forEach(s => out.push({id:'v1:'+s.id, group:'편집기 세트', title:String(s.title || '제목 없는 세트'), count:s.count ?? null}));
    return out;
  },
  load(id){
    id = String(id); if (!id.includes(':')) return QSET.load('my:'+id) || QSET.load('v1:'+id);
    const i = id.indexOf(':'), type = i < 0 ? 'v1' : id.slice(0,i), key = i < 0 ? id : id.slice(i+1);
    let s = null;
    if (type === 'my'){ const gb = QSET.read('eduCafe.goldenbell.sets.v1'); s = Array.isArray(gb) ? gb.find(x => x && String(x.id) === key) : null; }
    else if (type === 'smp') s = (window.GB_SAMPLES || []).find(x => x.id === key) || null;
    else s = QSET.read('educafe.v1.set.' + key);
    return s ? QSET.normalize(s) : null;
  },
  decode(str){
    str = String(str || '').trim(); const m = str.match(/set=([^&\s]+)/); if (m) str = m[1];
    if (!window.LZString) throw new Error('lz');
    const json = LZString.decompressFromEncodedURIComponent(str);
    if (!json) throw new Error('broken');
    const set = QSET.normalize(JSON.parse(json));
    if (!set.items.length) throw new Error('empty');
    return set;
  },
  encode(set){
    const packed = {version:1, title:set.title, items:set.items.map(it => [it.q, it.a, it.w || [], it.hint || ''])};
    return QSET.SHARE_BASE + LZString.compressToEncodedURIComponent(JSON.stringify(packed));
  },
  fromPage(){
    const h = location.hash.match(/set=([^&]+)/);
    if (h){ try { return {set:QSET.decode(h[1])}; } catch(e){ return {error:'링크가 잘렸거나 손상됐어요. 보낸 분께 다시 받아 주세요.'}; } }
    const id = new URLSearchParams(location.search).get('id');
    if (id){ const pid = QSET.load('my:'+id) ? 'my:'+id : 'v1:'+id, s = QSET.load(pid); return s ? {set:s, id:pid} : {error:'이 브라우저에서 저장 세트를 찾지 못했어요.'}; }
    return null;
  }
};
