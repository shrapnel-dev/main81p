import * as THREE from '../vendor/three.module.min.js';
import { CONFIG, QUALITY } from './config.js';
import { state, settings, loadSettings, saveSettings, saveGame, loadGame, hasSave, wipeSave } from './state.js';
import { World } from './world.js';
import { Player } from './player.js';
import { createNPCs } from './npc.js';
import { getDialogue } from './dialogue.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { GameAudio } from './audio.js';

class Game {
  constructor() {
    this.mode = 'menu';
    this.state = state;
    this.clock = new THREE.Clock();
    this.autosaveTimer = 0;
    this.dummyHits = 0;

    loadSettings();
    this.audio = new GameAudio();
    this.audio.enabled = settings.sound === 'on';

    this.ui = new UI(this);
    this.ui.initDialogueButtons();

    this._setupRenderer();
    this._setupWorld();
    this._setupControls();
    this._setupMenus();
    this._applySettings();

    window.addEventListener('resize', () => this._onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') {
        this.pause();
        saveGame();
      }
    });

    this.ui.showLoading(100);
    setTimeout(() => {
      this.ui.hideLoading();
      this.ui.showMainMenu(hasSave());
    }, 400);

    this.animate();
  }

  _setupRenderer() {
    const canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    this._onResize();
  }

  _setupWorld() {
    this.world = new World(this.scene, QUALITY[settings.quality] || QUALITY.medium);
    this.world.attachRenderer(this.renderer, QUALITY[settings.quality] || QUALITY.medium);
    this.player = new Player(this.world);
    this.scene.add(this.player.group);
    this.npcs = createNPCs(this.world);

    this.npcInteractables = this.npcs.map((npc) => ({
      id: 'npc-' + npc.def.id,
      npc,
      position: () => npc.position.clone().setY(1),
      radius: 2.6,
      label: 'تحدث إلى ' + npc.def.name.split('—')[0].trim(),
      onInteract: () => this.talkTo(npc),
    }));
  }

  _setupControls() {
    this.controls = new Controls(document.getElementById('game-canvas'), {
      onInteract: () => this.handleInteract(),
      onPause: () => this.togglePause(),
      onAttack: () => this.handleAttack(),
      settings,
    });
    this.camera.position.set(0, 4, 12);
  }

  _setupMenus() {
    const $ = (id) => document.getElementById(id);

    $('btn-new-game').addEventListener('click', () => {
      this.audio.init(); this.audio.resume();
      if (hasSave() && !confirm('لعبة جديدة ستمسح الحفظ السابق. هل أنت متأكد؟')) return;
      wipeSave();
      this.startNewGame();
    });
    $('btn-continue').addEventListener('click', () => {
      this.audio.init(); this.audio.resume();
      this.continueGame();
    });
    $('btn-menu-settings').addEventListener('click', () => this.ui.showSettings());
    $('btn-resume').addEventListener('click', () => this.togglePause());
    $('btn-save').addEventListener('click', () => {
      saveGame();
      this.ui.toast('تم الحفظ');
      this.audio.sfx('ui');
    });
    $('btn-pause-settings').addEventListener('click', () => this.ui.showSettings());
    $('btn-to-menu').addEventListener('click', () => {
      saveGame();
      this.mode = 'menu';
      this.ui.hidePause();
      this.ui.hideHUD();
      this.ui.showMainMenu(hasSave());
    });
    $('btn-settings-close').addEventListener('click', () => {
      saveSettings();
      this.ui.hideSettings();
    });

    $('set-quality').addEventListener('change', (e) => {
      settings.quality = e.target.value;
      this.world.setQuality(QUALITY[settings.quality]);
      saveSettings();
    });
    $('set-sound').addEventListener('change', (e) => {
      settings.sound = e.target.value;
      this.audio.init();
      this.audio.setEnabled(settings.sound === 'on');
      saveSettings();
    });
    $('set-btnsize').addEventListener('input', (e) => {
      settings.buttonScale = +e.target.value;
      this._applyButtonScale();
      saveSettings();
    });
    $('set-camsens').addEventListener('input', (e) => {
      settings.cameraSensitivity = +e.target.value;
      saveSettings();
    });
  }

  _applySettings() {
    document.getElementById('set-quality').value = settings.quality;
    document.getElementById('set-sound').value = settings.sound;
    document.getElementById('set-btnsize').value = settings.buttonScale;
    document.getElementById('set-camsens').value = settings.cameraSensitivity;
    this._applyButtonScale();
  }

  _applyButtonScale() {
    document.documentElement.style.setProperty('--btn-scale', settings.buttonScale / 100);
  }

  // ---------- إدارة اللعب ----------
  startNewGame() {
    Object.assign(state, {
      coins: 0, reputation: 0, health: 100, energy: 100,
      timeOfDay: CONFIG.startHour, dayNumber: 1, questStage: 0,
      flags: {}, tutorialDone: false,
      playerPos: { x: 0, y: 0, z: 10 }, playerYaw: Math.PI,
    });
    this._enterWorld(true);
  }

  continueGame() {
    if (loadGame()) {
      this._enterWorld(false);
    } else {
      this.startNewGame();
    }
  }

  _enterWorld(fresh) {
    this.world.spiceSack.visible = state.questStage === 1;
    this.player.setPosition(state.playerPos.x, state.playerPos.z);
    this.player.yaw = state.playerYaw;
    this.controls.camYaw = state.playerYaw;
    this.ui.hideMainMenu();
    this.ui.hidePause();
    this.ui.showHUD();
    this.mode = 'playing';
    if (fresh && !state.tutorialDone) {
      this.ui.startTutorial();
    }
    this.ui.toast('مرحباً بك في قرية الطين!', 3500);
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.pause();
    } else if (this.mode === 'paused') {
      this.ui.hidePause();
      this.mode = 'playing';
    }
  }

  pause() {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.ui.showPause();
  }

  // ---------- التفاعل ----------
  handleInteract() {
    if (this.mode !== 'playing' || this.ui.isDialogueOpen()) return;
    const target = this._currentInteractable();
    if (target) {
      this.audio.sfx('ui');
      if (this.ui.tutorialActive && this.ui.tutorialStep === 3) this.ui.tutorialAdvance();
      target.onInteract(this);
    }
  }

  _currentInteractable() {
    if (this.currentInteractable) return this.currentInteractable;
    return null;
  }

  handleAttack() {
    if (this.mode !== 'playing' || this.ui.isDialogueOpen()) return;
    this.player.attack();
    this.audio.sfx('hit');
    const dummy = this.world.trainingDummy;
    if (dummy) {
      const d = this.player.position.distanceTo(dummy.position);
      if (d < 2.2) {
        this.dummyHits++;
        if (this.dummyHits >= 5 && !state.flags.dummyMaster) {
          state.flags.dummyMaster = true;
          this.addCoins(5);
          this.ui.toast('تدريب ممتاز! أبو يوسف معجب بقوتك (+٥ عملات)');
          this.audio.sfx('quest');
        } else {
          this.ui.toast('ضربة قوية! (' + this.dummyHits + '/٥)', 1200);
        }
      }
    }
  }

  talkTo(npc) {
    const lines = getDialogue(npc.def.id, state);
    if (!lines || lines.length === 0) return;
    npc.frozen = true;
    this.ui.startDialogue(lines, state, () => {
      npc.frozen = false;
      this.refreshQuest();
      saveGame();
    });
  }

  onChoiceMade() {
    if (!state.tutorialDone) {
      state.tutorialDone = true;
      this.ui.el.tutorial.classList.add('hidden');
    }
  }

  refreshQuest() {
    this.world.spiceSack.visible = state.questStage === 1;
    this.ui.refreshHUD(state);
  }

  toast(msg, ms) {
    this.ui.toast(msg, ms);
  }

  addCoins(n) {
    state.coins += n;
    this.ui.refreshHUD(state);
  }

  sleepUntilMorning() {
    state.timeOfDay = 6.5;
    state.dayNumber++;
    state.health = 100;
    state.energy = 100;
    this.ui.toast('نمت نومة عميقة. صباح الخير! يوم جديد في قرية الطين');
    saveGame();
  }

  // ---------- الحلقة الرئيسية ----------
  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.mode === 'playing') {
      this.controls.update();
      this._updateGameplay(dt);
    }

    this.world.update(state.timeOfDay);
    this.world.animate(performance.now());
    this._updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _updateGameplay(dt) {
    // الوقت
    state.timeOfDay += (dt * 24) / CONFIG.dayLengthSeconds;
    if (state.timeOfDay >= 24) state.timeOfDay -= 24;

    const input = {
      running: this.controls.running && state.energy > 2,
      jumpPressed: this.controls.jumpPressed,
    };
    this.controls.jumpPressed = false;
    // تحويل حركة العصا إلى اتجاه العالم نسبةً إلى الكاميرا
    const cy = this.controls.camYaw;
    const mx = this.controls.moveX, mz = this.controls.moveZ;
    input.moveX = mx * Math.cos(cy) + mz * Math.sin(cy);
    input.moveZ = -mx * Math.sin(cy) + mz * Math.cos(cy);
    // تجميد الحركة أثناء الحوار
    const dialogueOpen = this.ui.isDialogueOpen();
    if (dialogueOpen) {
      input.moveX = 0;
      input.moveZ = 0;
      input.running = false;
      input.jumpPressed = false;
    }
    this.player.update(dt, input);

    // الطاقة
    if (input.running && Math.hypot(input.moveX, input.moveZ) > 0.6) {
      state.energy = Math.max(0, state.energy - dt * 4);
    } else {
      state.energy = Math.min(100, state.energy + dt * 2);
    }

    // الشخصيات
    for (const npc of this.npcs) {
      npc.update(dt, state.timeOfDay, this.player.position, dialogueOpen || npc.frozen);
    }

    // الكاميرا سُحبت (تعليمي)
    if (this.controls.consumeCameraDragged() && this.ui.tutorialActive && this.ui.tutorialStep === 1) {
      this.ui.tutorialAdvance();
    }
    if (input.jumpPressed === false && this.player.vy > 1 && this.ui.tutorialActive && this.ui.tutorialStep === 2) {
      this.ui.tutorialAdvance();
    }
    if (this.player.movedDistance > 3 && this.ui.tutorialActive && this.ui.tutorialStep === 0) {
      this.ui.tutorialAdvance();
    }

    // أقرب تفاعل
    this.currentInteractable = null;
    let bestDist = Infinity;
    const candidates = [...this.world.interactables, ...this.npcInteractables];
    for (const def of candidates) {
      if (def.when && !def.when(state)) continue;
      const d = this.player.position.distanceTo(def.position());
      if (d < def.radius && d < bestDist) {
        bestDist = d;
        this.currentInteractable = def;
      }
    }
    this.ui.setInteractVisible(!!this.currentInteractable && !dialogueOpen,
      this.currentInteractable ? this.currentInteractable.label : '');

    this.ui.refreshHUD(state);
    this.ui.drawMinimap(this.player, this.npcs);

    // حفظ تلقائي
    this.autosaveTimer += dt;
    if (this.autosaveTimer > 12) {
      this.autosaveTimer = 0;
      state.playerPos = { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z };
      state.playerYaw = this.player.yaw;
      saveGame();
    }
  }

  _updateCamera(dt) {
    const yaw = this.controls.camYaw;
    const pitch = this.controls.camPitch;
    const target = this.player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const dist = CONFIG.cameraDistance;
    const desired = new THREE.Vector3(
      target.x - Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist * 0.9 + CONFIG.cameraHeight * 0.3,
      target.z - Math.cos(yaw) * Math.cos(pitch) * dist
    );
    desired.y = Math.max(desired.y, this.world.groundHeight(desired.x, desired.z) + 0.5);
    this.camera.position.lerp(desired, Math.min(1, dt * 8));
    this.camera.lookAt(target);
  }

  _onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__game = new Game();
});
