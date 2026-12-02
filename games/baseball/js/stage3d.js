/* 홈런! 야구 퀴즈 (A10) · stage3d.js — 3D 경기장·캐릭터·카메라·연출 (Three.js r128, 셀 셰이딩) */
/* ---------- 3D 경기장 (Three.js r128, 셀 셰이딩) ---------- */
const S3 = (() => {
  const api = {ok:false, reset(){}, setCast(){}, placeZone(){}, play: async()=>{}, skip(){}, cheer(){}};
  /* 화면 품질: high(보통) · light(가볍게: 해상도·관중·프레임 줄임) · off(3D 끄기 → 간단한 화면) — 게임 준비 화면 '화면 품질' */
  let GFX = 'high';
  try { GFX = (JSON.parse(localStorage.getItem('educafe.baseball.cfg') || '{}').gfx) || 'high'; } catch(e){}
  api.gfx = GFX;
  if (!window.THREE || GFX === 'off') return api;
  const LIGHT = GFX === 'light';
  let R;
  try { R = new THREE.WebGLRenderer({antialias:!LIGHT, powerPreference: LIGHT ? 'low-power' : 'default'}); if (!R.getContext()) return api; } catch(e){ return api; }
  const V3 = (x,y,z) => new THREE.Vector3(x,y,z);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 16/9, .1, 900);
  R.setPixelRatio(LIGHT ? Math.min(window.devicePixelRatio||1, 1) * .8 : Math.min(window.devicePixelRatio||1, 2));
  const OUT = 0x1d1633;
  const grad = new THREE.DataTexture(new Uint8Array([110,190,255]), 3, 1, THREE.LuminanceFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
  const toon = (color, extra={}) => new THREE.MeshToonMaterial(Object.assign({color, gradientMap:grad}, extra));
  const basic = (color, extra={}) => new THREE.MeshBasicMaterial(Object.assign({color}, extra));
  function part(geo, mat, outline=.05){
    const g = new THREE.Group(), m = new THREE.Mesh(geo, typeof mat === 'object' && mat.isMaterial ? mat : toon(mat)); g.add(m);
    if (outline){ const o = new THREE.Mesh(geo, basic(OUT, {side:THREE.BackSide})); o.scale.setScalar(1+outline); g.add(o); }
    return g;
  }
  function canvasTex(w, h, draw, rx=1, ry=1){
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
  }

  /* 하늘·빛 */
  scene.background = canvasTex(2, 256, (g,w,h) => { const l = g.createLinearGradient(0,0,0,h); l.addColorStop(0,'#3f8fe0'); l.addColorStop(.55,'#8fd0f5'); l.addColorStop(1,'#fff4d8'); g.fillStyle = l; g.fillRect(0,0,w,h); });
  try { new THREE.TextureLoader().load('img/sky.webp', t => { scene.background = t; }); } catch(e){}   // 애니메이션풍 하늘 그림 (못 불러오면 그라데이션)
  scene.fog = new THREE.Fog(0xcfe9f7, 140, 420);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88a070, .55));
  const sun = new THREE.DirectionalLight(0xffffff, .6); sun.position.set(-40, 80, 30); scene.add(sun);

  /* 그라운드 */
  const grassTex = canvasTex(256, 256, (g,w,h) => { g.fillStyle = '#3fae55'; g.fillRect(0,0,w,h); g.fillStyle = '#36a04b'; g.fillRect(0,0,w/2,h); }, 9, 9);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(118, 72), toon(0xffffff, {map:grassTex}));
  ground.rotation.x = -Math.PI/2; scene.add(ground);
  const flat = (geo, color, x, y, z, ry=0) => { const m = new THREE.Mesh(geo, toon(color)); m.rotation.x = -Math.PI/2; m.rotation.z = ry; m.position.set(x,y,z); scene.add(m); return m; };
  flat(new THREE.CircleGeometry(29, 64), 0xd9a066, 0, .02, -18.4);
  flat(new THREE.CircleGeometry(4.6, 40), 0xd9a066, 0, .03, 0);
  const dia = new THREE.Mesh(new THREE.PlaneGeometry(25.6, 25.6), toon(0xffffff, {map:grassTex})); dia.rotation.set(-Math.PI/2, 0, Math.PI/4); dia.position.set(0, .04, -19.4); scene.add(dia);
  const mound = part(new THREE.CylinderGeometry(2.4, 2.9, .3, 40), 0xe0aa72, 0); mound.position.set(0, .15, -18.4); scene.add(mound);
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(.6,.05,.15), toon(0xffffff)); rubber.position.set(0,.31,-18.4); scene.add(rubber);
  const BASE = [V3(0,0,0), V3(19.4,0,-19.4), V3(0,0,-38.8), V3(-19.4,0,-19.4), V3(0,0,0)];
  for (let i=1;i<4;i++){ const b = part(new THREE.BoxGeometry(.6,.15,.6), 0xffffff, .08); b.position.copy(BASE[i]).setY(.08); b.rotation.y = Math.PI/4; scene.add(b); }
  const plate = part(new THREE.CylinderGeometry(.36,.36,.05,5), 0xffffff, .08); plate.position.set(0,.05,0); plate.rotation.y = Math.PI; scene.add(plate);
  for (const s of [-1,1]){
    const dir = V3(s*Math.SQRT1_2, 0, -Math.SQRT1_2), ln = new THREE.Mesh(new THREE.BoxGeometry(.14,.02,100), basic(0xffffff));
    ln.position.copy(dir.clone().multiplyScalar(50)).setY(.05); ln.rotation.y = Math.atan2(dir.x, dir.z); scene.add(ln);
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2,.01,1.8)), new THREE.LineBasicMaterial({color:0xffffff}));
    box.position.set(s*1.05, .05, .1); scene.add(box);
  }
  /* 담장·광고판 */
  const R_FENCE = 80;
  const adTex = canvasTex(2048, 128, (g,w,h) => {
    g.fillStyle = '#174a30'; g.fillRect(0,0,w,h); g.font = 'bold 64px Jua, sans-serif'; g.textBaseline = 'middle';
    const words = ['EDU CAFE LEAGUE','홈런! 야구 퀴즈','에듀케이션 카페','PLAY BALL!'];
    let x = 20; words.forEach((t,i) => { g.fillStyle = i%2 ? '#ffd23f' : '#ffffff'; g.fillText(t, x, h/2+4); x += g.measureText(t).width + 90; });
  }, 3, 1);
  adTex.repeat.set(-3, 1);
  const fence = new THREE.Mesh(new THREE.CylinderGeometry(R_FENCE, R_FENCE, 3.4, 90, 1, true, Math.PI-1.05, 2.1), toon(0xffffff, {map:adTex, side:THREE.DoubleSide}));
  fence.position.y = 1.7; scene.add(fence);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(R_FENCE+.2, R_FENCE+.2, .25, 90, 1, true, Math.PI-1.05, 2.1), basic(0xffd23f, {side:THREE.DoubleSide})); cap.position.y = 3.45; scene.add(cap);
  /* 관중석 + 관중 */
  const crowd = [];
  function stands(r0, y0, th0, len, tiers, color){
    for (let i=0;i<tiers;i++){
      const r = r0 + i*1.7, y = y0 + i*1.15;
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.15, 64, 1, true, th0, len), toon(i%2 ? color : 0x2e3f7a, {side:THREE.DoubleSide}));
      riser.position.y = y - .575; scene.add(riser);
      const step = new THREE.Mesh(new THREE.RingGeometry(r, r+1.7, 64, 1, th0 - Math.PI/2, len), toon(0x8d9bc4, {side:THREE.DoubleSide}));
      step.rotation.x = -Math.PI/2; step.position.y = y; scene.add(step);
      const n = Math.floor(len*r/1.0);
      for (let k=0;k<n;k++){ if (Math.random() < (LIGHT ? .7 : .12)) continue; const th = th0 + (k+.5)/n*len, rr = r + .5 + Math.random()*.6; crowd.push([Math.sin(th)*rr, y, Math.cos(th)*rr, Math.random()*6.28]); }
    }
  }
  stands(21, 1.8, -1.2, 2.4, 6, 0x3a54a8);   // 홈 뒤 관중석을 낮춰 중계 화면에 하늘이 보이게
  stands(R_FENCE+3, 4.2, Math.PI-1.15, 2.3, 8, 0xd0483e);
  const PAL = [0xff5a5f,0x3d7bff,0xffd23f,0xffffff,0x28c38a,0xff8ad1,0x8a6cff,0xff9f43];
  const crowdBody = new THREE.InstancedMesh(new THREE.SphereGeometry(.34, 10, 8), toon(0xffffff), crowd.length);
  const crowdHead = new THREE.InstancedMesh(new THREE.SphereGeometry(.3, 10, 8), toon(0xffffff), crowd.length);
  const SKIN = [0xffd9b8, 0xf1c49b, 0xe0ac7e];
  const col = new THREE.Color();
  crowd.forEach((c,i) => { crowdBody.setColorAt(i, col.setHex(PAL[i%PAL.length])); crowdHead.setColorAt(i, col.setHex(SKIN[i%3])); });
  scene.add(crowdBody, crowdHead);
  const mtx = new THREE.Matrix4();
  let excite = .15;
  function updateCrowd(t){
    excite = Math.max(.12, excite*.988);
    crowd.forEach(([x,y,z,ph], i) => {
      const j = Math.abs(Math.sin(t*(7+ph)+ph))*.4*excite;
      mtx.makeScale(1,1.15,1).setPosition(x, y+.4+j, z); crowdBody.setMatrixAt(i, mtx);
      mtx.makeScale(1,1,1).setPosition(x, y+1+j, z); crowdHead.setMatrixAt(i, mtx);
    });
    crowdBody.instanceMatrix.needsUpdate = crowdHead.instanceMatrix.needsUpdate = true;
  }
  /* 조명탑, 구름 */
  [[-62,-72],[62,-72],[-40,30],[40,30]].forEach(([x,z]) => {
    const pole = part(new THREE.CylinderGeometry(.5,.8,38,10), 0x8a97b8, .03); pole.position.set(x,19,z); scene.add(pole);
    const lamp = part(new THREE.BoxGeometry(7,4,.8), basic(0xfff6c8), .04); lamp.position.set(x,39,z); lamp.lookAt(0,0,-30); scene.add(lamp);
  });
  function cloud(x,y,z,s){ const g = new THREE.Group(); [[0,0,0,1],[1.1,.2,0,.8],[-1.1,.1,0,.75],[.4,.7,0,.7]].forEach(([a,b,c,r]) => { const p = new THREE.Mesh(new THREE.SphereGeometry(r*s, 16, 12), toon(0xffffff)); p.position.set(a*s,b*s,c); g.add(p); }); g.position.set(x,y,z); scene.add(g); }
  // 3D 구름 대신 그림 하늘(img/sky.webp)의 구름을 씀

  /* 캐릭터(2등신) */
  function chibi(o){
    const g = new THREE.Group(), p = {};
    const body = part(new THREE.SphereGeometry(.36, 20, 16), o.shirt); body.scale.set(1,1.12,.86); body.position.y = .66; g.add(body);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(.32,.04,8,24), toon(o.cap)); belt.rotation.x = Math.PI/2; belt.position.y = .5; g.add(belt);
    for (const s of [-1,1]){
      const leg = new THREE.Group(); leg.position.set(.15*s, .45, 0);
      const l = part(new THREE.CylinderGeometry(.1,.11,.34,10), o.pants); l.position.y = -.17; leg.add(l);
      const shoe = part(new THREE.SphereGeometry(.13,12,10), 0x262838); shoe.scale.set(1,.6,1.45); shoe.position.set(0,-.37,.05); leg.add(shoe);
      g.add(leg); p[s<0?'legL':'legR'] = leg;
      const arm = new THREE.Group(); arm.position.set(.37*s, .85, 0);
      const a = part(new THREE.CylinderGeometry(.08,.08,.32,10), o.shirt); a.position.y = -.16; arm.add(a);
      const hand = part(new THREE.SphereGeometry(.1,12,10), o.glove && s<0 ? 0x8b5a2b : 0xffd9b8); hand.position.y = -.34; if (o.glove && s<0) hand.scale.setScalar(1.5); arm.add(hand);
      arm.rotation.z = .3*s; g.add(arm); p[s<0?'armL':'armR'] = arm;
    }
    const head = new THREE.Group(); head.position.y = 1.32; g.add(head); p.head = head;
    head.add(part(new THREE.SphereGeometry(.45, 28, 22), 0xffd9b8));
    const helm = part(new THREE.SphereGeometry(.475, 28, 16, 0, Math.PI*2, 0, Math.PI/2.05), o.cap, .04); helm.position.y = .03; head.add(helm);
    const brim = part(new THREE.CylinderGeometry(.3,.3,.045,24), o.cap, .07); brim.scale.set(1,1,.8); brim.position.set(0,.05,.37); head.add(brim);
    if (o.emb){   // 팀 엠블럼: 헬멧 앞 + 등번호 자리
      const m1 = new THREE.Mesh(new THREE.PlaneGeometry(.34,.34), embMat(o.emb)); m1.position.set(0,.24,.445); m1.rotation.x = -.42; head.add(m1);
      const m2 = new THREE.Mesh(new THREE.PlaneGeometry(.4,.4), embMat(o.emb)); m2.position.set(0,.72,-.325); m2.rotation.y = Math.PI; g.add(m2);
    } else { const star = new THREE.Mesh(new THREE.CircleGeometry(.09, 5), basic(o.mark||0xffffff)); star.position.set(0,.25,.43); star.rotation.x = -.5; head.add(star); }
    for (const s of [-1,1]){
      const e = new THREE.Mesh(new THREE.SphereGeometry(.08, 14, 12), basic(0x1d1633)); e.scale.set(.8,1.35,.45); e.position.set(.16*s,-.06,.415); head.add(e);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(.028, 8, 8), basic(0xffffff)); hl.position.set(.16*s+.025,-.02,.448); head.add(hl);
      const ck = new THREE.Mesh(new THREE.CircleGeometry(.06, 14), basic(0xff8f9a, {transparent:true, opacity:.75})); ck.position.set(.27*s,-.17,.37); ck.rotation.y = .55*s; head.add(ck);
    }
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.5, 20), basic(0x000000, {transparent:true, opacity:.22})); sh.rotation.x = -Math.PI/2; sh.position.y = .02; g.add(sh);
    g.userData = p; return g;
  }
  const hex = s => new THREE.Color(s).getHex();
  const CPU = {shirt:0xf4f6fb, cap:0x24366e, pants:0x24366e, mark:0xffd23f};
  const teamLook = (c, emb) => ({shirt:hex(c), cap:new THREE.Color(c).multiplyScalar(.6).getHex(), pants:0xf4f6fb, mark:0xffffff, emb});
  const embCache = {};
  function embMat(src){
    if (!embCache[src]){ const t = new THREE.TextureLoader().load(src); t.anisotropy = 4; embCache[src] = new THREE.MeshBasicMaterial({map:t, transparent:true, alphaTest:.05, depthWrite:false}); }
    return embCache[src];
  }
  const FIELD = {B1:[20.5,-23],B2:[10,-35],SS:[-10,-35],B3:[-20.5,-23],LF:[-30,-60],CF:[0,-72],RF:[30,-60]};
  let cast = new THREE.Group(); scene.add(cast);
  const C = {};
  const face = (o, x, z) => { o.rotation.y = Math.atan2(x - o.position.x, z - o.position.z); };
  api.setCast = (offColor, defColor, offEmb, defEmb) => {
    scene.remove(cast); cast = new THREE.Group(); scene.add(cast);
    const off = offColor ? teamLook(offColor, offEmb) : CPU, def = defColor ? teamLook(defColor, defEmb) : CPU;
    C.pitcher = chibi(def); C.pitcher.position.set(0,.3,-18.4); cast.add(C.pitcher);
    C.catcher = chibi(Object.assign({}, def, {glove:true})); C.catcher.position.set(0,0,1.0); C.catcher.rotation.y = Math.PI; C.catcher.scale.set(1,.8,1); cast.add(C.catcher);
    C.ump = chibi({shirt:0x2b2d42, cap:0x1b1c2e, pants:0x4a4e69, mark:0x2b2d42}); C.ump.position.set(.25,0,1.9); C.ump.rotation.y = Math.PI; cast.add(C.ump);
    C.batter = chibi(off); C.batter.position.set(-1.0,0,.15); C.batter.rotation.y = Math.PI/2; C.batter.userData.head.rotation.y = 1.25; cast.add(C.batter);
    const bat = new THREE.Group(); bat.position.set(.12, 1.0, -.15);
    const stick = part(new THREE.CylinderGeometry(.075,.04,1.05,12), 0xc88a4a, .06); stick.position.y = .5; bat.add(stick);
    bat.rotation.set(-.5, 0, -.35); C.batter.add(bat); C.bat = bat;
    C.f = {};
    for (const k in FIELD){ const f = chibi(Object.assign({}, def, {glove:true})); f.position.set(FIELD[k][0], 0, FIELD[k][1]); face(f, 0, 0); cast.add(f); C.f[k] = f; }
    C.runner = chibi(off); C.runner.visible = false; cast.add(C.runner);
  };

  /* 공 + 잔상 */
  const ball = part(new THREE.SphereGeometry(.13, 16, 12), 0xffffff, .12); ball.visible = false; scene.add(ball);
  const trail = Array.from({length:14}, (_,i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.12*(1-i/16), 10, 8), basic(0xffffff, {transparent:true, opacity:.55*(1-i/14), depthWrite:false})); m.visible = false; scene.add(m); return m; });
  const hist = [];
  const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(.25, 16), basic(0x000000, {transparent:true, opacity:.25})); ballShadow.rotation.x = -Math.PI/2; ballShadow.visible = false; scene.add(ballShadow);
  function setBall(p){ ball.position.copy(p); ball.visible = true; ballShadow.visible = true; ballShadow.position.set(p.x, .04, p.z); hist.unshift(p.clone()); hist.length = Math.min(hist.length, trail.length); }
  function hideBall(){ ball.visible = ballShadow.visible = false; hist.length = 0; trail.forEach(t => t.visible = false); }

  /* 카메라 */
  const look = V3(0,1,0);
  const SHOTS = {
    wide:  {pos:V3(2.2, 3.6, -33), look:V3(-.3, 2.6, 0), fov:26},
    aim:   {pos:V3(1.1, 2.15, -14), look:V3(0, .9, 0), fov:21},
    infield:{pos:V3(0, 17, 17), look:V3(0, 0, -20), fov:46},
    diamond:{pos:V3(0, 34, 24), look:V3(0, 0, -26), fov:44}
  };
  let follow = null, shakeT = 0;
  function setShot(s){ cam.position.copy(s.pos); look.copy(s.look); cam.fov = s.fov; cam.updateProjectionMatrix(); }
  let tok = 0;
  function tween(ms, fn, t){ return new Promise(res => { const t0 = performance.now(); const step = now => { if (t !== tok) return res(false); const k = Math.min(1,(now-t0)/Math.max(1,ms)); fn(k); k < 1 ? requestAnimationFrame(step) : res(true); }; requestAnimationFrame(step); }); }
  const wait = (ms, t) => new Promise(r => setTimeout(() => r(t === tok), ms));
  const ease = k => k<.5 ? 2*k*k : 1-(-2*k+2)**2/2;
  function camTo(s, ms, t){
    const p0 = cam.position.clone(), l0 = look.clone(), f0 = cam.fov;
    return tween(ms, k => { const e = ease(k); cam.position.lerpVectors(p0, s.pos, e); look.lerpVectors(l0, s.look, e); cam.fov = f0 + (s.fov-f0)*e; cam.updateProjectionMatrix(); }, t);
  }

  /* 렌더 루프 */
  let W = 1, H = 1, host = null, zoneEl = null, zoneVisible = false;
  const clock = new THREE.Clock();
  let running = [];
  let frame = 0, fpsT0 = 0, fpsN = 0, slowSent = false;
  function loop(now){
    frame++;
    if (LIGHT && frame % 2) return;                     // 가볍게: 30프레임으로 그리기
    const t = clock.getElapsedTime();
    if (!LIGHT || frame % 6 === 0) updateCrowd(t);      // 가볍게: 관중 움직임은 가끔만
    if (!LIGHT && !slowSent){                            // 보통 화질: 경기 화면이 보이는 동안 5초 평균이 20프레임 밑이면 한 번 알려 줌
      if (!host || !host.offsetParent || document.hidden){ fpsT0 = 0; fpsN = 0; }
      else {
        if (!fpsT0) fpsT0 = t || 1e-3; fpsN++;
        if (t - fpsT0 > 5){ const fps = fpsN / (t - fpsT0); fpsT0 = 0; fpsN = 0; if (fps < 20){ slowSent = true; window.dispatchEvent(new CustomEvent('bb-slow', {detail:{fps}})); } }
      }
    }
    if (C.pitcher && !C.pitcher.userData.busy){ C.pitcher.userData.head.position.y = 1.32 + Math.sin(t*2)*.015; }
    if (C.bat && !C.batter.userData.busy){ C.bat.rotation.z = -.35 + Math.sin(t*3)*.08; }
    running.forEach(o => { const s = Math.sin(t*16); o.userData.legL.rotation.x = s*.9; o.userData.legR.rotation.x = -s*.9; o.userData.armL.rotation.x = -s*.8; o.userData.armR.rotation.x = s*.8; o.position.y = Math.abs(s)*.08; });
    for (let i=0;i<trail.length;i++){ const h = hist[i+1]; trail[i].visible = !!h && ball.visible; if (h) trail[i].position.copy(h); }
    if (follow){
      const b = ball.position, d = V3(b.x, 0, b.z), want = V3(d.x*.5, 8 + b.y*.55, d.z*.5 + 15);
      cam.position.lerp(want, .08); look.lerp(b, .25);
    }
    cam.lookAt(look);
    if (shakeT > 0){ shakeT -= .016; const a = shakeT*1.2; cam.position.x += (Math.random()-.5)*a; cam.position.y += (Math.random()-.5)*a; }
    R.render(scene, cam);
    if (zoneVisible) placeZone();
  }
  function resize(){
    if (!host) return; W = host.clientWidth || 1; H = host.clientHeight || 1;
    R.setSize(W, H, false); cam.aspect = W/H;
    const narrow = W/H < 1.25; SHOTS.aim.fov = narrow ? 30 : 21; SHOTS.wide.fov = narrow ? 36 : 26;
    cam.updateProjectionMatrix();
  }
  /* 9칸 존: 화면 왼쪽(1·4·7) = +x 쪽 (투수 뒤에서 보므로) */
  const ZX = [.52, -.52], ZY = [1.45, .38];
  const cellWorld = z => { const r = Math.floor((z-1)/3), c = (z-1)%3; return V3(ZX[0] + (ZX[1]-ZX[0])*(c+.5)/3, ZY[0] + (ZY[1]-ZY[0])*(r+.5)/3, 0); };
  function placeZone(){
    if (!zoneEl) return;
    const pts = [V3(ZX[0],ZY[0],0), V3(ZX[1],ZY[1],0)].map(p => p.project(cam));
    let x1 = (Math.min(pts[0].x,pts[1].x)+1)/2*W, x2 = (Math.max(pts[0].x,pts[1].x)+1)/2*W, y1 = (1-Math.max(pts[0].y,pts[1].y))/2*H, y2 = (1-Math.min(pts[0].y,pts[1].y))/2*H;
    const minH = Math.min(H*.42, 300), sc = Math.max(1, minH/(y2-y1)), cx = (x1+x2)/2, cy = (y1+y2)/2, w = (x2-x1)*sc, h = (y2-y1)*sc;
    Object.assign(zoneEl.style, {left:(cx-w/2)+'px', top:(cy-h/2)+'px', width:w+'px', height:h+'px'});
  }
  api.mount = (el, zone) => {
    host = el; zoneEl = zone; el.prepend(R.domElement); R.domElement.className = 'gl';
    new ResizeObserver(resize).observe(el); resize(); setShot(SHOTS.wide); R.setAnimationLoop(loop);
    api.ok = true;
  };
  api.showZone = v => { zoneVisible = v; zoneEl.classList.toggle('hide', !v); if (v) placeZone(); };
  api.reset = () => { tok++; follow = null; hideBall(); running = []; if (C.runner) C.runner.visible = false; setShot(SHOTS.wide); };
  api.toAim = () => { const t = ++tok; return camTo(SHOTS.aim, 700, t); };
  api.cheer = (v=1) => { excite = Math.max(excite, v); };
  api.skip = () => { tok++; follow = null; running = []; shakeT = 0; };
  api.shake = s => { shakeT = s; };

  /* 동작 */
  async function windup(t, sp){
    const P = C.pitcher, u = P.userData; P.userData.busy = true;
    await tween(380*sp, k => { u.legL.rotation.x = -1.4*Math.sin(k*Math.PI/2); u.armR.rotation.x = 2.6*k; u.armL.rotation.x = -.8*k; P.rotation.y = -.5*k; }, t);
    await tween(160*sp, k => { u.legL.rotation.x = -1.4*(1-k); u.armR.rotation.x = 2.6 - 4.2*k; u.armL.rotation.x = -.8 + .8*k; P.rotation.y = -.5 + .5*k; P.position.z = -18.4 + .6*k; }, t);
    setTimeout(() => { u.armR.rotation.x = 0; P.position.z = -18.4; P.userData.busy = false; }, 350);
  }
  function swing(t, sp, whiff){
    const B = C.batter; B.userData.busy = true;
    return tween((whiff?230:170)*sp, k => { C.bat.rotation.x = -.5 + 2.1*k; C.bat.rotation.z = -.35 - 1.2*k; B.rotation.y = Math.PI/2 + .9*k; }, t);
  }
  async function pitchFlight(target, pitch, t, sp){
    const start = V3(-.35, 1.55, -17.4);
    const bend = {fast:V3(0,.15,0), curve:V3(0,1.3,0), slider:V3(-1.2,.3,0), change:V3(0,.5,0)}[pitch] || V3(0,0,0);
    const mid = start.clone().lerp(target, .5).add(bend);
    const dur = (pitch==='change' ? 1150 : pitch==='fast' ? 520 : 820) * sp;
    const p = V3();
    return tween(dur, k => {
      const kk = pitch==='change' ? k*k*.6 + k*.4 : k;
      p.set((1-kk)**2*start.x + 2*(1-kk)*kk*mid.x + kk*kk*target.x, (1-kk)**2*start.y + 2*(1-kk)*kk*mid.y + kk*kk*target.y, (1-kk)**2*start.z + 2*(1-kk)*kk*mid.z + kk*kk*target.z);
      setBall(p);
    }, t);
  }
  function polar(deg, d){ const r = deg*Math.PI/180; return V3(d*Math.sin(r), 0, -d*Math.cos(r)); }
  function nearest(p, outfield){
    let best = null, bd = 1e9;
    for (const k in C.f){ if (outfield && !['LF','CF','RF'].includes(k)) continue; const d = C.f[k].position.distanceTo(p); if (d < bd){ bd = d; best = C.f[k]; } }
    return best;
  }
  function chase(f, to, ratio, ms, t){
    if (!f) return Promise.resolve(true);
    const p0 = f.position.clone(), p1 = p0.clone().lerp(to.clone().setY(0), ratio);
    face(f, p1.x, p1.z); running.push(f);
    return tween(ms, k => f.position.lerpVectors(p0, p1, Math.min(1,k*1.2)), t).then(r => { running = running.filter(o => o !== f); f.position.y = 0; face(f, 0, 0); return r; });
  }
  function fly(from, to, apex, ms, t, bounce){
    const p = V3();
    return tween(ms, k => {
      p.lerpVectors(from, to, k);
      p.y = bounce ? Math.abs(Math.sin(Math.PI*3*k))*apex*(1-k) + .13 : from.y*(1-k) + 4*apex*k*(1-k) + .13*k;
      setBall(p);
    }, t);
  }
  async function runBases(n, t, sp){
    const r = C.runner; r.visible = true; r.position.copy(BASE[0]); running.push(r);
    for (let i=0;i<n;i++){
      const a = BASE[i], b = BASE[i+1]; face(r, b.x, b.z);
      if (!await tween(520*sp, k => { r.position.x = a.x + (b.x-a.x)*k; r.position.z = a.z + (b.z-a.z)*k; }, t)) return false;
    }
    running = running.filter(o => o !== r); r.position.y = 0; return true;
  }
  /* 한 번의 투구/타격 전체 연출. fx = 화면 효과 콜백 */
  api.play = async (m, c, fx) => {
    const t = ++tok, sp = cfg.speed, pitch = m==='pitch' ? c.pitch : c.forecast, res = c.out.res, label = c.out.label;
    follow = null; hideBall();
    await windup(t, sp); if (t !== tok) return;
    if (pitch && pitch !== 'none') fx.pitchName(PITCHES[pitch].name);
    let target = cellWorld(m==='pitch' ? c.zone : c.out.actual);
    if (m==='pitch' && res==='ball'){ target.x += Math.sign(target.x || 1)*.45; target.y += target.y > .9 ? .35 : -.3; }
    target.z = .55;
    SFX.whoosh(.6*sp);
    if (!await pitchFlight(target, pitch, t, sp)) return;
    const contact = !(m==='pitch' && res!=='out') && label !== '헛스윙';
    if (!contact){
      if (label === '헛스윙'){ swing(t, sp, true); fx.speed(.35); SFX.ooh(); }
      SFX.mitt(); fx.puff(); hideBall();
      if (m==='pitch' && res==='strike'){ const u = C.ump.userData; tween(250*sp, k => u.armR.rotation.x = -2.8*k, t); SFX.ump(); }
      await wait(650*sp, t); return;
    }
    await swing(t, sp); if (t !== tok) return;
    SFX.crack(); fx.impact(); fx.speed(res==='hr' ? 1.2 : .6);
    if (!await wait(220*sp, t)) return;
    api.showZone(false);
    const home = V3(0, 1, .3);
    if (res === 'out' && (m === 'pitch' || Math.random() < .45)){
      const to = polar(Math.random()*70-35, 24+Math.random()*6), f = nearest(to);
      setShot(SHOTS.infield);
      C.runner.visible = true; C.runner.position.copy(BASE[0]); running.push(C.runner); face(C.runner, BASE[1].x, BASE[1].z);
      const run = tween(1700*sp, k => { C.runner.position.x = BASE[1].x*k*.8; C.runner.position.z = BASE[1].z*k*.8; }, t);
      chase(f, to, .85, 650*sp, t);
      if (!await fly(home, to.clone().multiplyScalar(.9), .6, 650*sp, t, true)) return;
      SFX.mitt();
      if (!await fly(ball.position.clone(), C.f.B1.position.clone().setY(1), 1.2, 450*sp, t)) return;
      SFX.mitt(); SFX.ump(); fx.puff(); await run; SFX.groan(); running = running.filter(o => o !== C.runner);
    } else if (res === 'out'){
      const to = polar(Math.random()*70-35, 50+Math.random()*16), f = nearest(to, true);
      follow = true; chase(f, to, 1, 1500*sp, t);
      C.runner.visible = true; C.runner.position.copy(BASE[0]); running.push(C.runner); face(C.runner, BASE[1].x, BASE[1].z);
      tween(1600*sp, k => { C.runner.position.x = BASE[1].x*k*.7; C.runner.position.z = BASE[1].z*k*.7; }, t);
      if (!await fly(home, to.clone().setY(1.2), 22, 1600*sp, t)) return;
      follow = null; SFX.mitt(); SFX.groan(); running = running.filter(o => o !== C.runner);
    } else if (label === '파울'){
      const side = Math.random() < .5 ? -1 : 1, to = polar(side*(53+Math.random()*12), 34+Math.random()*20);
      follow = true; SFX.ooh(); api.cheer(.5);
      if (!await fly(home, to, 13, 1200*sp, t)) return;
      follow = null;
    } else {
      const bases = res==='hr' ? 4 : res==='single' ? 1 : label==='2루타' ? 2 : 3;
      const spec = {single:[-38,38,32,52,6], xbh:[-40,40,58,74,15], hr:[-34,34,96,112,30]}[res];
      const to = polar(spec[0] + Math.random()*(spec[1]-spec[0]), spec[2] + Math.random()*(spec[3]-spec[2]));
      follow = true; api.cheer(res==='hr' ? 1 : .7); SFX.crowd(res==='hr' ? .6 : .4, res==='hr' ? 3.4 : 2);
      const run = runBases(bases, t, sp);
      if (res !== 'hr') chase(nearest(to, res!=='single'), to, .65, 1300*sp, t);
      if (!await fly(home, to, spec[4], (res==='hr' ? 2000 : 1300)*sp, t)) return;
      follow = null;
      if (res === 'hr'){ hideBall(); api.shake(.7); fx.fireworks(); fx.speed(1.5); }
      await camTo(SHOTS.diamond, 700*sp, t);
      await run; if (t !== tok) return;
    }
    await wait(250*sp, t);
  };
  return api;
})();
