import * as THREE from '../vendor/three.module.min.js';

const MAT = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...extra });

const C = {
  mudWall: 0xb98d5e, mudDark: 0x9a7146, stone: 0x8f8578,
  wood: 0x6e4a26, woodDark: 0x54371c,
  palmTrunk: 0x8a6639, palmLeaf: 0x4c8a3f, teal: 0x1f6f6b,
  clay: 0xb56432,
};

export class World {
  constructor(scene, quality) {
    this.scene = scene;
    this.colliders = [];
    this.interactables = [];
    this.lampLights = [];
    this.spiceSack = null;
    this.lastQuality = quality;

    this._setupSky();
    this._setupGround();
    this._buildVillage();
    this._buildPlayerHouse();
    this._buildMarket();
    this._buildPalms();
    this._buildProps();
    this._buildDunes();
  }

  // ---------- الأرض والسماء ----------
  groundHeight(x, z) {
    const r = Math.hypot(x, z);
    const dunes = 1.6 * Math.sin(x * 0.045) * Math.cos(z * 0.05)
      + 0.9 * Math.sin(x * 0.11 + 1.7) * Math.cos(z * 0.09 + 0.6);
    const flat = THREE.MathUtils.smoothstep(r, 34, 50);
    return dunes * flat;
  }

  _setupSky() {
    this.scene.fog = new THREE.FogExp2(0xd9b877, 0.008);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x8a6a3f, 0.7);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d0, 1.1);
    this.sun.castShadow = true;
    this.sun.shadow.camera.left = -45;
    this.sun.shadow.camera.right = 45;
    this.sun.shadow.camera.top = 45;
    this.sun.shadow.camera.bottom = -45;
    this.sun.shadow.camera.far = 160;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    const starGeo = new THREE.BufferGeometry();
    const positions = [];
    for (let i = 0; i < 350; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(180);
      if (v.y < 10) v.y = Math.abs(v.y) + 10;
      positions.push(v.x, v.y, v.z);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.7, transparent: true, opacity: 0 }));
    this.scene.add(this.stars);

    this.moon = new THREE.DirectionalLight(0x8fa8d8, 0);
    this.scene.add(this.moon);
  }

  _setupGround() {
    const size = 300, seg = 72;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const sand = new THREE.Color(0xd9b877);
    const grass = new THREE.Color(0x6f9d4f);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.groundHeight(x, z));
      const r = Math.hypot(x + 14, z - 14);
      tmp.copy(sand).lerp(grass, THREE.MathUtils.clamp(1 - r / 12, 0, 0.75));
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  addCollider(obj, tall = 3) {
    const box = new THREE.Box3().setFromObject(obj);
    if (!isFinite(box.min.x)) return;
    this.colliders.push({
      minX: box.min.x, maxX: box.max.x,
      minZ: box.min.z, maxZ: box.max.z,
      minY: box.min.y,
      maxY: Math.max(box.max.y, tall),
    });
  }

  addInteractable(def) {
    this.interactables.push(def);
    return def;
  }

  placeHouse(house, x, z, rot) {
    house.position.set(x, 0, z);
    house.rotation.y = rot;
    this.scene.add(house);
    house.updateMatrixWorld(true);
    house.traverse((o) => { if (o.userData.solid) this.addCollider(o); });
    return house;
  }

  // ---------- بيت عام ----------
  makeHouse({ w = 6, d = 5, h = 2.8, enterable = false }) {
    const g = new THREE.Group();
    const t = 0.26;
    const wallMat = MAT(C.mudWall);
    const mk = (bw, bh, bd, x, y, z, color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), color ? MAT(color) : wallMat);
      m.position.set(x, y, z);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.solid = true;
      g.add(m);
      return m;
    };

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), MAT(C.stone));
    floor.position.y = 0.08;
    floor.receiveShadow = true;
    g.add(floor);

    // الجدران — الباب في جهة +Z
    const doorW = 1.35;
    const segW = (w - doorW) / 2;
    mk(segW, h, t, -(doorW / 2 + segW / 2), h / 2, d / 2);
    mk(segW, h, t, (doorW / 2 + segW / 2), h / 2, d / 2);
    mk(doorW, h - 2.15, t, 0, 2.15 + (h - 2.15) / 2, d / 2);
    mk(w, h, t, 0, h / 2, -d / 2);
    mk(t, h, d, -w / 2, h / 2, 0);
    mk(t, h, d, w / 2, h / 2, 0);

    const roof = mk(w + 0.5, 0.22, d + 0.5, 0, h + 0.11, 0, C.mudDark);
    roof.userData.solid = false; // السقف لا يمنع الحركة

    for (const wx of [-w / 2 + 1, w / 2 - 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.9), MAT(0x27333f));
      win.position.set(wx, 1.7, 0);
      g.add(win);
    }

    const postMat = MAT(C.wood);
    for (const px of [-doorW / 2 - 0.06, doorW / 2 + 0.06]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.34), postMat);
      post.position.set(px, 1.1, d / 2);
      g.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, 0.14, 0.4), postMat);
    lintel.position.set(0, 2.24, d / 2);
    g.add(lintel);

    for (const [px, pz, s] of [[w / 2 + 0.5, d / 2 - 0.4, 1], [w / 2 + 0.7, d / 2 + 0.3, 0.7]]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.3 * s, 0.5 * s, 8), MAT(C.clay));
      pot.position.set(px, 0.25 * s, pz);
      pot.castShadow = true;
      pot.userData.solid = true;
      g.add(pot);
    }

    if (enterable) this._furnishInterior(g, w, d);
    return g;
  }

  _furnishInterior(g, w, d) {
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.03, 20), MAT(0x8e3b3b));
    rug.position.set(0, 0.18, 0.4);
    g.add(rug);

    const bed = new THREE.Group();
    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 2.0), MAT(C.wood));
    bedBase.position.y = 0.3;
    bed.add(bedBase);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 1.9), MAT(0xd8c27a));
    mattress.position.y = 0.55;
    bed.add(mattress);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.35), MAT(0xe8dcc0));
    pillow.position.set(0, 0.66, -0.7);
    bed.add(pillow);
    bed.position.set(-w / 2 + 0.85, 0.16, -d / 2 + 1.2);
    bed.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    bed.userData.solid = true;
    g.add(bed);
    this.bedGroup = bed;

    const table = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 10), MAT(C.wood));
    top.position.y = 0.55;
    table.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.55, 8), MAT(C.woodDark));
    leg.position.y = 0.27;
    table.add(leg);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), MAT(C.clay));
    teapot.position.set(0.15, 0.68, 0);
    table.add(teapot);
    table.position.set(w / 2 - 0.9, 0.16, -d / 2 + 0.9);
    table.userData.solid = true;
    g.add(table);

    const chest = new THREE.Group();
    const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.45), MAT(C.woodDark));
    chestBody.position.y = 0.28;
    chest.add(chestBody);
    const chestLid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.47), MAT(C.wood));
    chestLid.position.y = 0.54;
    chest.add(chestLid);
    chest.position.set(w / 2 - 0.7, 0.16, d / 2 - 1.0);
    chest.userData.solid = true;
    g.add(chest);

    const lampLight = new THREE.PointLight(0xffb454, 0, 7);
    lampLight.position.set(0, 2.2, 0);
    g.add(lampLight);
    this.lampLights.push(lampLight);
    const lampMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.3, 8), MAT(0x3a2c18));
    lampMesh.position.set(0, 2.35, 0);
    g.add(lampMesh);
  }

  _buildPlayerHouse() {
    const house = this.makeHouse({ enterable: true });
    this.placeHouse(house, -13, -7, Math.PI / 2);
    this.playerHouse = house;

    this.addInteractable({
      id: 'bed',
      position: () => new THREE.Vector3(-14.3, 0.6, -4.9),
      radius: 1.9,
      label: 'نم حتى الصباح',
      onInteract: (game) => game.sleepUntilMorning(),
    });
    this.addInteractable({
      id: 'chest',
      position: () => new THREE.Vector3(-11.5, 0.6, -9.3),
      radius: 1.7,
      label: 'افتح الصندوق',
      when: (st) => !st.flags.chestOpened,
      onInteract: (game) => {
        game.state.flags.chestOpened = true;
        game.addCoins(10);
        game.toast('وجدت ١٠ عملات في صندوق العائلة!');
        game.audio.sfx('pickup');
      },
    });
  }

  _buildVillage() {
    const spots = [
      { x: 12, z: -9, rot: Math.PI / 2 },
      { x: -2, z: -16, rot: 0 },
      { x: 15, z: 5, rot: Math.PI },
      { x: -16, z: 8, rot: -Math.PI / 2 },
    ];
    for (const s of spots) {
      this.placeHouse(this.makeHouse({ w: 5.5, d: 4.5 }), s.x, s.z, s.rot);
    }

    // البئر في مركز الساحة
    const well = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 12, 1, true), MAT(C.stone));
    ring.position.y = 0.45;
    ring.castShadow = true;
    well.add(ring);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.95, 12), MAT(0x2e6f8e));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.55;
    well.add(water);
    for (const px of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), MAT(C.woodDark));
      post.position.set(px, 1.2, 0);
      well.add(post);
    }
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), MAT(C.woodDark));
    cross.rotation.z = Math.PI / 2;
    cross.position.y = 2.3;
    well.add(cross);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8), MAT(C.woodDark));
    bucket.position.y = 1.7;
    well.add(bucket);
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 6), MAT(C.mudDark));
    roofCone.position.y = 2.75;
    roofCone.castShadow = true;
    well.add(roofCone);
    well.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(well);
    well.updateMatrixWorld(true);
    this.addCollider(well);

    this.addInteractable({
      id: 'well',
      position: () => new THREE.Vector3(0, 1, 0),
      radius: 2.7,
      label: 'اشرب من البئر',
      onInteract: (game) => {
        game.state.energy = Math.min(100, game.state.energy + 20);
        game.toast('ماء بارد ومنعش! استعدت بعض طاقتك');
        game.audio.sfx('pickup');
      },
    });

    this._makeLampPost(-5, 5);
    this._makeLampPost(6, -3);
    this._makeLampPost(-4, -11);
  }

  _makeLampPost(x, z) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6), MAT(C.woodDark));
    post.position.y = 1.3;
    post.castShadow = true;
    g.add(post);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), MAT(0xffd9a0));
    glass.position.y = 2.7;
    g.add(glass);
    const light = new THREE.PointLight(0xffb454, 0, 9);
    light.position.y = 2.7;
    g.add(light);
    this.lampLights.push(light);
    g.position.set(x, 0, z);
    this.scene.add(g);
    g.updateMatrixWorld(true);
    this.addCollider(g, 0.4);
  }

  _buildMarket() {
    // ركنة سميرة
    const stall = new THREE.Group();
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.1), MAT(C.wood));
    table.position.y = 0.85;
    stall.add(table);
    for (const [lx, lz] of [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), MAT(C.woodDark));
      leg.position.set(lx, 0.42, lz);
      stall.add(leg);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 1.6), MAT(C.teal));
    canopy.position.y = 2.2;
    canopy.rotation.x = 0.12;
    stall.add(canopy);
    for (const px of [-1.4, 1.4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), MAT(C.woodDark));
      pole.position.set(px, 1.1, -0.6);
      stall.add(pole);
    }
    const goods = [[0xb56232, -0.9], [0xc9a227, -0.3], [0x8e3b3b, 0.35], [0x4c8a3f, 0.95]];
    for (const [col, gx] of goods) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.14, 8), MAT(col));
      bowl.position.set(gx, 0.99, 0.1);
      stall.add(bowl);
    }
    stall.position.set(-4.5, 0, 7.5);
    stall.rotation.y = Math.PI;
    stall.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(stall);
    stall.updateMatrixWorld(true);
    this.addCollider(stall, 1.2);

    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), MAT(0x9c4a3a));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-4.5, 0.02, 9.3);
    this.scene.add(rug);

    // ورشة أبو يوسف
    const work = new THREE.Group();
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.9), MAT(C.wood));
    bench.position.y = 0.8;
    work.add(bench);
    for (const [lx, lz] of [[-1, -0.35], [1, -0.35], [-1, 0.35], [1, 0.35]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), MAT(C.woodDark));
      leg.position.set(lx, 0.4, lz);
      work.add(leg);
    }
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 8), MAT(C.palmTrunk));
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 1.0, 0);
    work.add(log);
    work.position.set(6.5, 0, 3);
    work.rotation.y = -0.5;
    work.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(work);
    work.updateMatrixWorld(true);
    this.addCollider(work, 1.2);

    // دمية تدريب
    const dummy = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6), MAT(C.woodDark));
    post.position.y = 0.85;
    dummy.add(post);
    const strawHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), MAT(0xd8bd6a));
    strawHead.position.y = 1.85;
    dummy.add(strawHead);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), MAT(C.wood));
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.4;
    dummy.add(bar);
    dummy.position.set(8.5, 0, 1);
    dummy.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(dummy);
    dummy.updateMatrixWorld(true);
    this.addCollider(dummy, 2);
    this.trainingDummy = dummy;

    this.addInteractable({
      id: 'dummy',
      position: () => dummy.position.clone().setY(1),
      radius: 2.4,
      label: 'دمية التدريب',
      when: (st) => !st.flags.dummyMaster,
      onInteract: (game) => game.toast('اضغط زر الهجوم وأنت قريب من الدمية للتدريب!'),
    });
  }

  _buildPalms() {
    const palmSpots = [
      [-16, 16], [-19, 14], [-13, 19], [-22, 17], [-15, 21],
      [-9, 16], [18, 16], [21, 12], [-24, -2], [24, -6],
    ];
    for (const [x, z] of palmSpots) {
      const palm = this._makePalm(x, z, 0.85 + Math.random() * 0.5);
      this.scene.add(palm);
      palm.updateMatrixWorld(true);
      const trunkOnly = palm.children[0];
      this.addCollider(trunkOnly, 3);
    }

    // كيس التوابل المفقود قرب النخيل
    const sack = new THREE.Group();
    const sackBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), MAT(0xc9a227));
    sackBody.scale.y = 1.15;
    sack.add(sackBody);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.2, 8), MAT(0xa8861c));
    neck.position.y = 0.34;
    sack.add(neck);
    sack.position.set(-10.5, 0.4, 15.2);
    sack.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(sack);
    this.spiceSack = sack;
    sack.visible = false;

    this.addInteractable({
      id: 'spices',
      position: () => sack.position.clone(),
      radius: 2.2,
      label: 'التقط كيس التوابل',
      when: (st) => st.questStage === 1,
      onInteract: (game) => {
        game.state.questStage = 2;
        sack.visible = false;
        game.audio.sfx('quest');
        game.toast('التقطت كيس التوابل! عد إلى سميرة');
        game.refreshQuest();
      },
    });
  }

  _makePalm(x, z, s) {
    const g = new THREE.Group();
    let y = 0;
    const tilt = (Math.random() - 0.5) * 0.18;
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.015, 0.2 - i * 0.015, 1.1, 7), MAT(C.palmTrunk));
      seg.position.set(Math.sin(tilt) * y * 0.4, y + 0.55, 0);
      seg.rotation.z = tilt;
      seg.castShadow = true;
      g.add(seg);
      y += 1.0;
    }
    const topX = Math.sin(tilt) * y * 0.4;
    for (let i = 0; i < 7; i++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5, 1, 1), MAT(C.palmLeaf, { side: THREE.DoubleSide }));
      frond.position.set(topX, y + 0.1, 0);
      frond.rotation.y = (i / 7) * Math.PI * 2;
      frond.rotation.z = -0.55;
      frond.castShadow = true;
      g.add(frond);
    }
    const dates = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), MAT(0xd88f2a));
    dates.position.set(topX, y - 0.15, 0.15);
    g.add(dates);
    g.position.set(x, this.groundHeight(x, z), z);
    g.scale.setScalar(s);
    return g;
  }

  _buildProps() {
    for (let i = 0; i < 14; i++) {
      const x = (Math.random() - 0.5) * 70;
      const z = (Math.random() - 0.5) * 70;
      if (Math.hypot(x, z) < 8) continue;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.7, 0),
        MAT(0x9a8d78)
      );
      rock.position.set(x, this.groundHeight(x, z) + 0.2, z);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      rock.castShadow = true;
      this.scene.add(rock);
    }
  }

  _buildDunes() {
    const duneMat = MAT(0xd4ae6e);
    const duneSpecs = [
      [-80, -40, 30, 10], [70, 60, 38, 13], [90, -50, 26, 9],
      [-60, 70, 34, 12], [0, -90, 40, 14], [-95, 25, 28, 10], [55, 85, 30, 11],
    ];
    for (const [x, z, r, h] of duneSpecs) {
      const dune = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), duneMat);
      dune.scale.y = h / r;
      dune.position.set(x, -r * 0.15, z);
      this.scene.add(dune);
    }
  }

  // ---------- الجودة ----------
  attachRenderer(renderer, quality) {
    this.renderer = renderer;
    this.setQuality(quality);
  }

  setQuality(quality) {
    this.lastQuality = quality;
    if (!this.renderer) return;
    const pr = Math.min(window.devicePixelRatio || 1, quality.pixelRatio);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = quality.shadows;
    this.sun.castShadow = quality.shadows;
    if (quality.shadows) {
      this.sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    if (this.scene.fog) this.scene.fog.density = quality.fogDensity;
  }

  // ---------- دورة النهار والليل ----------
  update(timeOfDay) {
    const t = timeOfDay;
    const dayAngle = ((t - 6) / 12) * Math.PI;
    const sunY = Math.sin(dayAngle);
    const sunX = Math.cos(dayAngle);

    this.sun.position.set(sunX * 60, Math.max(sunY, 0.02) * 60, 25);
    const dayFactor = THREE.MathUtils.clamp(sunY * 1.6, 0, 1);
    const duskFactor = THREE.MathUtils.clamp(1 - Math.abs(sunY) * 3, 0, 1);

    this.sun.intensity = 1.15 * dayFactor;
    this.sun.color.setHSL(0.09 + duskFactor * 0.04, 0.45 + duskFactor * 0.35, 0.62 + dayFactor * 0.2);
    this.hemi.intensity = 0.18 + 0.55 * dayFactor;
    this.moon.intensity = (1 - dayFactor) * 0.22;
    this.moon.position.set(-sunX * 60, Math.max(-sunY, 0.02) * 50 + 20, -20);

    const night = new THREE.Color(0x0d1626);
    const dawn = new THREE.Color(0xe8946a);
    const noon = new THREE.Color(0x9ecbe8);
    const sky = new THREE.Color();
    if (t < 5 || t > 21) sky.copy(night);
    else if (t < 7.5) sky.copy(night).lerp(dawn, (t - 5) / 2.5);
    else if (t < 9) sky.copy(dawn).lerp(noon, (t - 7.5) / 1.5);
    else if (t < 17) sky.copy(noon);
    else if (t < 19) sky.copy(noon).lerp(dawn, (t - 17) / 2);
    else sky.copy(dawn).lerp(night, (t - 19) / 2);
    this.scene.background = sky;
    this.scene.fog.color.copy(sky);

    this.stars.material.opacity = THREE.MathUtils.clamp((1 - dayFactor) - 0.4, 0, 0.9);

    const lampOn = THREE.MathUtils.clamp(1 - dayFactor * 1.8, 0, 1);
    for (const l of this.lampLights) l.intensity = lampOn * 1.4;
  }

  animate(time) {
    if (this.spiceSack && this.spiceSack.visible) {
      this.spiceSack.position.y = 0.45 + Math.sin(time * 0.003) * 0.08;
      this.spiceSack.rotation.y += 0.01;
    }
  }
}
