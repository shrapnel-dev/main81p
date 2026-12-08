import { toArabicNumber } from './config.js';
import { questObjective, questTitle } from './quest.js';

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: document.getElementById('hud'),
      health: document.getElementById('bar-health'),
      energy: document.getElementById('bar-energy'),
      coins: document.getElementById('coins-value'),
      clock: document.getElementById('clock-value'),
      questTitle: document.getElementById('quest-title'),
      questObjective: document.getElementById('quest-objective'),
      minimap: document.getElementById('minimap'),
      tutorial: document.getElementById('tutorial-tip'),
      toast: document.getElementById('toast'),
      interactBtn: document.getElementById('btn-interact'),
      dialogue: document.getElementById('dialogue'),
      dialogueName: document.getElementById('dialogue-name'),
      dialogueText: document.getElementById('dialogue-text'),
      dialogueChoices: document.getElementById('dialogue-choices'),
      dialogueNext: document.getElementById('dialogue-next'),
      mainMenu: document.getElementById('main-menu'),
      pauseMenu: document.getElementById('pause-menu'),
      settingsMenu: document.getElementById('settings-menu'),
      loading: document.getElementById('loading-screen'),
      loadingFill: document.getElementById('loading-fill'),
    };
    this.mm = this.el.minimap.getContext('2d');
    this.toastTimer = null;
    this.dialogueState = null;
    this.tutorialStep = 0;
    this.tutorialActive = false;

    this.landmarks = [
      { type: 'rect', x: -13, z: -7, w: 5, d: 4, color: '#c9a86a', label: 'بيتك' },
      { type: 'rect', x: 12, z: -9, w: 4.5, d: 3.6, color: '#8a6f4a' },
      { type: 'rect', x: -2, z: -16, w: 4.5, d: 3.6, color: '#8a6f4a' },
      { type: 'rect', x: 15, z: 5, w: 4.5, d: 3.6, color: '#8a6f4a' },
      { type: 'rect', x: -16, z: 8, w: 4.5, d: 3.6, color: '#8a6f4a' },
      { type: 'circle', x: 0, z: 0, r: 3, color: '#7a8fa0', label: 'البئر' },
      { type: 'rect', x: -4.5, z: 7.5, w: 3.4, d: 1.6, color: '#1f6f6b', label: 'السوق' },
      { type: 'rect', x: 6.5, z: 3, w: 2.4, d: 1.2, color: '#6e4a26', label: 'الورشة' },
      { type: 'circle', x: -16, z: 17, r: 6, color: '#4c8a3f', label: 'النخيل' },
    ];
  }

  showLoading(pct) {
    this.el.loading.classList.remove('hidden');
    this.el.loadingFill.style.width = pct + '%';
  }

  hideLoading() { this.el.loading.classList.add('hidden'); }

  showHUD() { this.el.hud.classList.remove('hidden'); }
  hideHUD() { this.el.hud.classList.add('hidden'); }

  showMainMenu(hasSave) {
    this.el.mainMenu.classList.remove('hidden');
    document.getElementById('btn-continue').classList.toggle('hidden', !hasSave);
  }
  hideMainMenu() { this.el.mainMenu.classList.add('hidden'); }

  showPause() { this.el.pauseMenu.classList.remove('hidden'); }
  hidePause() { this.el.pauseMenu.classList.add('hidden'); }

  showSettings() { this.el.settingsMenu.classList.remove('hidden'); }
  hideSettings() { this.el.settingsMenu.classList.add('hidden'); }

  toast(msg, ms = 3200) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), ms);
  }

  refreshHUD(state) {
    this.el.health.style.width = state.health + '%';
    this.el.energy.style.width = state.energy + '%';
    this.el.coins.textContent = toArabicNumber(state.coins);
    const h = Math.floor(state.timeOfDay) % 24;
    const m = Math.floor((state.timeOfDay % 1) * 60);
    this.el.clock.textContent = `${toArabicNumber(String(h).padStart(2, '0'))}:${toArabicNumber(String(m).padStart(2, '0'))}`;
    this.el.questTitle.textContent = questTitle();
    this.el.questObjective.textContent = questObjective(state.questStage);
  }

  setInteractVisible(visible, label) {
    this.el.interactBtn.classList.toggle('hidden', !visible);
    if (visible && label) {
      this.el.interactBtn.innerHTML = '💬<span>' + label + '</span>';
    }
  }

  // ---------- الحوار ----------
  startDialogue(lines, state, onEnd) {
    this.el.dialogue.classList.remove('hidden');
    this.dialogueState = { lines, index: 0, state, onEnd };
    this._renderNode(lines[0]);
  }

  _renderNode(node) {
    if (node.effect && !node._effectApplied) {
      node._effectApplied = true;
      node.effect(this.dialogueState.state);
    }
    this.el.dialogueName.textContent = node.speaker;
    this.el.dialogueText.textContent = node.text;
    this.el.dialogueChoices.innerHTML = '';
    this.el.dialogueNext.classList.toggle('hidden', !!node.choices);
    if (node.choices) {
      for (const choice of node.choices) {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.textContent = choice.label;
        btn.addEventListener('click', () => {
          if (choice.effect) choice.effect(this.dialogueState.state);
          this.game.audio.sfx('ui');
          this.game.onChoiceMade();
          this._advance(choice.next);
        });
        this.el.dialogueChoices.appendChild(btn);
      }
    }
  }

  _advance(next) {
    const ds = this.dialogueState;
    if (!next || next === 'end') {
      this.el.dialogue.classList.add('hidden');
      const cb = ds.onEnd;
      this.dialogueState = null;
      if (cb) cb();
      return;
    }
    const node = ds.lines.find((l) => l.id === next);
    if (!node) {
      this.el.dialogue.classList.add('hidden');
      this.dialogueState = null;
      if (ds.onEnd) ds.onEnd();
      return;
    }
    ds.index = ds.lines.indexOf(node);
    this._renderNode(node);
  }

  initDialogueButtons() {
    this.el.dialogueNext.addEventListener('click', () => {
      if (!this.dialogueState) return;
      this.game.audio.sfx('ui');
      const node = this.dialogueState.lines[this.dialogueState.index];
      this._advance(node.next);
    });
  }

  isDialogueOpen() {
    return this.dialogueState !== null;
  }

  // ---------- الخريطة المصغرة ----------
  drawMinimap(player, npcs) {
    const ctx = this.mm;
    const size = 140;
    const scale = 0.55; // بكسل لكل متر
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.clip();

    const px = player.position.x, pz = player.position.z;
    const toMap = (wx, wz) => [
      size / 2 + (wx - px) * scale,
      size / 2 + (wz - pz) * scale,
    ];

    for (const lm of this.landmarks) {
      const [mx, my] = toMap(lm.x, lm.z);
      ctx.fillStyle = lm.color;
      if (lm.type === 'circle') {
        ctx.beginPath();
        ctx.arc(mx, my, lm.r * scale, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(mx - (lm.w * scale) / 2, my - (lm.d * scale) / 2, lm.w * scale, lm.d * scale);
      }
    }

    for (const npc of npcs) {
      const [mx, my] = toMap(npc.position.x, npc.position.z);
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(mx, my, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // البطل (سهم يشكل اتجاهه)
    const [mx, my] = toMap(px, pz);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(-player.yaw + Math.PI);
    ctx.fillStyle = '#4dd0c4';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // ---------- البرنامج التعليمي ----------
  startTutorial() {
    this.tutorialActive = true;
    this.tutorialStep = 0;
    this._showTutorialStep();
  }

  _tutorialSteps() {
    return [
      'استخدم عصا التحكم على اليسار للتحرك',
      'اسحب إصبعك على الشاشة لتدوير الكاميرا',
      'اضغط زر «قفز» للقفز فوق العوائق',
      'اقترب من سميرة في السوق واضغط «تفاعل» لبدء المهمة',
    ];
  }

  _showTutorialStep() {
    const steps = this._tutorialSteps();
    if (this.tutorialStep >= steps.length) {
      this.tutorialActive = false;
      this.el.tutorial.classList.add('hidden');
      this.game.state.tutorialDone = true;
      return;
    }
    this.el.tutorial.textContent = steps[this.tutorialStep];
    this.el.tutorial.classList.remove('hidden');
  }

  tutorialAdvance() {
    if (!this.tutorialActive) return;
    this.tutorialStep++;
    this._showTutorialStep();
  }
}
