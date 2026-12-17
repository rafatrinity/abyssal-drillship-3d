const WALK_SPEED = 2.2;
const FAST_SPEED = 4.5;
const ACCELERATION = 12;
const DECELERATION = 14;
// Arranque mínimo ao começar a andar: sem ele um toque curto de WASD
// (50 ms) deslocava ~1 cm — invisível no teste geral v5.7.0 (#31).
const MIN_INPUT_SPEED = 0.9;
const AVATAR_RADIUS = 0.35;
const PICK_DISTANCE = 10;
const PICK_INTERVAL = 0.1;
const LOOK_SENSITIVITY = 0.004;
const PITCH_LIMIT = 1.35;
const CAMERA_DISTANCE = 4.2;
const CAMERA_SHOULDER = 0.55;
const CAMERA_MIN_DISTANCE = 1.1;
const OCCLUSION_STEP = 0.08;
// "Visão Geral" sai para órbita ampla/elevada, não rente ao convés (#31).
const EXIT_MIN_DISTANCE = 48;
const EXIT_MAX_DISTANCE = 340;
const EXIT_MIN_ELEVATION = 0.34; // componente y mínima da direção (~20°)

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function copyVector(vector) {
  return { x: vector.x, y: vector.y, z: vector.z };
}

function rotateVector(vector, quaternion) {
  const q = quaternion || { x: 0, y: 0, z: 0, w: 1 };
  const tx = 2 * (q.y * vector.z - q.z * vector.y);
  const ty = 2 * (q.z * vector.x - q.x * vector.z);
  const tz = 2 * (q.x * vector.y - q.y * vector.x);
  return {
    x: vector.x + q.w * tx + q.y * tz - q.z * ty,
    y: vector.y + q.w * ty + q.z * tx - q.x * tz,
    z: vector.z + q.w * tz + q.x * ty - q.y * tx,
  };
}

