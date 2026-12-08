import * as THREE from '../vendor/three.module.min.js';

// بناء شخصية منخفضة البوليجونات (تُستخدم للبطل والشخصيات)
export function buildCharacter(opts = {}) {
  const {
    skin = 0xd9a066, shirt = 0x2e8b8b, pants = 0x6b4a2b,
    hair = 0x201510, female = false, scale = 1,
  } = opts;

  const g = new THREE.Group();
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.3), mat(shirt));
  torso.position.y = 1.12;
  g.add(torso);

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.28), mat(pants));
  hips.position.y = 0.76;
  g.add(hips);

  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mat(skin));
  skull.position.y = 0.08;
  head.add(skull);
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.225, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(hair));
  hairMesh.position.y = 0.1;
  head.add(hairMesh);
  if (female) {
    const braid = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.34, 4, 8), mat(hair));
    braid.position.set(0, -0.12, -0.16);
    head.add(braid);
    const veil = new THREE.Mesh(new THREE.SphereGeometry(0.235, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(shirt));
    veil.position.y = 0.1;
    head.add(veil);
  }
  head.position.y = 1.62;
  g.add(head);

  const parts = { head, torso };

  if (female) {
    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.5, 0.85, 8), mat(shirt));
    dress.position.y = 0.55;
    g.add(dress);
    parts.leftLeg = null; parts.rightLeg = null;
  } else {
    for (const side of ['left', 'right']) {
      const pivot = new THREE.Group();
      pivot.position.set(side === 'left' ? -0.14 : 0.14, 0.72, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.66, 0.19), mat(pants));
      leg.position.y = -0.33;
      pivot.add(leg);
      g.add(pivot);
      parts[side + 'Leg'] = pivot;
    }
  }

  for (const side of ['left', 'right']) {
    const pivot = new THREE.Group();
    pivot.position.set(side === 'left' ? -0.34 : 0.34, 1.36, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.16), mat(shirt));
    arm.position.y = -0.26;
    pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(skin));
    hand.position.y = -0.55;
    pivot.add(hand);
    g.add(pivot);
    parts[side + 'Arm'] = pivot;
  }

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.32), mat(0xb34700));
  sash.position.y = 0.92;
  g.add(sash);

  g.scale.setScalar(scale);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, parts };
}

export class Player {
  constructor(world) {
    this.world = world;
    const { group, parts } = buildCharacter({
      shirt: 0x2e8b8b, pants: 0x5a3d22, skin: 0xd9a066,
    });
    this.group = group;
    this.parts = parts;
    this.yaw = Math.PI;
    this.vy = 0;
    this.onGround = true;
    this.walkPhase = 0;
    this.attackTimer = 0;
    this.movedDistance = 0;
    this.speedMul = 1;
  }

  setPosition(x, z) {
    this.group.position.set(x, this.world.groundHeight(x, z), z);
  }

  get position() { return this.group.position; }

  update(dt, input) {
    const moveX = input.moveX, moveZ = input.moveZ;
    const len = Math.hypot(moveX, moveZ);
    const running = input.running && len > 0.6 && this.onGround;
    const speed = (running ? CONFIG_RUN : CONFIG_WALK) * this.speedMul * Math.min(1, len);

    if (len > 0.05) {
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 10);
      const step = speed * dt;
      this.movedDistance += step;
      this._tryMove(moveX / len * step, moveZ / len * step);
      this.walkPhase += dt * (running ? 11 : 7);
    } else {
      this.walkPhase *= 0.9;
    }
    this.group.rotation.y = this.yaw;

    // فيزياء القفز
    const ground = this.world.groundHeight(this.group.position.x, this.group.position.z);
    if (input.jumpPressed && this.onGround) {
      this.vy = JUMP_V;
      this.onGround = false;
    }
    input.jumpPressed = false;
    this.vy -= GRAV * dt;
    this.group.position.y += this.vy * dt;
    if (this.group.position.y <= ground) {
      this.group.position.y = ground;
      this.vy = 0;
      this.onGround = true;
    }

    // الحركة والجري على الأرض
    if (this.attackTimer > 0) this.attackTimer -= dt;
    this._animate(dt, running, len > 0.05);
  }

  _tryMove(dx, dz) {
    const p = this.group.position;
    const r = 0.4;
    let nx = p.x + dx, nz = p.z + dz;
    for (const c of this.world.colliders) {
      const overlapsVertically = p.y < c.maxY - 0.1 && p.y + 1.5 > (c.minY ?? 0);
      if (nx > c.minX - r && nx < c.maxX + r && nz > c.minZ - r && nz < c.maxZ + r && overlapsVertically) {
        const px = Math.min(Math.abs(nx - (c.minX - r)), Math.abs(nx - (c.maxX + r)));
        const pz = Math.min(Math.abs(nz - (c.minZ - r)), Math.abs(nz - (c.maxZ + r)));
        if (px < pz) nx = nx - (c.minX - r) < (c.maxX + r) - nx ? c.minX - r : c.maxX + r;
        else nz = nz - (c.minZ - r) < (c.maxZ + r) - nz ? c.minZ - r : c.maxZ + r;
      }
    }
    const lim = 130;
    p.x = THREE.MathUtils.clamp(nx, -lim, lim);
    p.z = THREE.MathUtils.clamp(nz, -lim, lim);
  }

  attack() {
    if (this.attackTimer <= 0) this.attackTimer = 0.45;
  }

  _animate(dt, running, moving) {
    const p = this.parts;
    const s = Math.sin(this.walkPhase);
    const swing = moving ? (running ? 0.9 : 0.55) : 0;
    if (p.leftLeg) {
      p.leftLeg.rotation.x = s * swing;
      p.rightLeg.rotation.x = -s * swing;
      p.leftArm.rotation.x = -s * swing * 0.8;
      p.rightArm.rotation.x = s * swing * 0.8;
    } else {
      p.leftArm.rotation.x = -s * swing * 0.8;
      p.rightArm.rotation.x = s * swing * 0.8;
    }
    if (!moving) {
      const breathe = Math.sin(performance.now() * 0.002) * 0.05;
      p.leftArm.rotation.x = breathe;
      p.rightArm.rotation.x = -breathe;
    }
    if (this.attackTimer > 0) {
      const t = 1 - this.attackTimer / 0.45;
      p.rightArm.rotation.x = -Math.sin(t * Math.PI) * 2.2;
    }
  }
}

const CONFIG_WALK = 3.2;
const CONFIG_RUN = 6.2;
const JUMP_V = 6.5;
const GRAV = 18;
