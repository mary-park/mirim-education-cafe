/* 홈런! 퀴즈 베이스볼 (A10) · logic.js — 확률 판정·시뮬레이션 (기획서 3·4장). 콘솔에서 simulate(10000) */
/* ===== 홈런! 퀴즈 베이스볼 확률 로직 (A10 기획서 3·4장) ===== */
const ZONE_TYPE = z => z === 5 ? 'center' : [1,3,7,9].includes(z) ? 'corner' : 'edge';
const RC = z => [Math.floor((z-1)/3), (z-1)%3];
const PITCH_BASE = {
  center: {ball:10, strike:65, out:25},
  edge:   {ball:25, strike:40, out:35},
  corner: {ball:40, strike:20, out:40}
};
const PITCHES = {
  fast:   {name:'직구',     good:[1,2,3], desc:'윗줄에 강해요'},
  curve:  {name:'커브',     good:[7,8,9], desc:'아랫줄에 강해요'},
  slider: {name:'슬라이더', good:[3,6,9], desc:'바깥 열에 강해요'},
  change: {name:'체인지업', good:[2,5,8], desc:'가운데 열에 강해요'}
};
const PITCH_PTS = {ball:1, strike:2, out:3};
const PITCH_LABEL = {ball:'볼', strike:'스트라이크', out:'아웃'};

function pitchProbs(zone, pitch){
  const p = {...PITCH_BASE[ZONE_TYPE(zone)]};
  if (pitch && PITCHES[pitch].good.includes(zone)){ const m = Math.min(10, p.ball); p.ball -= m; p.out += m; }
  return p;
}

const BAT_TABLE = {
  exact: {hr:40, xbh:40, single:20, foul:0,  out:0},
  orth:  {hr:0,  xbh:20, single:40, foul:30, out:10},
  diag:  {hr:0,  xbh:0,  single:30, foul:40, out:30},
  far:   {hr:0,  xbh:0,  single:20, foul:50, out:30}
};
const BAT_PTS = {out:1, foul:2, single:3, xbh:4, hr:5};
const BAT_LABEL = {out:'아웃', foul:'파울·헛스윙', single:'1루타', xbh:'장타', hr:'홈런'};
const GOOD_SHARE = 0.5; // 예고 구종의 잘 통하는 줄로 던질 확률

function relation(aim, actual){
  const [r1,c1] = RC(aim), [r2,c2] = RC(actual), dr = Math.abs(r1-r2), dc = Math.abs(c1-c2);
  if (!dr && !dc) return 'exact';
  if (dr + dc === 1) return 'orth';
  if (dr === 1 && dc === 1) return 'diag';
  return 'far';
}
function throwDist(pitch){ // 가상 투수가 각 칸에 던질 확률
  const good = PITCHES[pitch].good, d = {};
  for (let z = 1; z <= 9; z++) d[z] = good.includes(z) ? GOOD_SHARE/good.length : (1-GOOD_SHARE)/(9-good.length);
  return d;
}
function pick(weights, rnd){ // weights: {key: weight}
  const tot = Object.values(weights).reduce((a,b)=>a+b,0); let r = rnd()*tot;
  for (const k in weights){ r -= weights[k]; if (r < 0) return k; }
  return Object.keys(weights).pop();
}
function resolvePitch(zone, pitch, rnd=Math.random){
  const res = pick(pitchProbs(zone, pitch), rnd);
  return {res, pts: PITCH_PTS[res], label: PITCH_LABEL[res]};
}
function resolveBat(aim, pitch, rnd=Math.random){
  const actual = +pick(throwDist(pitch), rnd), rel = relation(aim, actual);
  let res = pick(BAT_TABLE[rel], rnd), label = BAT_LABEL[res];
  if (res === 'xbh') label = rnd() < 0.7 ? '2루타' : '3루타';
  if (res === 'foul') label = rnd() < 0.5 ? '파울' : '헛스윙';
  return {res, pts: BAT_PTS[res], label, actual, rel};
}
function evPitch(zone, pitch){ const p = pitchProbs(zone, pitch); let e=0; for (const k in p) e += p[k]/100*PITCH_PTS[k]; return e; }
function evBat(aim, pitch){
  const d = throwDist(pitch); let e = 0;
  for (let z=1; z<=9; z++){ const t = BAT_TABLE[relation(aim,z)]; for (const k in t) e += d[z]*t[k]/100*BAT_PTS[k]; }
  return e;
}
function batProbs(aim, pitch){ // 노린 칸에서 결과별 확률(%)
  const d = throwDist(pitch), r = {hr:0,xbh:0,single:0,foul:0,out:0};
  for (let z=1; z<=9; z++){ const t = BAT_TABLE[relation(aim,z)]; for (const k in t) r[k] += d[z]*t[k]; }
  return r;
}
/* 콘솔에서 simulate(10000) 으로 확인 */
function simulate(n=10000, rnd=Math.random){
  const out = {pitch:{}, bat:{}};
  for (const p in PITCHES){
    out.pitch[p] = []; out.bat[p] = [];
    for (let z=1; z<=9; z++){
      let s1=0, s2=0;
      for (let i=0;i<n;i++){ s1 += resolvePitch(z,p,rnd).pts; s2 += resolveBat(z,p,rnd).pts; }
      out.pitch[p].push(+(s1/n).toFixed(2)); out.bat[p].push(+(s2/n).toFixed(2));
    }
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = {pitchProbs, evPitch, evBat, simulate, PITCHES, throwDist, relation, BAT_TABLE};