export function createAvatarController(deps) {
  const {
    camera, controls, canvas, nav, ui, avatar, setAvatarPose,
    getShipTransform, onEnter, onExit, onPick, pickAtCenter,
  } = deps;
  const orbitUp = camera.up ? copyVector(camera.up) : { x: 0, y: 1, z: 0 };
  const state = {
    mode: 'orbit', view: 'third', x: 0, y: 20, z: 0,
    yaw: 0, pitch: 0, zoneName: null, zoneId: null, speed: 0,
  };
  const keys = new Set();
  let phase = 0;
  let lookDX = 0;
  let lookDY = 0;
  let pickElapsed = 0;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let pointerMoved = false;
  let pointerLockChange = null;
  let orbitSnapshot = null;
  let disposed = false;
  // Última direção de marcha: ao soltar a tecla o avatar desliza
  // desacelerando nessa direção em vez de parar seco no lugar (#31).
  let lastDirectionX = 1;
  let lastDirectionZ = 0;

  function toWorld(point, transform = getShipTransform?.() || {}) {
    const rotated = rotateVector(point, transform.quaternion);
    const position = transform.position || { x: 0, y: 0, z: 0 };
    return {
      x: rotated.x + position.x,
      y: rotated.y + position.y,
      z: rotated.z + position.z,
    };
  }

  function updateCamera() {
    const transform = getShipTransform?.() || {};
    const forward = {
      x: Math.cos(state.yaw) * Math.cos(state.pitch),
      y: Math.sin(state.pitch),
      z: -Math.sin(state.yaw) * Math.cos(state.pitch),
    };
    let localPosition;
    if (state.view === 'first') {
      localPosition = { x: state.x, y: state.y + 1.62, z: state.z };
    } else {
      // Anti-oclusão 2.5D: se o segmento avatar→câmera cruza footprint
      // de equipamento (nav.isWalkable), encurta a câmera até o trecho
      // ficar livre e sobe um pouco, em vez de nascer dentro/colada num
      // tanque escondendo o avatar (teste geral v5.7.0, issue #31).
      const offsetX = -Math.cos(state.yaw) * CAMERA_DISTANCE +
        Math.sin(state.yaw) * CAMERA_SHOULDER;
      const offsetZ = Math.sin(state.yaw) * CAMERA_DISTANCE +
        Math.cos(state.yaw) * CAMERA_SHOULDER;
      let scale = 1;
      if (typeof nav.isWalkable === 'function') {
        const rayLen = Math.hypot(offsetX, offsetZ);
        const dirX = rayLen > 1e-6 ? offsetX / rayLen : 0;
        const dirZ = rayLen > 1e-6 ? offsetZ / rayLen : 0;
        const steps = Math.max(1, Math.ceil(rayLen / OCCLUSION_STEP));
        let clearDist = rayLen;
        for (let i = 1; i <= steps; i++) {
          const d = Math.min(rayLen, i * OCCLUSION_STEP);
          if (!nav.isWalkable(state.x + dirX * d, state.z + dirZ * d, 0.1, state.y)) {
            clearDist = Math.max(CAMERA_MIN_DISTANCE, d - OCCLUSION_STEP);
            break;
          }
        }
        scale = rayLen > 1e-6 ? clamp(clearDist / rayLen, CAMERA_MIN_DISTANCE / rayLen, 1) : 1;
      }
      localPosition = {
        x: state.x + offsetX * scale,
        y: state.y + 1.7 + (1 - scale) * 0.8,
        z: state.z + offsetZ * scale,
      };
    }
    const localTarget = {
      x: localPosition.x + forward.x * 10,
      y: localPosition.y + forward.y * 10,
      z: localPosition.z + forward.z * 10,
    };
    const worldPosition = toWorld(localPosition, transform);
    const worldTarget = toWorld(localTarget, transform);
    const worldUp = rotateVector({ x: 0, y: 1, z: 0 }, transform.quaternion);
    camera.up?.set(worldUp.x, worldUp.y, worldUp.z);
    camera.position.set(worldPosition.x, worldPosition.y, worldPosition.z);
    camera.lookAt(worldTarget.x, worldTarget.y, worldTarget.z);
    controls.target.set(worldTarget.x, worldTarget.y, worldTarget.z);
    if (avatar) {
      avatar.position.set(state.x, state.y, state.z);
      avatar.rotation.y = state.yaw;
    }
  }

  function setViewMode(view) {
    if (view !== 'third' && view !== 'first') return;
    state.view = view;
    if (state.mode === 'avatar') {
      camera.near = 0.12;
      camera.updateProjectionMatrix();
      updateCamera();
      setAvatarPose?.({ speed: state.speed, phase, firstPerson: view === 'first' });
    }
    ui.setView(view);
  }

  function enter(spawn) {
    if (disposed || state.mode === 'avatar') return;
    const selected = spawn || nav.NAV_SPAWNS[0];
    if (!selected) return;
    orbitSnapshot = {
      cameraPosition: copyVector(camera.position),
      target: copyVector(controls.target),
      up: copyVector(camera.up),
      near: Number.isFinite(camera.near) && camera.near > 0 ? camera.near : 0.5,
      controlsEnabled: controls.enabled,
    };
    if (typeof controls.update === 'function') {
      const damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = damping;
    }
    state.x = selected.x;
    state.y = selected.y;
    state.z = selected.z;
    state.yaw = Number.isFinite(selected.yaw) ? selected.yaw : 0;
    state.pitch = 0;
    state.zoneId = selected.zoneId || selected.zone || null;
    state.zoneName = nav.getZoneName(selected) || selected.name || null;
    state.speed = 0;
    lastDirectionX = Math.cos(state.yaw);
    lastDirectionZ = -Math.sin(state.yaw);
    state.mode = 'avatar';
    keys.clear();
    lookDX = 0;
    lookDY = 0;
    pointerId = null;
    pointerMoved = false;
    controls.enabled = false;
    camera.near = 0.12;
    camera.updateProjectionMatrix();
    onEnter?.();
    ui.setView(state.view);
    ui.show({ view: state.view, zoneName: state.zoneName });
    setAvatarPose?.({ speed: 0, phase, firstPerson: state.view === 'first' });
    updateCamera();
    pickElapsed = 0;
  }

  function exit() {
    if (state.mode !== 'avatar') return;
    state.mode = 'orbit';
    state.speed = 0;
    state.view = 'third';
    keys.clear();
    lookDX = 0;
    lookDY = 0;
    pointerId = null;
    pointerMoved = false;
    if (globalThis.document?.pointerLockElement === canvas) {
      globalThis.document.exitPointerLock?.();
    }

    controls.enabled = orbitSnapshot?.controlsEnabled ?? true;
    camera.near = Number.isFinite(orbitSnapshot?.near) && orbitSnapshot.near > 0
      ? orbitSnapshot.near
      : 0.5;
    camera.updateProjectionMatrix();
    setAvatarPose?.({ speed: 0, phase, firstPerson: false });
    ui.setView('third');

    const transform = getShipTransform?.() || {};
    const target = toWorld({ x: state.x, y: state.y + 1.3, z: state.z }, transform);
    const oldTarget = orbitSnapshot?.target || target;
    const oldPosition = orbitSnapshot?.cameraPosition || target;
    let dx = oldPosition.x - oldTarget.x;
    let dy = oldPosition.y - oldTarget.y;
    let dz = oldPosition.z - oldTarget.z;
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-6) {
      const back = rotateVector({
        x: -Math.cos(state.yaw), y: 0, z: Math.sin(state.yaw),
      }, transform.quaternion);
      dx = back.x;
      dy = back.y;
      dz = back.z;
    } else {
      dx /= length;
      dy /= length;
      dz /= length;
    }
    // Órbita ampla em torno do avatar: reaproveita a direção de onde o
    // usuário veio, mas com distância/elevação mínimas de visão geral —
    // antes saía a 8 m rente ao convés e exigia Recentrar (#31).
    if (dy < EXIT_MIN_ELEVATION) {
      const horizontal = Math.hypot(dx, dz);
      const scale = horizontal > 1e-6
        ? Math.sqrt(1 - EXIT_MIN_ELEVATION ** 2) / horizontal : 0;
      dx *= scale;
      dz *= scale;
      dy = EXIT_MIN_ELEVATION;
      if (horizontal <= 1e-6) dx = Math.sqrt(1 - EXIT_MIN_ELEVATION ** 2);
    }
    const exitDistance = clamp(length, EXIT_MIN_DISTANCE, EXIT_MAX_DISTANCE);
    camera.position.set(
      target.x + dx * exitDistance,
      target.y + dy * exitDistance,
      target.z + dz * exitDistance,
    );
    camera.up?.set(
      orbitSnapshot?.up.x ?? orbitUp.x,
      orbitSnapshot?.up.y ?? orbitUp.y,
      orbitSnapshot?.up.z ?? orbitUp.z,
    );
    camera.lookAt(target.x, target.y, target.z);
    controls.target.set(target.x, target.y, target.z);
    if (typeof controls.update === 'function') {
      const damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = damping;
    }
    ui.hide();
    onExit?.();
    orbitSnapshot = null;
  }

  function toggleView() {
    setViewMode(state.view === 'third' ? 'first' : 'third');
  }

  function getState() {
    const { mode, view, x, y, z, yaw, pitch, zoneName, speed } = state;
    return { mode, view, x, y, z, yaw, pitch, zoneName, speed };
  }

  function isTypingTarget(target) {
    return target?.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '');
  }

  function handleKeyDown(event) {
    if (state.mode !== 'avatar' || isTypingTarget(event.target)) return;
    // Segurar V/Esc não pode alternar/sair repetidamente via auto-repeat.
    if (event.repeat && (event.key === 'Escape' || event.key.toLowerCase() === 'v')) return;
    if (event.key === 'Escape') {
      if (globalThis.document?.pointerLockElement === canvas) {
        globalThis.document.exitPointerLock?.();
      } else {
        exit();
      }
      event.preventDefault();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'v') {
      toggleView();
      event.preventDefault();
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'shift'].includes(key)) {
      keys.add(key);
      event.preventDefault();
    }
  }

  function handleKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function handleBlur() {
    keys.clear();
  }

  function handlePointerDown(event) {
    if (state.mode !== 'avatar' || event.pointerType !== 'mouse' || event.button !== 0) return;
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    pointerMoved = false;
    canvas.setPointerCapture?.(pointerId);
  }

  function handlePointerMove(event) {
    if (state.mode !== 'avatar') return;
    if (globalThis.document?.pointerLockElement === canvas) {
      lookDX += event.movementX || 0;
      lookDY += event.movementY || 0;
      return;
    }
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    if (Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) > 6) {
      pointerMoved = true;
    }
    lookDX += dx;
    lookDY += dy;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  }

  function handlePointerUp(event) {
    if (event.pointerId !== pointerId) return;
    canvas.releasePointerCapture?.(pointerId);
    pointerId = null;
    if (!pointerMoved) {
      const hit = pickAtCenter?.(PICK_DISTANCE);
      onPick?.(hit && hit.distance <= PICK_DISTANCE ? hit.partId : null);
    }
    pointerMoved = false;
  }

  function handlePointerCancel(event) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    pointerMoved = false;
  }

  function handlePointerLockChange() {
    if (globalThis.document?.pointerLockElement !== canvas) pointerId = null;
  }

  function update(dt, input = {}) {
    if (disposed || state.mode !== 'avatar') return;
    const frame = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    const keyX = Number(keys.has('d') || keys.has('arrowright')) -
      Number(keys.has('a') || keys.has('arrowleft'));
    const keyZ = Number(keys.has('w') || keys.has('arrowup')) -
      Number(keys.has('s') || keys.has('arrowdown'));
    const moveX = clamp((Number(input.moveX) || 0) + keyX, -1, 1);
    const moveZ = clamp((Number(input.moveZ) || 0) + keyZ, -1, 1);
    const magnitude = Math.min(1, Math.hypot(moveX, moveZ));
    const targetSpeed = magnitude * (input.fast || keys.has('shift') ? FAST_SPEED : WALK_SPEED);
    // Arranque: parado + input ⇒ já sai a MIN_INPUT_SPEED (limitado ao
    // alvo analógico), para toque curto virar passo perceptível (#31).
    if (magnitude > 0 && state.speed < MIN_INPUT_SPEED) {
      state.speed = Math.min(MIN_INPUT_SPEED, targetSpeed);
    }
    const speedDelta = targetSpeed - state.speed;
    const rate = speedDelta > 0 ? ACCELERATION : DECELERATION;
    state.speed += clamp(speedDelta, -rate * frame, rate * frame);

    const dxLook = (Number(input.lookDX) || 0) + lookDX;
    const dyLook = (Number(input.lookDY) || 0) + lookDY;
    lookDX = 0;
    lookDY = 0;
    state.yaw -= dxLook * LOOK_SENSITIVITY;
    state.pitch = clamp(state.pitch - dyLook * LOOK_SENSITIVITY, -PITCH_LIMIT, PITCH_LIMIT);

    let travelled = 0;
    // Move também desacelerando após soltar a tecla/joystick (#31).
    if ((magnitude > 0 || state.speed > 0.01) && frame > 0) {
      let directionX = lastDirectionX;
      let directionZ = lastDirectionZ;
      if (magnitude > 0) {
        const inputLength = Math.hypot(moveX, moveZ);
        directionX = (
          Math.cos(state.yaw) * moveZ + Math.sin(state.yaw) * moveX
        ) / inputLength;
        directionZ = (
          -Math.sin(state.yaw) * moveZ + Math.cos(state.yaw) * moveX
        ) / inputLength;
        lastDirectionX = directionX;
        lastDirectionZ = directionZ;
      }
      const beforeX = state.x;
      const beforeZ = state.z;
      const next = nav.resolveMove(
        { x: state.x, y: state.y, z: state.z, yaw: state.yaw, zoneId: state.zoneId },
        directionX * state.speed * frame,
        directionZ * state.speed * frame,
        AVATAR_RADIUS,
      );
      state.x = next.x;
      state.y = next.y;
      state.z = next.z;
      state.yaw = next.yaw;
      state.zoneId = next.zoneId;
      travelled = Math.hypot(state.x - beforeX, state.z - beforeZ);
      const nextZoneName = nav.getZoneName(next) || null;
      if (nextZoneName !== state.zoneName) {
        state.zoneName = nextZoneName;
        ui.setZoneName(state.zoneName);
      }
    }
    phase += travelled * 2.7;
    const poseSpeed = frame > 0 ? travelled / frame : 0;
    setAvatarPose?.({ speed: poseSpeed, phase, dt: frame, firstPerson: state.view === 'first' });
    updateCamera();

    pickElapsed += frame;
    if (pickElapsed + 1e-9 >= PICK_INTERVAL) {
      pickElapsed -= PICK_INTERVAL;
      const hit = pickAtCenter?.(PICK_DISTANCE);
      const nearby = hit && hit.distance <= PICK_DISTANCE ? hit : null;
      ui.setCrosshair({ active: true, label: nearby?.name || null });
    }
  }

  function dispose() {
    if (disposed) return;
    exit();
    disposed = true;
    keys.clear();
    canvas.removeEventListener('pointerdown', handlePointerDown);
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('pointerup', handlePointerUp);
    canvas.removeEventListener('pointercancel', handlePointerCancel);
    globalThis.removeEventListener?.('keydown', handleKeyDown);
    globalThis.removeEventListener?.('keyup', handleKeyUp);
    globalThis.removeEventListener?.('blur', handleBlur);
    if (pointerLockChange) {
      globalThis.document?.removeEventListener('pointerlockchange', pointerLockChange);
    }
  }

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerCancel);
  globalThis.addEventListener?.('keydown', handleKeyDown);
  globalThis.addEventListener?.('keyup', handleKeyUp);
  globalThis.addEventListener?.('blur', handleBlur);
  if (globalThis.document?.addEventListener) {
    pointerLockChange = handlePointerLockChange;
    globalThis.document.addEventListener('pointerlockchange', pointerLockChange);
  }

  return { enter, exit, toggleView, setViewMode, update, getState, dispose };
}
