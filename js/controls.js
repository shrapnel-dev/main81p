// عناصر التحكم: عصا لمس، أزرار، سحب الكاميرا، ولوحة مفاتيح للتجربة على الحاسوب
export class Controls {
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.onInteract = opts.onInteract;
    this.onPause = opts.onPause;
    this.onAttack = opts.onAttack;
    this.settings = opts.settings;

    this.moveX = 0;
    this.moveZ = 0;
    this.running = false;
    this.jumpPressed = false;
    this.camYaw = Math.PI;
    this.camPitch = 0.35;
    this.runToggle = false;

    this.keys = {};
    this.joystickId = null;
    this.cameraId = null;
    this.lastTouch = { x: 0, y: 0 };

    this.joystickBase = document.getElementById('joystick-base');
    this.joystickKnob = document.getElementById('joystick-knob');
    this.touchLeft = document.getElementById('touch-left');
    this.runBtn = document.getElementById('btn-run');
    this.interactBtn = document.getElementById('btn-interact');

    this._bindTouch();
    this._bindKeyboard();
    this._bindButtons();
  }

  _bindTouch() {
    this.touchLeft.addEventListener('pointerdown', (e) => {
      if (this.joystickId !== null) return;
      this.joystickId = e.pointerId;
      this.touchLeft.setPointerCapture(e.pointerId);
      const rect = this.touchLeft.getBoundingClientRect();
      this.joyCenter = {
        x: e.clientX,
        y: e.clientY,
        rect,
      };
      this.joystickBase.classList.remove('hidden');
      this.joystickBase.style.left = (e.clientX - rect.left - 65) + 'px';
      this.joystickBase.style.top = (e.clientY - rect.top - 65) + 'px';
      this._moveJoystick(e.clientX, e.clientY);
      document.getElementById('joystick-hint').style.opacity = '0.15';
    });
    this.touchLeft.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joystickId) return;
      this._moveJoystick(e.clientX, e.clientY);
    });
    const endJoy = (e) => {
      if (e.pointerId !== this.joystickId) return;
      this.joystickId = null;
      this.moveX = 0; this.moveZ = 0;
      this.joystickKnob.style.left = '50%';
      this.joystickKnob.style.top = '50%';
      this.joystickBase.classList.add('hidden');
    };
    this.touchLeft.addEventListener('pointerup', endJoy);
    this.touchLeft.addEventListener('pointercancel', endJoy);

    // سحب الكاميرا على باقي الشاشة
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.cameraId !== null) return;
      this.cameraId = e.pointerId;
      this.lastTouch = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.cameraId) return;
      const sens = 0.0045 * (this.settings.cameraSensitivity / 100);
      const dx = e.clientX - this.lastTouch.x;
      const dy = e.clientY - this.lastTouch.y;
      this.lastTouch = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * sens;
      this.camPitch = Math.max(0.05, Math.min(1.1, this.camPitch + dy * sens));
      this.cameraDragged = true;
    });
    const endCam = (e) => {
      if (e.pointerId === this.cameraId) this.cameraId = null;
    };
    this.canvas.addEventListener('pointerup', endCam);
    this.canvas.addEventListener('pointercancel', endCam);
  }

  _moveJoystick(cx, cy) {
    const maxR = 52;
    let dx = cx - this.joyCenter.x;
    let dy = cy - this.joyCenter.y;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    this.joystickKnob.style.left = `calc(50% + ${dx}px)`;
    this.joystickKnob.style.top = `calc(50% + ${dy}px)`;
    // الشاشة أفقية: يمين/يسار العصا = حركة جانبية، أعلى/أسفل = أمام/خلف
    this.moveX = dx / maxR;
    this.moveZ = -dy / maxR;
  }

  _bindButtons() {
    const jump = document.getElementById('btn-jump');
    jump.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.jumpPressed = true;
    });

    this.interactBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onInteract();
    });

    document.getElementById('btn-attack').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onAttack();
    });

    this.runBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.runToggle = !this.runToggle;
      this.runBtn.classList.toggle('active', this.runToggle);
    });

    document.getElementById('btn-pause').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onPause();
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Space') this.jumpPressed = true;
      if (e.code === 'KeyE') this.onInteract();
      if (e.code === 'KeyF') this.onAttack();
      if (e.code === 'Escape') this.onPause();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
  }

  update() {
    let kx = 0, kz = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) kz += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) kz -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) kx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) kx += 1;
    const kl = Math.hypot(kx, kz);
    if (kl > 0) {
      this.moveX = kx / kl;
      this.moveZ = kz / kl;
    } else if (this.joystickId === null) {
      this.moveX = 0;
      this.moveZ = 0;
    }
    this.running = this.runToggle || !!this.keys['ShiftLeft'] || !!this.keys['ShiftRight'];
  }

  consumeCameraDragged() {
    const v = this.cameraDragged;
    this.cameraDragged = false;
    return v;
  }
}
