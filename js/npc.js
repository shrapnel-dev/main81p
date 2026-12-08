import * as THREE from '../vendor/three.module.min.js';
import { buildCharacter } from './player.js';

export class NPC {
  constructor(world, def) {
    this.world = world;
    this.def = def;
    const { group, parts } = buildCharacter(def.look);
    this.group = group;
    this.parts = parts;
    group.position.set(def.x, world.groundHeight(def.x, def.z), def.z);
    this.yaw = def.yaw ?? 0;
    this.waypoints = def.waypoints || [];
    this.wpIndex = 0;
    this.waitTimer = 1;
    this.state = 'idle';
    this.scene = world.scene;
    world.scene.add(group);
  }

  get position() { return this.group.position; }
  get name() { return this.def.name; }

  faceTowards(target) {
    const dx = target.x - this.group.position.x;
    const dz = target.z - this.group.position.z;
    this.yaw = Math.atan2(dx, dz);
  }

  update(dt, timeOfDay, playerPos, frozen) {
    if (frozen) {
      this.faceTowards(playerPos);
      this.group.rotation.y = this.yaw;
      this._animate(0, false);
      return;
    }

    // ليلاً: يتجه الشخص إلى بيته
    let target;
    const night = timeOfDay < 6 || timeOfDay > 20;
    if (night && this.def.home) {
      target = this.def.home;
      this.state = 'home';
    } else if (this.waypoints.length > 0) {
      if (this.state === 'waiting') {
        this.waitTimer -= dt;
        if (this.waitTimer <= 0) {
          this.state = 'walk';
          this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
        }
        this._animate(dt, false);
        this.group.rotation.y += 0;
        return;
      }
      target = this.waypoints[this.wpIndex];
      this.state = 'walk';
    } else {
      target = null;
    }

    let moving = false;
    if (target) {
      const dx = target.x - this.group.position.x;
      const dz = target.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.3) {
        const speed = 1.1;
        const step = Math.min(speed * dt, dist);
        this.group.position.x += (dx / dist) * step;
        this.group.position.z += (dz / dist) * step;
        this.group.position.y = this.world.groundHeight(this.group.position.x, this.group.position.z);
        this.yaw = Math.atan2(dx, dz);
        moving = true;
        this.walkPhase = (this.walkPhase || 0) + dt * 6;
      } else if (this.state !== 'home') {
        this.state = 'waiting';
        this.waitTimer = 3 + Math.random() * 5;
      } else {
        moving = false;
      }
    }

    this.group.rotation.y = this.yaw;
    this._animate(dt, moving);
  }

  _animate(dt, moving) {
    const p = this.parts;
    if (!this.walkPhase) this.walkPhase = 0;
    const s = Math.sin(this.walkPhase);
    const swing = moving ? 0.5 : 0;
    if (p.leftLeg) {
      p.leftLeg.rotation.x = s * swing;
      p.rightLeg.rotation.x = -s * swing;
    }
    p.leftArm.rotation.x = -s * swing * 0.7;
    p.rightArm.rotation.x = s * swing * 0.7;
    if (!moving) {
      const breathe = Math.sin(performance.now() * 0.002 + this.def.x) * 0.06;
      p.leftArm.rotation.x = breathe;
      p.rightArm.rotation.x = -breathe;
    }
  }
}

// تعريف شخصيات هذه المرحلة — يُوسَّع لاحقاً بسهولة
export function createNPCs(world) {
  return [
    new NPC(world, {
      id: 'samira',
      name: 'سميرة — تاجرة السوق',
      x: -4.5, z: 9.2, yaw: Math.PI,
      look: { female: true, shirt: 0x8e3b6b, skin: 0xd9a066, hair: 0x2a1a10 },
      waypoints: [
        { x: -4.5, z: 9.2 }, { x: -2.5, z: 8.4 }, { x: -6, z: 8.8 },
      ],
      home: { x: -15, z: 7 },
    }),
    new NPC(world, {
      id: 'abu-yousef',
      name: 'أبو يوسف — نجّار القرية',
      x: 6.5, z: 4.6, yaw: -0.5,
      look: { female: false, shirt: 0x8f8578, pants: 0x54371c, skin: 0xc98d5a, hair: 0xcfcfcf },
      waypoints: [
        { x: 6.5, z: 4.6 }, { x: 8, z: 2.5 }, { x: 5.2, z: 5.5 },
      ],
      home: { x: 12, z: -7.5 },
    }),
  ];
}
