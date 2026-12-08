/* DogPlus — DogGame eklentisi.
   Ekler: kupa/lig/sezon, maç geçmişi, etkinlik rotasyonu (zamanlı), yeni modlar (Hayatta Kalma, Top Savaşı, Kasa Soygunu),
   mermi (ammo), süper, gadget, yıldız gücü, gear, çalıda saklanma, sıralama, kulüp, arkadaş ve oyuncu etiketi.
   Kullanım: index.html içinde ana <script> bloğundan SONRA:  <script src="dogplus.js"></script> */
(function () {
  'use strict';
  if (typeof startMatch !== 'function' || typeof endMatch !== 'function') {
    console.error('[DogPlus] dogplus.js, DogGame ana betiğinden SONRA yüklenmeli.');
    return;
  }
  const q = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- Kayıt ----------
  const KEY = 'doggame_plus_v1', TAGCH = '0289PYLQGRJCUV';
  const newTag = () => { let s = '#'; for (let i = 0; i < 8; i++) s += TAGCH[Math.floor(Math.random() * TAGCH.length)]; return s; };
  let P = { tag: newTag(), tro: {}, hi: {}, log: [], friends: [], club: null, season: '', games: 0, wins: 0, have: {}, gearLv: {}, build: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) P = Object.assign(P, s); } catch (e) {}
  ['tro', 'hi', 'have', 'gearLv', 'build'].forEach(k => { if (!P[k] || typeof P[k] !== 'object') P[k] = {}; });
  if (!Array.isArray(P.log)) P.log = [];
  if (!Array.isArray(P.friends)) P.friends = [];
  const savePlus = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
  savePlus();
  const myName = () => (localStorage.getItem('doggame_nick') || 'Harzem1903');

  function toast(t, ms = 3200) {
    let el = q('plusToast');
    if (!el) { el = document.createElement('div'); el.id = 'plusToast'; document.body.appendChild(el); }
    el.textContent = t; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = 'none'; }, ms);
  }

  // ---------- Kupa, lig, sezon ----------
  const LEAGUES = [
    { n: 'Bronz', min: 0, i: '🥉' }, { n: 'Gümüş', min: 300, i: '🥈' }, { n: 'Altın', min: 700, i: '🥇' },
    { n: 'Elmas', min: 1200, i: '💎' }, { n: 'Efsane', min: 2000, i: '👑' }
  ];
  const total = () => Object.values(P.tro).reduce((a, b) => a + (b | 0), 0);
  const leagueOf = t => { let L = LEAGUES[0]; for (const l of LEAGUES) if (t >= l.min) L = l; return L; };
  function showTrophy() {
    const el = q('trophyShow');
    if (el) { el.textContent = total(); el.parentElement.title = leagueOf(total()).n + ' Ligi'; }
  }
  function checkSeason() {
    const d = new Date(), id = d.getFullYear() + '-' + (d.getMonth() + 1);
    if (P.season === id) return;
    if (P.season) {
      const L = leagueOf(total()), idx = LEAGUES.indexOf(L);
      for (const k in P.tro) if (P.tro[k] > 500) P.tro[k] = 500 + Math.floor((P.tro[k] - 500) / 2);
      const gems = 3 + idx * 4, gold = 500 + idx * 500;
      save.gems += gems; save.gold += gold; persist(); updateWallet();
      setTimeout(() => toast('Yeni sezon! ' + L.i + ' ' + L.n + ' ödülü: +' + gold + ' altın, +' + gems + ' elmas', 5000), 800);
    }
    P.season = id; savePlus();
  }

  // ---------- Etkinlikler (zamanlı rotasyon) ----------
  const EVENTS = {
    '3v3': { name: 'Enerji Küpü 3v3', icon: '💠', desc: '15 küpe ilk ulaşan kazanır', sub: '3 vs 3', cls: 'c1', map: 0 },
    showdown: { name: 'Hayatta Kalma', icon: '💀', desc: '8 savaşçı, tek kazanan · alan daralır', sub: 'Hayatta Kalma', cls: 'c3', map: 2 },
    ball: { name: 'Top Savaşı', icon: '⚽', desc: '3 gole ilk ulaşan kazanır', sub: 'Top Savaşı', cls: 'c4', map: 0 },
    heist: { name: 'Kasa Soygunu', icon: '🏦', desc: 'Rakip kasayı yık, kendi kasanı koru', sub: 'Kasa Soygunu', cls: 'c5', map: 1 },
    boss: { name: 'Boss Savaşı', icon: '👹', desc: '3 kişi dev Ejder bosa karşı', sub: 'Boss Savaşı', cls: 'c2', map: 3 }
  };
  const SLOT = 2 * 3600 * 1000;
  function activeEvents() {
    const slot = Math.floor(Date.now() / SLOT), pool = ['showdown', 'ball', 'heist'], end = (slot + 1) * SLOT;
    return [{ id: '3v3', perm: true }, { id: pool[slot % 3], end }, { id: pool[(slot + 1) % 3], end }, { id: 'boss', perm: true }];
  }
  const fmtLeft = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return Math.floor(m / 60) + ' sa ' + (m % 60) + ' dk'; };
  function applyEventUI() {
    const d = EVENTS[selectedEvent] || EVENTS['3v3'];
    q('evName').textContent = d.name; q('evIcon').textContent = d.icon;
    const s = document.querySelector('.playBtn small'); if (s) s.textContent = d.sub;
  }
  function renderEvents() {
    const pan = q('evPanel'), act = activeEvents();
    if (!act.some(e => e.id === selectedEvent)) { selectedEvent = '3v3'; applyEventUI(); }
    pan.innerHTML = '';
    for (const e of act) {
      const d = EVENTS[e.id], b = document.createElement('button');
      b.className = 'evCard ' + d.cls + (e.id === selectedEvent ? ' sel' : '');
      b.dataset.ev = e.id;
      b.innerHTML = '<i>' + d.icon + '</i><b>' + d.name + '</b><span>' + d.desc + '</span><span class="evT">' + (e.perm ? 'Her zaman açık' : '⏳ ' + fmtLeft(e.end - Date.now())) + '</span><em>SEÇİLİ</em>';
      b.addEventListener('click', ev => {
        ev.stopPropagation(); selectedEvent = e.id; applyEventUI();
        try { localStorage.setItem('doggame_event', e.id); } catch (_) {}
        pan.classList.add('hidden');
      });
      pan.appendChild(b);
    }
  }

  // ---------- Küçük efektler ----------
  const FX = [];
  function ringFx(x, z, R, color, life = 0.6) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.15, z); scene.add(m);
    FX.push({ m, t: life, life, R });
  }
  function updFx(dt) {
    for (let i = FX.length - 1; i >= 0; i--) {
      const f = FX[i]; f.t -= dt;
      const k = 1 - f.t / f.life;
      f.m.scale.setScalar(1 + (f.R - 1) * k); f.m.material.opacity = 0.9 * (1 - k);
      if (f.t <= 0) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); FX.splice(i, 1); }
    }
  }

  // ---------- Savaşçı derinliği: gadget, yıldız gücü, gear ----------
  const GADGETS = {
    heal: { n: 'Şifa Pati', d: 'Canını %35 yeniler', i: '💚', price: 1000 },
    speed: { n: 'Hız Pati', d: '4 saniye hızlanırsın', i: '⚡', price: 1000 },
    shield: { n: 'Kalkan Pati', d: '2,5 saniye hasar almazsın', i: '🛡️', price: 1000 }
  };
  const STARS = {
    claw: { n: 'Güç Pençesi', d: '+%10 hasar', i: '🐾', gold: 2000, gems: 5 },
    hide: { n: 'Demir Post', d: '+%10 can', i: '🧱', gold: 2000, gems: 5 },
    paw: { n: 'Hızlı Pati', d: '+%8 hız', i: '💨', gold: 2000, gems: 5 }
  };
  const GEARS = {
    dmg: { n: 'Hasar Dişlisi', d: 'Seviye başına +%5 hasar', i: '⚙️' },
    armor: { n: 'Zırh', d: 'Seviye başına +%6 can', i: '🦺' },
    speed: { n: 'Çeviklik', d: 'Seviye başına +%4 hız', i: '👟' },
    regen: { n: 'Şifa Kolyesi', d: 'Seviye başına saniyede %0,4 can', i: '📿' }
  };
  const build = k => (P.build[k] = P.build[k] || { gadget: null, star: null, gears: [] });
  function applyLoadout(f) {
    if (!f || f.isBoss) return;
    const b = build(f.breedKey);
    let hp = 1, atk = 1, spd = 1, regen = 0;
    if (b.star === 'claw' && P.have['s:claw']) atk *= 1.1;
    if (b.star === 'hide' && P.have['s:hide']) hp *= 1.1;
    if (b.star === 'paw' && P.have['s:paw']) spd *= 1.08;
    for (const g of (b.gears || [])) {
      const lv = P.gearLv[g] | 0; if (!lv) continue;
      if (g === 'dmg') atk *= 1 + 0.05 * lv;
      if (g === 'armor') hp *= 1 + 0.06 * lv;
      if (g === 'speed') spd *= 1 + 0.04 * lv;
      if (g === 'regen') regen += 0.004 * lv;
    }
    f.maxHp = Math.round(f.maxHp * hp); f.hp = f.maxHp;
    f.atk = Math.round(f.atk * atk); f.ab = Math.round(f.ab * atk);
    f.spd *= spd; f.regen = regen;
    f.gadget = b.gadget && P.have['g:' + b.gadget] ? b.gadget : null;
    f.gadgetUses = 3; f.gadgetCd = 0;
  }
  function useGadget(f) {
    if (!f || !f.alive || !f.gadget || f.gadgetUses <= 0 || f.gadgetCd > 0 || state !== 'playing') return;
    f.gadgetUses--; f.gadgetCd = 5;
    if (f.gadget === 'heal') f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.35);
    else if (f.gadget === 'speed') f.boost = Math.max(f.boost, 4);
    else if (f.gadget === 'shield') f.shield = Math.max(f.shield, 2.5);
    ringFx(f.pos.x, f.pos.z, 4, f.gadget === 'heal' ? 0x4cff7a : f.gadget === 'speed' ? 0xffe14a : 0x5fd7ff, 0.5);
  }
  function useSuper(f) {
    if (!f || !f.alive || (f.superCh || 0) < 100 || state !== 'playing' || f.stun > 0) return false;
    f.superCh = 0;
    const ab = f.ab;
    f.ab = Math.round(ab * 1.8); f.abCd = 0;
    castSkill(f);
    f.ab = ab; f.abCd = Math.max(f.abCd, 3);
    ringFx(f.pos.x, f.pos.z, 9, 0xffd23c, 0.8);
    return true;
  }

  // ---------- Çalılar (içinde saklanma) ----------
  const bushes = [];
  let bushMeshes = [];
  function clearBushes() { for (const m of bushMeshes) scene.remove(m); bushMeshes = []; bushes.length = 0; }
  function makeBushes(seed) {
    if (mode === 'boss' || mode === 'free' || mode === 'ball') return;
    const r = mulberry((seed | 0) + 4242), blades = [], cols = [0x2EC83A, 0x39DA45, 0x24B030];
    const N = mode === 'showdown' ? 22 : 34;
    let n = 0, t = 0;
    while (n < N && t < 3000) {
      t++;
      const x = (r() * 2 - 1) * BX * 0.8, z = (r() * 2 - 1) * BZ * 0.8;
      if (isBlocked(x, z, 2.2)) continue;
      bushes.push({ x, z, r: 3.2 }); n++;
      for (let k = 0; k < 26; k++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * 3.0;
        blades.push([x + Math.cos(a) * d, z + Math.sin(a) * d, 0.9 + r() * 0.8, cols[k % 3], r() * 6]);
      }
    }
    if (!blades.length) return;
    const im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.4, 1.7, 5), new THREE.MeshToonMaterial({ color: 0xffffff }), blades.length);
    const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), col = new THREE.Color();
    blades.forEach((b, i) => {
      eu.set(0, b[4], 0); qt.setFromEuler(eu);
      m4.compose(new THREE.Vector3(b[0], 0.85 * b[2], b[1]), qt, new THREE.Vector3(1, b[2], 1));
      im.setMatrixAt(i, m4); im.setColorAt(i, col.setHex(b[3]));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im); bushMeshes.push(im);
  }

  // ---------- Mod nesneleri ----------
  const MO = { ball: null, safes: [], walls: [], extra: [], zone: null, forced: false, place: 0 };
  let T = 0;
  for (let i = 0; i < 8; i++) TEAM['t' + i] = [0xffb347, 0x7ee081, 0xc08bff, 0xff7a7a, 0x5fd7ff, 0xffe14a, 0xff8ad8, 0xa0a0a0][i];

  function clearModeObjects() {
    if (MO.ball) scene.remove(MO.ball.mesh);
    MO.ball = null;
    for (const m of MO.extra) scene.remove(m);
    MO.extra = []; MO.walls = [];
    for (const s of MO.safes) { scene.remove(s.mesh); scene.remove(s.bar.g); }
    MO.safes = []; MO.zone = null; MO.forced = false; MO.place = 0;
  }
  function wipeObstacles() {
    for (const m of worldMeshes) scene.remove(m);
    worldMeshes = []; obstacles.length = 0; chests.length = 0; waterList.length = 0;
  }
  const rebuild = () => buildWorld(100 + (mapIndex | 0) * 37 + 5);
  function keepOnlyPlayer() {
    for (const f of fighters) if (f !== player) { scene.remove(f.view.g); scene.remove(f.bar.g); }
    fighters = [player];
  }
  function makeWalls() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 5, 1), mat); scene.add(m); MO.extra.push(m); MO.walls.push(m);
    }
    updateWalls();
  }
  function updateWalls() {
    const [a, b, c, d] = MO.walls; if (!a) return;
    a.position.set(0, 2.5, -BZ); a.scale.set(BX * 2 + 2, 1, 0.6);
    b.position.set(0, 2.5, BZ); b.scale.set(BX * 2 + 2, 1, 0.6);
    c.position.set(-BX, 2.5, 0); c.scale.set(0.6, 1, BZ * 2 + 2);
    d.position.set(BX, 2.5, 0); d.scale.set(0.6, 1, BZ * 2 + 2);
  }
  function finishMode(cls, text) {
    if (state !== 'playing') return;
    MO.forced = true; endMatch(text, cls);
  }

  // --- Hayatta Kalma ---
  function setupShowdown() {
    BX = 64; BZ = 48; remaining = 150;
    rebuild(); keepOnlyPlayer();
    const n = 8, place = (f, i) => {
      const a = i / n * Math.PI * 2;
      f.pos.set(Math.cos(a) * BX * 0.62, 0, Math.sin(a) * BZ * 0.62);
      f.spawn = f.pos.clone(); f.yaw = Math.atan2(-f.pos.x, -f.pos.z);
    };
    place(player, 0);
    const keys = Object.keys(BREEDS);
    for (let i = 1; i < n; i++) place(makeFighter('t' + i, false, 0, keys[Math.floor(Math.random() * keys.length)]), i);
    MO.zone = { t: 0 };
    makeWalls();
  }
  function showdownPlace() {
    if (player.alive) {
      const hp = player.hp / player.maxHp; let better = 0;
      for (const f of fighters) if (f !== player && f.alive && f.hp / f.maxHp > hp) better++;
      return 1 + better;
    }
    return 1 + fighters.filter(f => f !== player && (f.alive || (f.deadAt || 0) > (player.deadAt || 0))).length;
  }
  function updateShowdown(dt) {
    if (!MO.zone) return;
    MO.zone.t += dt;
    const k = Math.min(1, Math.max(0, (MO.zone.t - 25) / 90));
    BX = 64 + (14 - 64) * k; BZ = 48 + (11 - 48) * k;
    updateWalls();
    for (const f of fighters) if (!f.alive) f.respawn = 1e9;
    const alive = fighters.filter(f => f.alive);
    if (!player.alive) { const pl = showdownPlace(); MO.place = pl; finishMode(pl <= 3 ? 'draw' : 'lose', pl + '. SIRA'); }
    else if (alive.length <= 1) { MO.place = 1; finishMode('win', 'ZAFER!'); }
  }

  // --- Top Savaşı ---
  const SPOTS = { blue: [[-30, -9], [-30, 0], [-30, 9]], red: [[30, -9], [30, 0], [30, 9]] };
  function kickoff() {
    const b = MO.ball; if (!b) return;
    b.x = 0; b.z = 0; b.vx = 0; b.vz = 0;
    const idx = { blue: 0, red: 0 };
    for (const f of fighters) {
      const t = f.team === 'red' ? 'red' : 'blue', s = SPOTS[t][idx[t]++ % 3];
      f.pos.set(s[0], 0, s[1]); f.kv.x = 0; f.kv.z = 0; f.yaw = t === 'blue' ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  function setupBall() {
    BX = 62; BZ = 36; remaining = 120;
    rebuild(); wipeObstacles();
    const add = m => { scene.add(m); MO.extra.push(m); return m; };
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const line = add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, BZ * 2), white)); line.position.set(0, 0.04, 0);
    const circ = add(new THREE.Mesh(new THREE.RingGeometry(7, 7.3, 48), white)); circ.rotation.x = -Math.PI / 2; circ.position.y = 0.05;
    for (const s of [-1, 1]) {
      const net = add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.2, 12), new THREE.MeshBasicMaterial({ color: TEAM[s < 0 ? 'blue' : 'red'], transparent: true, opacity: 0.45 })));
      net.position.set(s * (BX - 1.2), 1.6, 0);
      for (const z of [-6, 6]) { const p = add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.6, 0.6), white)); p.position.set(s * (BX - 1.2), 1.8, z); }
    }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 14), toon(0xffffff));
    const spot = new THREE.Mesh(new THREE.SphereGeometry(1.12, 8, 6), toon(0x222222)); spot.scale.set(0.5, 0.5, 0.5); spot.position.set(0.7, 0.6, 0.5); mesh.add(spot);
    mesh.position.y = 1.1; scene.add(mesh);
    MO.ball = { mesh, x: 0, z: 0, vx: 0, vz: 0 };
    makeWalls(); kickoff();
  }
  function goal(team) {
    scores[team]++;
    toast(team === 'blue' ? '⚽ GOL! Mavi takım' : '⚽ GOL! Kırmızı takım', 1800);
    if (scores[team] >= 3) { finishMode(team === 'blue' ? 'win' : 'lose', team === 'blue' ? 'ZAFER!' : 'YENİLGİ'); return; }
    kickoff();
  }
  function updateBall(dt) {
    const b = MO.ball; if (!b) return;
    for (const f of fighters) {
      if (!f.alive) continue;
      const dx = b.x - f.pos.x, dz = b.z - f.pos.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d < 2.3) {
        const nx = dx / d, nz = dz / d, sp = Math.max(9, (f.vel || 0) * 1.5);
        b.vx += (nx * sp - b.vx) * Math.min(1, dt * 6); b.vz += (nz * sp - b.vz) * Math.min(1, dt * 6);
        b.x += nx * (2.3 - d); b.z += nz * (2.3 - d);
      }
    }
    b.x += b.vx * dt; b.z += b.vz * dt;
    const fr = Math.max(0, 1 - 0.9 * dt); b.vx *= fr; b.vz *= fr;
    if (Math.abs(b.z) > BZ - 1.2) { b.z = Math.sign(b.z) * (BZ - 1.2); b.vz *= -0.85; }
    if (Math.abs(b.x) > BX - 2.4) {
      if (Math.abs(b.z) < 6) { goal(b.x > 0 ? 'blue' : 'red'); return; }
      b.x = Math.sign(b.x) * (BX - 2.4); b.vx *= -0.85;
    }
    b.mesh.position.set(b.x, 1.1, b.z); b.mesh.rotation.x += b.vz * dt * 0.5; b.mesh.rotation.z -= b.vx * dt * 0.5;
  }

  // --- Kasa Soygunu ---
  function setupHeist() {
    BX = 70; BZ = 40; remaining = 150;
    rebuild();
    const mk = (team, sx) => {
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        if (Math.hypot(o.x - sx, o.z) < 9) { if (o.mesh) scene.remove(o.mesh); const ci = chests.indexOf(o); if (ci >= 0) chests.splice(ci, 1); obstacles.splice(i, 1); }
      }
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.4), toon(TEAM[team])); body.position.y = 1.4;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 3.5), toon(0xffd23c)); lock.position.y = 1.4;
      g.add(body, lock); g.position.set(sx, 0, 0); scene.add(g);
      const bar = makeBar(team, false); bar.g.scale.setScalar(2); scene.add(bar.g);
      MO.safes.push({ team, x: sx, z: 0, hp: 12000, max: 12000, mesh: g, bar });
      obstacles.push({ x: sx, z: 0, hw: 1.9, hd: 1.9, h: 0, top: 99, mesh: g, safe: true });
    };
    mk('blue', -(BX - 9)); mk('red', BX - 9);
    const idx = { blue: 0, red: 0 };
    for (const f of fighters) {
      const t = f.team === 'red' ? 'red' : 'blue', z = [-8, 0, 8][idx[t]++ % 3];
      f.pos.set(t === 'blue' ? -(BX - 18) : BX - 18, 0, z); f.spawn = f.pos.clone();
    }
    makeWalls();
  }
  function hitSafe(s, dmg) {
    if (s.hp <= 0) return;
    s.hp = Math.max(0, s.hp - dmg);
    if (s.hp <= 0) finishMode(s.team === 'blue' ? 'lose' : 'win', s.team === 'blue' ? 'KASAN YIKILDI' : 'ZAFER!');
  }
  function updateSafes() {
    for (const s of MO.safes) {
      s.bar.g.position.set(s.x, 4.6, 0); s.bar.g.lookAt(camera.position);
      const r = Math.max(0.001, s.hp / s.max); s.bar.fill.scale.x = r; s.bar.fill.position.x = -0.8 * (1 - r);
    }
  }

  // ---------- Fonksiyon sarmalayıcıları (ana oyunun fonksiyonlarına eklenti) ----------
  const _make = makeFighter, _attack = attack, _skill = castSkill, _damage = damage, _move = moveFighter;
  const _start = startMatch, _end = endMatch, _bw = buildWorld, _refresh = refreshBreedUI;

  window.makeFighter = function () {
    const f = _make.apply(this, arguments);
    f.ammo = 3; f.ammoT = 0; f.superCh = 0; f.revealT = 0; f.regen = 0; f.gadget = null; f.gadgetUses = 0; f.gadgetCd = 0; f.deadAt = 0;
    return f;
  };
  window.attack = function (f) {
    if (!f) return _attack(f);
    if (!f.isBoss && f.ammo !== undefined && f.ammo < 1) return;
    const before = f.atkCd;
    _attack(f);
    if (f.atkCd > before) {
      if (!f.isBoss) f.ammo = Math.max(0, (f.ammo || 0) - 1);
      f.superCh = Math.min(100, (f.superCh || 0) + 6);
      f.revealT = 1.3;
      if (mode === 'ball' && MO.ball) {
        const b = MO.ball, dx = b.x - f.pos.x, dz = b.z - f.pos.z, d = Math.hypot(dx, dz) || 1;
        if (d < 5) {
          let nx = Math.sin(f.yaw), nz = Math.cos(f.yaw);
          if (!f.isPlayer) { const gx = (f.team === 'blue' ? BX : -BX) - b.x, gz = -b.z * 0.6, gl = Math.hypot(gx, gz) || 1; nx = gx / gl; nz = gz / gl; }
          b.vx = nx * 30; b.vz = nz * 30;
        }
      }
      if (mode === 'heist') for (const s of MO.safes) if (s.team !== f.team && s.hp > 0 && Math.hypot(s.x - f.pos.x, s.z - f.pos.z) < 5.2) hitSafe(s, f.atk);
    }
  };
  window.castSkill = function (f) {
    if (!f) return _skill(f);
    const before = f.abCd;
    _skill(f);
    if (f.abCd > before) { f.superCh = Math.min(100, (f.superCh || 0) + 12); f.revealT = 1.3; }
  };
  window.damage = function (f, amt) {
    if (f && amt > 0) f.revealT = Math.max(f.revealT || 0, 1.0);
    return _damage.apply(this, arguments);
  };
  window.moveFighter = function (f, dt, ix, iz) {
    if (!f.isPlayer && f.alive && f.hypno <= 0) {
      if (mode === 'ball' && MO.ball) {
        const dx = MO.ball.x - f.pos.x, dz = MO.ball.z - f.pos.z, d = Math.hypot(dx, dz) || 1;
        ix = dx / d * 0.95; iz = dz / d * 0.95;
        if (d < 3.2 && Math.random() < dt * 4) attack(f);
      } else if (mode === 'heist' && MO.safes.length) {
        let near = 1e9;
        for (const e of fighters) if (e.alive && e.team !== f.team) near = Math.min(near, Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z));
        const s = MO.safes.find(x => x.team !== f.team && x.hp > 0);
        if (near > 13 && s) {
          const dx = s.x - f.pos.x, dz = s.z - f.pos.z, d = Math.hypot(dx, dz) || 1;
          if (d < 5) { ix = 0; iz = 0; attack(f); } else { ix = dx / d * 0.95; iz = dz / d * 0.95; }
        }
      }
    }
    return _move.call(this, f, dt, ix, iz);
  };
  window.buildWorld = function (seed) {
    clearBushes();
    const r = _bw.apply(this, arguments);
    try { makeBushes(seed); } catch (e) { console.error('[DogPlus]', e); }
    return r;
  };
  window.refreshBreedUI = function () {
    const r = _refresh.apply(this, arguments);
    showTrophy();
    return r;
  };
  window.startMatch = function (m) {
    const ev = m || selectedEvent || '3v3';
    try { clearModeObjects(); clearBushes(); if (EVENTS[ev]) applyMap(EVENTS[ev].map); } catch (e) { console.error('[DogPlus]', e); }
    _start(ev);
    try {
      if (player) applyLoadout(player);
      if (ev === 'showdown') setupShowdown(); else if (ev === 'ball') setupBall(); else if (ev === 'heist') setupHeist();
    } catch (e) { console.error('[DogPlus]', e); }
  };

  // ---------- Kupa hesabı, geçmiş, bitiş ----------
  const MODE_NAMES = { '3v3': 'Enerji Küpü', '1v1': 'Test', boss: 'Boss', free: 'Serbest', showdown: 'Hayatta Kalma', ball: 'Top Savaşı', heist: 'Kasa Soygunu' };
  function applyTrophies(m, c) {
    const bk = player ? player.breedKey : selectedBreed;
    if (m === 'free' || m === '1v1') return null;
    const bt = P.tro[bk] | 0;
    let d = 0;
    if (m === 'showdown') {
      const pl = MO.place || 8; d = [0, 10, 6, 3, 0, -2, -3, -4, -5][pl] || -5;
      if (d < 0) d = -Math.min(-d, Math.floor(bt / 50));
    } else if (c === 'win') d = m === 'boss' ? 10 : 8;
    else if (c === 'lose') d = -Math.min(m === 'boss' ? 3 : 6, Math.floor(bt / 50));
    P.tro[bk] = Math.max(0, bt + d); P.hi[bk] = Math.max(P.hi[bk] | 0, P.tro[bk]);
    P.games++; if (c === 'win') P.wins++;
    return d;
  }
  window.endMatch = function (winText, cls) {
    let t = winText, c = cls, delta = null, before = leagueOf(total()), m = mode, bk = player ? player.breedKey : selectedBreed;
    try {
      if (!MO.forced) {
        if ((m === 'showdown' || m === 'heist') && remaining > 0.5) { scores.blue = 0; scores.red = 0; return; }  // ana oyunun küp puanı bu modu bitirmesin
        if (m === 'showdown') { const pl = showdownPlace(); MO.place = pl; c = pl === 1 ? 'win' : pl <= 3 ? 'draw' : 'lose'; t = pl === 1 ? 'ZAFER!' : pl + '. SIRA'; }
        else if (m === 'heist' && MO.safes.length === 2) {
          const ra = MO.safes[0].hp / MO.safes[0].max, rb = MO.safes[1].hp / MO.safes[1].max;
          if (Math.abs(ra - rb) < 0.01) { c = 'draw'; t = 'BERABERE'; } else if (ra > rb) { c = 'win'; t = 'ZAFER!'; } else { c = 'lose'; t = 'YENİLGİ'; }
        }
      }
      MO.forced = false;
      delta = applyTrophies(m, c);
      P.log.unshift({ t: Date.now(), m, r: c, d: delta, br: bk, sc: scores.blue + '-' + scores.red, pl: m === 'showdown' ? MO.place : 0 });
      P.log = P.log.slice(0, 40); savePlus();
    } catch (e) { console.error('[DogPlus]', e); }
    _end(t, c);
    try {
      const et = q('endText');
      if (et) {
        if (m === 'showdown') et.textContent = MO.place + '. sıra (8 savaşçı)';
        else if (m === 'heist' && MO.safes.length === 2) et.textContent = 'Kasa canları: Mavi ' + Math.round(MO.safes[0].hp / MO.safes[0].max * 100) + '% - Kırmızı ' + Math.round(MO.safes[1].hp / MO.safes[1].max * 100) + '%';
        else if (m === 'ball') et.textContent = 'Mavi ' + scores.blue + ' - ' + scores.red + ' Kırmızı (goller)';
        if (delta !== null) et.textContent += '  ·  🏆 ' + (delta >= 0 ? '+' : '') + delta;
      }
      showTrophy();
      const after = leagueOf(total());
      if (after !== before) toast(LEAGUES.indexOf(after) > LEAGUES.indexOf(before) ? 'Lig yükseldin: ' + after.i + ' ' + after.n + '!' : 'Lig düştü: ' + after.i + ' ' + after.n, 4500);
      submitScore();
    } catch (e) { console.error('[DogPlus]', e); }
  };

  // ---------- Sunucu: sıralama, kulüp, arkadaş ----------
  const OFFLINE = 'Sunucuya ulaşılamadı. Bu özellik için oyunu DogGame sunucusundan aç (node server.js).';
  async function api(path, opt) {
    const r = await fetch('/api/plus/' + path, opt);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || OFFLINE);
    return j;
  }
  const post = (p, b) => api(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tag: P.tag, name: myName() }, b)) });
  let lastSubmit = 0;
  function submitScore() {
    if (Date.now() - lastSubmit < 5000) return;
    lastSubmit = Date.now();
    post('score', { trophies: total() }).catch(() => {});
  }

  // ---------- Profil / Hub paneli ----------
  const TABS = [['profile', '👤 Profil'], ['log', '📊 Geçmiş'], ['lb', '🏆 Sıralama'], ['club', '🛡️ Kulüp'], ['friends', '👥 Arkadaş'], ['build', '🔧 Yetenek']];
  let tab = 'profile';
  const row = (t, d, btn) => '<div class="hrow"><div><b>' + t + '</b><br><small>' + d + '</small></div>' + (btn || '') + '</div>';
  const ago = ts => { const m = Math.floor((Date.now() - ts) / 60000); return m < 1 ? 'şimdi' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.floor(m / 60) + ' sa önce' : Math.floor(m / 1440) + ' gün önce'; };

  function renderHub() {
    q('hubTabs').innerHTML = TABS.map(([id, n]) => '<button class="htab' + (id === tab ? ' on' : '') + '" data-tab="' + id + '">' + n + '</button>').join('');
    const body = q('hubBody');
    if (tab === 'profile') tabProfile(body);
    else if (tab === 'log') tabLog(body);
    else if (tab === 'lb') tabLb(body);
    else if (tab === 'club') tabClub(body);
    else if (tab === 'friends') tabFriends(body);
    else tabBuild(body);
  }
  function tabProfile(b) {
    const t = total(), L = leagueOf(t), nx = LEAGUES[LEAGUES.indexOf(L) + 1];
    const top = Object.keys(P.tro).filter(k => BREEDS[k]).sort((a, c) => P.tro[c] - P.tro[a]).slice(0, 8);
    b.innerHTML = '<h3>' + esc(myName()) + '</h3>' +
      '<p>Etiket: <b class="tagBox">' + esc(P.tag) + '</b> <button class="hb" data-a="copy">Kopyala</button></p>' +
      '<p>' + L.i + ' <b>' + L.n + ' Ligi</b> · 🏆 ' + t + (nx ? ' · sonraki lig: ' + (nx.min - t) + ' kupa' : '') + '</p>' +
      '<p>Maç: ' + P.games + ' · Galibiyet: ' + P.wins + ' · Oran: ' + (P.games ? Math.round(P.wins / P.games * 100) : 0) + '%</p>' +
      '<h4>En iyi savaşçıların</h4>' + (top.length ? top.map(k => row(esc(BREEDS[k].name), 'En yüksek: ' + (P.hi[k] | 0), '<b>🏆 ' + P.tro[k] + '</b>')).join('') : '<p>Henüz kupa yok. Maç oyna!</p>') +
      '<p><small>Sezon: ' + esc(P.season) + ' · Her ay sonunda 500 üstü kupalar yarıya iner ve lig ödülü verilir.</small></p>';
  }
  function tabLog(b) {
    b.innerHTML = '<h3>Maç geçmişi</h3>' + (P.log.length ? P.log.map(e => {
      const col = e.r === 'win' ? '#7CFF3B' : e.r === 'lose' ? '#ff7a7a' : '#ffd23c';
      const res = e.r === 'win' ? 'Zafer' : e.r === 'lose' ? 'Yenilgi' : 'Beraberlik';
      return row('<span style="color:' + col + '">' + res + '</span> · ' + esc(MODE_NAMES[e.m] || e.m), esc((BREEDS[e.br] || {}).name || e.br) + ' · ' + (e.pl ? e.pl + '. sıra' : e.sc) + ' · ' + ago(e.t), '<b>' + (e.d === null || e.d === undefined ? '—' : '🏆 ' + (e.d >= 0 ? '+' : '') + e.d) + '</b>');
    }).join('') : '<p>Henüz maç yok.</p>');
  }
  async function tabLb(b) {
    b.innerHTML = '<h3>Sıralama</h3><p>Yükleniyor…</p>';
    submitScore();
    try {
      const j = await api('leaderboard');
      b.innerHTML = '<h3>🏆 En iyi oyuncular</h3>' + (j.list.length ? j.list.map(p => row('#' + p.rank + ' ' + esc(p.name) + (p.tag === P.tag ? ' (sen)' : ''), esc(p.tag) + (p.club ? ' · 🛡️ ' + esc(p.club) : ''), '<b>🏆 ' + p.trophies + '</b>')).join('') : '<p>Henüz sıralama yok.</p>');
    } catch (e) {
      b.innerHTML = '<h3>Sıralama</h3><p>' + esc(e.message) + '</p><h4>Senin savaşçıların</h4>' +
        Object.keys(P.tro).filter(k => BREEDS[k]).sort((a, c) => P.tro[c] - P.tro[a]).map((k, i) => row('#' + (i + 1) + ' ' + esc(BREEDS[k].name), '', '<b>🏆 ' + P.tro[k] + '</b>')).join('');
    }
  }
  async function tabClub(b) {
    b.innerHTML = '<h3>Kulüp</h3><p>Yükleniyor…</p>';
    try {
      submitScore();
      if (P.club) {
        let c = null;
        try { c = await api('club?id=' + encodeURIComponent(P.club)); } catch (e) { P.club = null; savePlus(); }
        if (c) {
          b.innerHTML = '<h3>🛡️ ' + esc(c.name) + '</h3><p>' + esc(c.desc || '') + '</p><p>Üye: ' + c.count + '/30 · Toplam 🏆 ' + c.trophies + ' · Giriş: ' + c.req + ' kupa</p>' +
            c.members.map((m, i) => row('#' + (i + 1) + ' ' + esc(m.name) + (m.tag === P.tag ? ' (sen)' : ''), esc(m.role) + ' · ' + esc(m.tag), '<b>🏆 ' + m.trophies + '</b>')).join('') +
            '<button class="hb buy" data-a="leave">Kulüpten ayrıl</button>';
          return;
        }
      }
      const j = await api('clubs');
      b.innerHTML = '<h3>Kulüp kur</h3><div class="hform"><input id="cName" maxlength="20" placeholder="Kulüp adı"><input id="cDesc" maxlength="60" placeholder="Açıklama"><input id="cReq" type="number" min="0" max="5000" placeholder="Gereken kupa (0)"><button class="hb buy" data-a="create">Kur</button></div>' +
        '<h3>Kulüplere katıl</h3>' + (j.list.length ? j.list.map(c => row('🛡️ ' + esc(c.name), esc(c.desc || '') + ' · ' + c.count + '/30 üye · giriş ' + c.req + ' kupa', '<button class="hb" data-a="join" data-id="' + esc(c.id) + '">Katıl</button>')).join('') : '<p>Henüz kulüp yok.</p>');
    } catch (e) { b.innerHTML = '<h3>Kulüp</h3><p>' + esc(e.message) + '</p>'; }
  }
  async function tabFriends(b) {
    b.innerHTML = '<h3>Arkadaşlar</h3><div class="hform"><input id="fTag" maxlength="12" placeholder="Arkadaş etiketi (#ABC12345)"><button class="hb buy" data-a="addf">Ekle</button></div><div id="fList"><p>Yükleniyor…</p></div>';
    const list = q('fList');
    if (!P.friends.length) { list.innerHTML = '<p>Henüz arkadaşın yok. Etiketini paylaş: <b>' + esc(P.tag) + '</b></p>'; return; }
    const out = [];
    for (const tg of P.friends) {
      try { const p = await api('player?tag=' + encodeURIComponent(tg)); out.push(row(esc(p.name), esc(tg) + (p.club ? ' · 🛡️ ' + esc(p.club) : ''), '<b>🏆 ' + p.trophies + '</b> <button class="hb buy" data-a="delf" data-id="' + esc(tg) + '">Sil</button>')); }
      catch (e) { out.push(row(esc(tg), 'Bilgi alınamadı', '<button class="hb buy" data-a="delf" data-id="' + esc(tg) + '">Sil</button>')); }
    }
    list.innerHTML = out.join('');
  }
  function tabBuild(b) {
    const k = selectedBreed, br = BREEDS[k], bd = build(k);
    let h = '<h3>' + esc(br.name) + ' — Yetenekler</h3><p><small>Menüde seçili savaşçı için. Maçta: ⭐ Süper (E), 🔧 Gadget (Q).</small></p><h4>🔧 Gadget (maçta 3 kullanım)</h4>';
    for (const id in GADGETS) {
      const g = GADGETS[id], own = P.have['g:' + id];
      h += row(g.i + ' ' + g.n, g.d, own ? '<button class="hb' + (bd.gadget === id ? ' on' : '') + '" data-a="gdg" data-id="' + id + '">' + (bd.gadget === id ? 'Takılı ✓' : 'Tak') + '</button>' : '<button class="hb buy" data-a="buyg" data-id="' + id + '">' + g.price + ' 🐾</button>');
    }
    h += '<h4>⭐ Yıldız gücü</h4>';
    for (const id in STARS) {
      const s = STARS[id], own = P.have['s:' + id];
      h += row(s.i + ' ' + s.n, s.d, own ? '<button class="hb' + (bd.star === id ? ' on' : '') + '" data-a="star" data-id="' + id + '">' + (bd.star === id ? 'Takılı ✓' : 'Tak') + '</button>' : '<button class="hb buy" data-a="buys" data-id="' + id + '">' + s.gold + ' 🐾 + ' + s.gems + ' 💎</button>');
    }
    h += '<h4>⚙️ Gear (en fazla 2 tane tak, seviye 3\'e kadar)</h4>';
    for (const id in GEARS) {
      const g = GEARS[id], lv = P.gearLv[id] | 0, eq = (bd.gears || []).includes(id);
      h += row(g.i + ' ' + g.n + ' (Sv ' + lv + '/3)', g.d,
        (lv < 3 ? '<button class="hb buy" data-a="upg" data-id="' + id + '">' + (500 * (lv + 1)) + ' 🐾</button> ' : '') + (lv ? '<button class="hb' + (eq ? ' on' : '') + '" data-a="gear" data-id="' + id + '">' + (eq ? 'Takılı ✓' : 'Tak') + '</button>' : ''));
    }
    b.innerHTML = h;
  }
  async function hubAction(a, id) {
    const k = selectedBreed, bd = build(k);
    const pay = (gold, gems) => {
      if (save.gold < gold || save.gems < (gems || 0)) { toast('Yeterli altın/elmas yok'); return false; }
      save.gold -= gold; save.gems -= (gems || 0); persist(); updateWallet(); return true;
    };
    try {
      if (a === 'copy') { try { await navigator.clipboard.writeText(P.tag); toast('Etiket kopyalandı'); } catch (e) { toast(P.tag); } return; }
      if (a === 'buyg') { if (pay(GADGETS[id].price, 0)) { P.have['g:' + id] = true; bd.gadget = id; } }
      else if (a === 'gdg') bd.gadget = id;
      else if (a === 'buys') { if (pay(STARS[id].gold, STARS[id].gems)) { P.have['s:' + id] = true; bd.star = id; } }
      else if (a === 'star') bd.star = bd.star === id ? null : id;
      else if (a === 'upg') { const lv = P.gearLv[id] | 0; if (lv < 3 && pay(500 * (lv + 1), 0)) { P.gearLv[id] = lv + 1; } }
      else if (a === 'gear') {
        bd.gears = bd.gears || [];
        if (bd.gears.includes(id)) bd.gears = bd.gears.filter(x => x !== id);
        else { if (bd.gears.length >= 2) bd.gears.shift(); bd.gears.push(id); }
      }
      else if (a === 'create') {
        const j = await post('club/create', { clubName: q('cName').value, desc: q('cDesc').value, req: q('cReq').value });
        P.club = j.id; toast('Kulüp kuruldu!');
      } else if (a === 'join') { const j = await post('club/join', { id }); P.club = j.id; toast('Kulübe katıldın!'); }
      else if (a === 'leave') { await post('club/leave', {}); P.club = null; }
      else if (a === 'addf') {
        const tg = (q('fTag').value || '').trim().toUpperCase();
        if (tg === P.tag) { toast('Bu senin etiketin'); return; }
        if (P.friends.includes(tg)) { toast('Zaten ekli'); return; }
        await api('player?tag=' + encodeURIComponent(tg));
        P.friends.push(tg);
      } else if (a === 'delf') P.friends = P.friends.filter(x => x !== id);
    } catch (e) { toast(e.message || 'Hata'); }
    savePlus(); renderHub();
  }

  // ---------- Arayüz: düğmeler, HUD, stil ----------
  function buildUi() {
    const css = document.createElement('style');
    css.textContent = `
#btnSuper,#btnGadget{position:fixed;z-index:10;border-radius:50%;border:4px solid #0a1230;color:#fff;cursor:pointer;display:none;font-family:inherit}
#btnSuper{right:30px;bottom:150px;width:64px;height:64px;font-size:28px;--p:0;background:conic-gradient(#ffd23c calc(var(--p)*1%),#26427e 0)}
#btnSuper.ready{box-shadow:0 0 18px 6px #ffd23c;animation:plusPulse .8s infinite alternate}
#btnGadget{right:128px;bottom:106px;width:56px;height:56px;font-size:20px;background:radial-gradient(circle,#26427e,#0f1f50)}
#ammoBar{position:fixed;right:20px;bottom:134px;width:96px;height:10px;display:none;gap:4px;z-index:10}
#ammoBar i{flex:1;border-radius:4px;background:#222;border:2px solid #0a1230;opacity:.5}
#ammoBar i.on{background:#ffb338;opacity:1}
@keyframes plusPulse{to{transform:scale(1.1)}}
#plusToast{position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:60;background:rgba(10,18,48,.95);border:3px solid #0a1230;color:#fff;padding:8px 16px;border-radius:12px;font-size:16px;display:none;max-width:90vw;text-align:center}
#plusHub .panel{width:min(640px,96vw)}
#hubTabs{display:flex;gap:6px;overflow-x:auto;margin-bottom:8px;padding-bottom:4px}
.htab{flex:none;padding:8px 12px;border:3px solid #0a1230;border-radius:10px;background:#26427e;color:#fff;cursor:pointer;font-family:inherit}
.htab.on{background:#ffd23c;color:#000}
#hubBody{text-align:left;max-height:58vh;overflow:auto}
#hubBody h3,#hubBody h4{margin:8px 0 4px}
.hrow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.15);font-size:14px}
.hrow small{color:#cfe0ff}
.hb{padding:6px 10px;border:2px solid #0a1230;border-radius:8px;background:#4400FF;color:#fff;cursor:pointer;font-family:inherit;white-space:nowrap}
.hb.buy{background:#FFCC00;color:#000}.hb.on{background:#35d84a}
.hform{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
.hform input{flex:1;min-width:110px;padding:8px;border:3px solid #0a1230;border-radius:10px;font-family:inherit}
.tagBox{background:#0c1740;padding:2px 8px;border-radius:8px;letter-spacing:2px}
#evPanel{flex-wrap:wrap;max-width:min(96vw,900px)}
#menu .evCard{width:min(44vw,200px)}
#menu .evCard.c3{background:linear-gradient(#b04aff,#4a1090)}
#menu .evCard.c4{background:linear-gradient(#35d84a,#14702a)}
#menu .evCard.c5{background:linear-gradient(#ffcf4a,#a86a10)}
#menu .evCard .evT{color:#ffe9a8;font-size:12px}
`;
    document.head.appendChild(css);
    const mkBtn = (id, txt, fn) => { const b = document.createElement('button'); b.id = id; b.className = 'btn'; b.textContent = txt; b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }); document.body.appendChild(b); return b; };
    mkBtn('btnSuper', '⭐', () => useSuper(player));
    mkBtn('btnGadget', '🔧', () => useGadget(player));
    const ammo = document.createElement('div'); ammo.id = 'ammoBar'; ammo.innerHTML = '<i></i><i></i><i></i>'; document.body.appendChild(ammo);
    window.addEventListener('keydown', e => { if (e.code === 'KeyE') useSuper(player); if (e.code === 'KeyQ') useGadget(player); });

    // Profil düğmesi + panel
    const hubBtn = document.createElement('button');
    hubBtn.className = 'mode sb'; hubBtn.id = 'hubBtn'; hubBtn.innerHTML = '🏆<br>Profil';
    const sideL = document.querySelector('#menu .sideL'); if (sideL) sideL.appendChild(hubBtn);
    const hub = document.createElement('div');
    hub.id = 'plusHub'; hub.className = 'panel-wrap hidden';
    hub.innerHTML = '<div class="panel"><div id="hubTabs"></div><div id="hubBody"></div><button class="wideBtn" id="hubClose" style="background:#5577AA">Kapat</button></div>';
    document.body.appendChild(hub);
    hubBtn.addEventListener('click', () => { hub.classList.remove('hidden'); renderHub(); });
    q('hubClose').addEventListener('click', () => hub.classList.add('hidden'));
    q('hubTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderHub(); } });
    q('hubBody').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) hubAction(b.dataset.a, b.dataset.id); });
    q('evBtn').addEventListener('click', renderEvents);
  }
  function hud() {
    const show = state === 'playing' && player && mode !== 'free' && !document.body.classList.contains('riding');
    const sb = q('btnSuper'), gb = q('btnGadget'), am = q('ammoBar');
    if (!sb) return;
    sb.style.display = gb.style.display = show ? 'block' : 'none';
    am.style.display = show ? 'flex' : 'none';
    if (!show) return;
    sb.style.setProperty('--p', Math.round(player.superCh || 0));
    sb.classList.toggle('ready', (player.superCh || 0) >= 100);
    gb.textContent = player.gadget ? GADGETS[player.gadget].i + (player.gadgetUses || 0) : '—';
    gb.style.opacity = player.gadget && player.gadgetUses > 0 && !(player.gadgetCd > 0) ? 1 : 0.45;
    const pips = am.children;
    for (let i = 0; i < 3; i++) {
      pips[i].className = i < player.ammo ? 'on' : '';
      pips[i].style.opacity = i === player.ammo ? 0.35 + 0.65 * Math.min(1, (player.ammoT || 0) / 1.3) : '';
    }
  }

  // ---------- Ana döngü (eklenti) ----------
  function frame(dt) {
    updFx(dt); hud();
    if (state !== 'playing' || !player) return;
    for (const f of fighters) {
      if (!f.alive) { if (!f.deadAt) f.deadAt = T; continue; }
      f.deadAt = 0;
      if (!f.isBoss && f.ammo < 3) { f.ammoT = (f.ammoT || 0) + dt; if (f.ammoT >= 1.3) { f.ammo++; f.ammoT = 0; } }
      f.superCh = Math.min(100, (f.superCh || 0) + dt * 4);
      if (f.regen) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * f.regen * dt);
      if (f.gadgetCd > 0) f.gadgetCd -= dt;
      if (!f.isPlayer && !f.isBoss && f.superCh >= 100 && f.hypno <= 0 && Math.random() < dt * 1.5) {
        for (const e of fighters) if (e.alive && e.team !== f.team && Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < 10) { useSuper(f); break; }
      }
      if (f.revealT > 0) f.revealT -= dt;
      if (bushes.length && !f.isBoss && f.revealT <= 0) {
        let inB = false;
        for (const b of bushes) if (Math.hypot(f.pos.x - b.x, f.pos.z - b.z) < b.r) { inB = true; break; }
        if (inB) {
          let near = false;
          for (const e of fighters) if (e.alive && e.team !== f.team && Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < 4.5) { near = true; break; }
          if (!near) f.invis = Math.max(f.invis, 0.3);
        }
      }
    }
    if (mode === 'showdown') updateShowdown(dt);
    else if (mode === 'ball') updateBall(dt);
    else if (mode === 'heist') {
      updateSafes();
      if (MO.safes.length === 2) {
        const [a, b] = MO.safes;
        if (a.hp <= 0) finishMode('lose', 'KASAN YIKILDI'); else if (b.hp <= 0) finishMode('win', 'ZAFER!');
      }
    }
  }
  let last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    try { frame(dt); } catch (e) { console.error('[DogPlus]', e); }
  }

  // ---------- Başlat ----------
  buildUi();
  checkSeason();
  try { const se = localStorage.getItem('doggame_event'); if (se && EVENTS[se]) selectedEvent = se; } catch (e) {}
  renderEvents(); applyEventUI(); showTrophy();
  setInterval(() => { const p = q('evPanel'); if (p && !p.classList.contains('hidden')) renderEvents(); }, 20000);
  setTimeout(submitScore, 1500);
  requestAnimationFrame(tick);
  window.DogPlus = { P, total, leagueOf, activeEvents };
})();
