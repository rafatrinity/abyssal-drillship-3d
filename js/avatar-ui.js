/**
 * Avatar UI — Fase 1C (issue #25)
 * DOM layer only: joystick, look, crosshair, buttons.
 * No camera, navigation or picking logic.
 */

const DEADZONE = 0.12;
const JOYSTICK_RADIUS = 56; // visual radius px
// 450 ms: clique/toque humano (e automação) passa de 250 ms com folga;
// o limiar de arrasto continua separando tap de look (issue #31).
const SHORT_TAP_MS = 450;
const SHORT_TAP_PX = 10;

/**
 * @param {HTMLElement} root
 * @param {{
 *   onMoveVector?: (v: {x:number,z:number,fast:boolean}) => void,
 *   onLook?: (dx:number, dy:number) => void,
 *   onToggleView?: () => void,
 *   onExit?: () => void,
 *   onPick?: () => void,
 *   onPointerLock?: () => void,
 * }} callbacks
 */
export function createAvatarUI(root, callbacks) {
  // null/undefined callbacks must not throw (safe no-op defaults)
  const c = callbacks || {};
  const cb = {
    onMoveVector: c.onMoveVector || (() => {}),
    onLook: c.onLook || (() => {}),
    onToggleView: c.onToggleView || (() => {}),
    onExit: c.onExit || (() => {}),
    onPick: c.onPick || (() => {}),
    onPointerLock: c.onPointerLock || (() => {}),
  };

  // --- state ---
  let destroyed = false;
  let visible = false;
  let viewMode = 'third'; // 'third' | 'first'
  let move = { x: 0, z: 0, fast: false };
  let joystickPointerId = null;
  let lookPointerId = null;
  let joyOrigin = { x: 0, y: 0 };
  let lookLast = { x: 0, y: 0 };
  let lookStart = { x: 0, y: 0, t: 0 };
  let lookDragging = false; // true once displacement reaches SHORT_TAP_PX
  let lookPickCenter = false; // tap on crosshair/label inspects center
  let joyStart = { x: 0, y: 0, t: 0 };
  let hintTimer = null;

  // --- DOM ---
  const overlay = document.createElement('div');
  overlay.className = 'avatar-ui avatar-hidden';
  overlay.id = 'avatar-ui';

  const zoneLeft = document.createElement('div');
  zoneLeft.className = 'avatar-zone-left';
  zoneLeft.setAttribute('aria-hidden', 'true');

  const zoneRight = document.createElement('div');
  zoneRight.className = 'avatar-zone-right';
  zoneRight.setAttribute('aria-hidden', 'true');

  const joyEl = document.createElement('div');
  joyEl.className = 'avatar-joystick';
  const joyBase = document.createElement('div');
  joyBase.className = 'avatar-joystick-base';
  const joyStick = document.createElement('div');
  joyStick.className = 'avatar-joystick-stick';
  joyEl.append(joyBase, joyStick);

  const crosshair = document.createElement('div');
  crosshair.className = 'avatar-crosshair';
  crosshair.innerHTML =
    '<svg viewBox="0 0 28 28" aria-hidden="true">' +
    '<line x1="14" y1="2" x2="14" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '<line x1="14" y1="18" x2="14" y2="26" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '<line x1="2" y1="14" x2="10" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '<line x1="18" y1="14" x2="26" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="14" cy="14" r="2" fill="currentColor"/>' +
    '</svg>';

  const crossLabel = document.createElement('div');
  crossLabel.className = 'avatar-crosshair-label';

  const zoneNameEl = document.createElement('div');
  zoneNameEl.className = 'avatar-zone-name';

  // Dica transitória em telas touch: o joystick é flutuante na metade
  // esquerda e invisível até tocar — sem dica parece que não existe (#31).
  const hintEl = document.createElement('div');
  hintEl.className = 'avatar-controls-hint';
  hintEl.textContent = 'Esquerda: mover · Direita: olhar · Toque: inspecionar';

  const controls = document.createElement('div');
  controls.className = 'avatar-controls';

  const btnView = document.createElement('button');
  btnView.type = 'button';
  btnView.className = 'avatar-btn avatar-btn-view';
  btnView.textContent = '1ª pessoa';

  const btnExit = document.createElement('button');
  btnExit.type = 'button';
  btnExit.className = 'avatar-btn avatar-btn-exit';
  btnExit.textContent = 'Visão Geral';

  const btnPL = document.createElement('button');
  btnPL.type = 'button';
  btnPL.className = 'avatar-btn avatar-btn-pl';
  btnPL.textContent = 'Pointer Lock';
  if (typeof document !== 'undefined' && 'pointerLockElement' in document) {
    btnPL.classList.add('avatar-pl-supported');
  }

  controls.append(btnView, btnExit, btnPL);
  overlay.append(
    zoneLeft,
    zoneRight,
    joyEl,
    crosshair,
    crossLabel,
    zoneNameEl,
    hintEl,
    controls
  );
  root.appendChild(overlay);

  // --- helpers ---
  function emitMove(next) {
    const same =
      next.x === move.x && next.z === move.z && next.fast === move.fast;
    move = next;
    if (!same) cb.onMoveVector({ x: move.x, z: move.z, fast: move.fast });
  }

  function zeroMove() {
    emitMove({ x: 0, z: 0, fast: false });
    joyStick.style.transform = 'translate(0px, 0px)';
    joyEl.classList.remove('avatar-joystick-active');
    joyEl.style.left = '';
    joyEl.style.top = '';
  }

  function computeVector(clientX, clientY) {
    const dx = clientX - joyOrigin.x;
    const dy = clientY - joyOrigin.y;
    const len = Math.hypot(dx, dy);
    const max = JOYSTICK_RADIUS;
    let nx = 0;
    let nz = 0;
    let stickX = 0;
    let stickY = 0;
    if (len > 0.0001) {
      const clamped = Math.min(len, max);
      stickX = (dx / len) * clamped;
      stickY = (dy / len) * clamped;
      // screen: +x right, +y down → move: +x right, +z forward (up = -dy)
      const rawX = stickX / max;
      const rawZ = -stickY / max;
      const mag = Math.hypot(rawX, rawZ);
      if (mag > DEADZONE) {
        const scale = (mag - DEADZONE) / (1 - DEADZONE);
        const n = Math.min(1, scale);
        nx = (rawX / mag) * n;
        nz = (rawZ / mag) * n;
      }
    }
    joyStick.style.transform = `translate(${stickX}px, ${stickY}px)`;
    const fast = Math.hypot(nx, nz) > 0.85;
    emitMove({ x: nx, z: nz, fast });
  }

  // --- pointer handlers (multi-touch via pointerId) ---
  // Look/tap genérico (issue #33): mouse olha em qualquer metade (a
  // esquerda virava joystick e o clique num cilindro não inspecionava),
  // tap carrega as coordenadas do ponto tocado e arrastar a partir da
  // mira/rótulo gira a câmera em vez de cair numa zona morta.
  function startLook(e, pickCenter) {
    if (destroyed || !visible) return false;
    if (e.pointerType === 'mouse' && e.button !== 0) return false;
    if (lookPointerId !== null) return false;
    if (e.target.closest && e.target.closest('.avatar-controls')) return false;
    e.preventDefault();
    e.stopPropagation();
    lookPointerId = e.pointerId;
    lookPickCenter = !!pickCenter;
    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch (_) {}
    lookLast.x = e.clientX;
    lookLast.y = e.clientY;
    lookStart.x = e.clientX;
    lookStart.y = e.clientY;
    lookStart.t = performance.now();
    lookDragging = false;
    return true;
  }
  function moveLook(e) {
    if (destroyed || lookPointerId !== e.pointerId) return;
    e.preventDefault();
    if (!lookDragging) {
      const dist = Math.hypot(e.clientX - lookStart.x, e.clientY - lookStart.y);
      if (dist < SHORT_TAP_PX) return;
      lookDragging = true;
      cb.onLook(e.clientX - lookStart.x, e.clientY - lookStart.y);
    } else {
      const dx = e.clientX - lookLast.x;
      const dy = e.clientY - lookLast.y;
      if (dx !== 0 || dy !== 0) cb.onLook(dx, dy);
    }
    lookLast.x = e.clientX;
    lookLast.y = e.clientY;
  }
  function endLook(e) {
    if (lookPointerId !== e.pointerId) return;
    e.preventDefault();
    try {
      e.currentTarget?.releasePointerCapture?.(e.pointerId);
    } catch (_) {}
    const dt = performance.now() - lookStart.t;
    const dist = Math.hypot(e.clientX - lookStart.x, e.clientY - lookStart.y);
    const pickCenter = lookPickCenter;
    lookPointerId = null;
    lookPickCenter = false;
    if (!lookDragging && dt < SHORT_TAP_MS && dist < SHORT_TAP_PX) {
      cb.onPick({ clientX: e.clientX, clientY: e.clientY, center: pickCenter });
    }
    lookDragging = false;
  }
  function cancelLook(e) {
    if (lookPointerId === e.pointerId) {
      lookPointerId = null;
      lookDragging = false;
      lookPickCenter = false;
    }
  }

  function onLeftDown(e) {
    if (destroyed || !visible) return;
    if (e.pointerType === 'mouse') { startLook(e, false); return; }
    if (joystickPointerId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    joystickPointerId = e.pointerId;
    try {
      zoneLeft.setPointerCapture(e.pointerId);
    } catch (_) {}
    joyOrigin.x = e.clientX;
    joyOrigin.y = e.clientY;
    joyStart.x = e.clientX;
    joyStart.y = e.clientY;
    joyStart.t = performance.now();
    // Visual base clamped inside the viewport; vector origin stays at finger.
    const vw = typeof window !== 'undefined' ? window.innerWidth : Infinity;
    const vh = typeof window !== 'undefined' ? window.innerHeight : Infinity;
    joyEl.style.left = Math.min(Math.max(e.clientX, JOYSTICK_RADIUS), vw - JOYSTICK_RADIUS) + 'px';
    joyEl.style.top = Math.min(Math.max(e.clientY, JOYSTICK_RADIUS), vh - JOYSTICK_RADIUS) + 'px';
    joyEl.classList.add('avatar-joystick-active');
    computeVector(e.clientX, e.clientY);
  }

  function onLeftMove(e) {
    if (lookPointerId === e.pointerId) { moveLook(e); return; }
    if (destroyed || joystickPointerId !== e.pointerId) return;
    e.preventDefault();
    computeVector(e.clientX, e.clientY);
  }

  function onLeftUp(e) {
    if (lookPointerId === e.pointerId) { endLook(e); return; }
    if (joystickPointerId !== e.pointerId) return;
    e.preventDefault();
    try {
      zoneLeft.releasePointerCapture(e.pointerId);
    } catch (_) {}
    joystickPointerId = null;
    zeroMove();
    // Tap curto sem arrastar na metade esquerda inspeciona o ponto
    // tocado; arrastar continua sendo joystick (issue #33).
    const dt = performance.now() - joyStart.t;
    const dist = Math.hypot(e.clientX - joyStart.x, e.clientY - joyStart.y);
    if (dt < SHORT_TAP_MS && dist < SHORT_TAP_PX) {
      cb.onPick({ clientX: e.clientX, clientY: e.clientY, center: false });
    }
  }

  function onRightDown(e) { startLook(e, false); }
  function onRightMove(e) { moveLook(e); }
  function onRightUp(e) { endLook(e); }

  // cancel (e.g. browser gesture)
  function onLeftCancel(e) {
    cancelLook(e);
    if (joystickPointerId === e.pointerId) {
      joystickPointerId = null;
      zeroMove();
    }
  }
  function onRightCancel(e) { cancelLook(e); }

  zoneLeft.addEventListener('pointerdown', onLeftDown);
  zoneLeft.addEventListener('pointermove', onLeftMove);
  zoneLeft.addEventListener('pointerup', onLeftUp);
  zoneLeft.addEventListener('pointercancel', onLeftCancel);
  zoneLeft.addEventListener('lostpointercapture', onLeftCancel);

  zoneRight.addEventListener('pointerdown', onRightDown);
  zoneRight.addEventListener('pointermove', onRightMove);
  zoneRight.addEventListener('pointerup', onRightUp);
  zoneRight.addEventListener('pointercancel', onRightCancel);
  zoneRight.addEventListener('lostpointercapture', onRightCancel);

  // buttons: stopPropagation so they never hit zones
  function stop(e) {
    e.stopPropagation();
  }
  function onBtnView(e) {
    e.preventDefault();
    e.stopPropagation();
    cb.onToggleView();
  }
  function onBtnExit(e) {
    e.preventDefault();
    e.stopPropagation();
    cb.onExit();
  }
  function onBtnPL(e) {
    e.preventDefault();
    e.stopPropagation();
    cb.onPointerLock();
  }
  btnView.addEventListener('pointerdown', stop);
  btnExit.addEventListener('pointerdown', stop);
  btnPL.addEventListener('pointerdown', stop);
  btnView.addEventListener('click', onBtnView);
  btnExit.addEventListener('click', onBtnExit);
  btnPL.addEventListener('click', onBtnPL);

  // Mira/rótulo: tap inspeciona o centro; arrastar a partir deles gira
  // a câmera (antes eram zona morta de 28 px no meio da tela, #33).
  function onCrosshairDown(e) { startLook(e, true); }
  for (const el of [crosshair, crossLabel]) {
    el.addEventListener('pointerdown', onCrosshairDown);
    el.addEventListener('pointermove', moveLook);
    el.addEventListener('pointerup', endLook);
    el.addEventListener('pointercancel', cancelLook);
    el.addEventListener('lostpointercapture', cancelLook);
  }

  // --- public API ---
  function setView(mode) {
    if (mode !== 'first' && mode !== 'third') return;
    viewMode = mode;
    btnView.textContent = viewMode === 'first' ? '3ª pessoa' : '1ª pessoa';
    btnView.classList.toggle('avatar-btn-active', viewMode === 'first');
  }

  function setZoneName(name) {
    if (name == null || name === '') {
      zoneNameEl.textContent = '';
      zoneNameEl.classList.remove('avatar-zone-visible');
    } else {
      zoneNameEl.textContent = String(name);
      zoneNameEl.classList.add('avatar-zone-visible');
    }
  }

  function setCrosshair({ active, label } = {}) {
    crosshair.classList.toggle('avatar-crosshair-active', !!active);
    if (label == null || label === '') {
      crossLabel.textContent = '';
      crossLabel.classList.remove('avatar-label-visible');
    } else {
      crossLabel.textContent = String(label);
      crossLabel.classList.add('avatar-label-visible');
    }
  }

  function show(opts = {}) {
    if (destroyed) return;
    visible = true;
    overlay.classList.remove('avatar-hidden');
    overlay.classList.add('avatar-visible');
    if (opts.view) setView(opts.view);
    if ('zoneName' in opts) setZoneName(opts.zoneName);
    const coarse = typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    if (coarse) {
      hintEl.classList.add('avatar-hint-visible');
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        hintEl.classList.remove('avatar-hint-visible');
        hintTimer = null;
      }, 4000);
    }
  }

  function hide() {
    if (destroyed) return;
    visible = false;
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    hintEl.classList.remove('avatar-hint-visible');
    overlay.classList.add('avatar-hidden');
    overlay.classList.remove('avatar-visible');
    // release any active pointers
    joystickPointerId = null;
    lookPointerId = null;
    lookDragging = false;
    lookPickCenter = false;
    // Contract: always zero and emit on hide
    joyStick.style.transform = 'translate(0px, 0px)';
    joyEl.classList.remove('avatar-joystick-active');
    joyEl.style.left = '';
    joyEl.style.top = '';
    move = { x: 0, z: 0, fast: false };
    cb.onMoveVector({ x: 0, z: 0, fast: false });
  }

  function getMoveVector() {
    return { x: move.x, z: move.z, fast: move.fast };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    visible = false;
    zoneLeft.removeEventListener('pointerdown', onLeftDown);
    zoneLeft.removeEventListener('pointermove', onLeftMove);
    zoneLeft.removeEventListener('pointerup', onLeftUp);
    zoneLeft.removeEventListener('pointercancel', onLeftCancel);
    zoneLeft.removeEventListener('lostpointercapture', onLeftCancel);
    zoneRight.removeEventListener('pointerdown', onRightDown);
    zoneRight.removeEventListener('pointermove', onRightMove);
    zoneRight.removeEventListener('pointerup', onRightUp);
    zoneRight.removeEventListener('pointercancel', onRightCancel);
    zoneRight.removeEventListener('lostpointercapture', onRightCancel);
    btnView.removeEventListener('pointerdown', stop);
    btnExit.removeEventListener('pointerdown', stop);
    btnPL.removeEventListener('pointerdown', stop);
    btnView.removeEventListener('click', onBtnView);
    btnExit.removeEventListener('click', onBtnExit);
    btnPL.removeEventListener('click', onBtnPL);
    for (const el of [crosshair, crossLabel]) {
      el.removeEventListener('pointerdown', onCrosshairDown);
      el.removeEventListener('pointermove', moveLook);
      el.removeEventListener('pointerup', endLook);
      el.removeEventListener('pointercancel', cancelLook);
      el.removeEventListener('lostpointercapture', cancelLook);
    }
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    joystickPointerId = null;
    lookPointerId = null;
    // Never leave a stale non-zero vector behind on teardown.
    if (move.x !== 0 || move.z !== 0 || move.fast) {
      move = { x: 0, z: 0, fast: false };
      cb.onMoveVector({ x: 0, z: 0, fast: false });
    }
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }

  // Born hidden (overlay already carries avatar-hidden); no spurious
  // onMoveVector emission — the callback fires on change only.

  return {
    show,
    hide,
    setView,
    setZoneName,
    setCrosshair,
    getMoveVector,
    destroy,
  };
}
