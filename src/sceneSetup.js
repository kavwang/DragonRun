import * as THREE from 'three';
import { CONFIG } from './config.js';

export function createSceneContext(
  container,
  { onPresetChange, onCanvasTap, onSwipe, onSwipeEnd } = {}
) {
  if (!container) {
    throw new Error('createSceneContext requires a valid container element.');
  }

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.cursor = 'grab';

  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.COLORS.SKY);
  scene.fog = new THREE.Fog(
    CONFIG.COLORS.SKY,
    CONFIG.COLORS.FOG_NEAR,
    CONFIG.COLORS.FOG_FAR
  );

  const hemiLight = new THREE.HemisphereLight(
    CONFIG.COLORS.HEMI_SKY,
    CONFIG.COLORS.HEMI_GROUND,
    0.95
  );
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(CONFIG.COLORS.SUN_LIGHT, 1.35);
  dirLight.position.set(16, 28, 12);
  dirLight.target.position.set(0, 0, -14);
  scene.add(dirLight);
  scene.add(dirLight.target);

  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 90;
  dirLight.shadow.camera.left = -16;
  dirLight.shadow.camera.right = 16;
  dirLight.shadow.camera.top = 24;
  dirLight.shadow.camera.bottom = -16;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.02;

  const camera = new THREE.PerspectiveCamera(
    CONFIG.CAMERA.FOV_MIN,
    width / height,
    CONFIG.CAMERA.NEAR,
    CONFIG.CAMERA.FAR
  );

  const presets = CONFIG.CAMERA_PRESETS;
  let presetIndex = 0;

  let yawOffset = 0;
  let pitchOffset = 0;
  let zoomScale = 1.0;

  let dragging = false;
  let activePointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let totalDragDist = 0;

  // Touch gesture tracking (1-finger continuous chain-swipe gameplay, 2-finger pinch/orbit camera)
  const activeTouches = new Map();
  let touchStartPos = null;
  let touchAnchor = null;
  let touchSwipeFired = false;
  let touchHoldingDown = false;
  let pinchPrevDist = 0;
  let pinchPrevMidX = 0;
  let pinchPrevMidY = 0;

  let currentCamX = presets[0].offsetX;
  let currentCamY = presets[0].offsetY;
  let currentCamZ = presets[0].offsetZ;
  let currentLookX = 0;
  let currentLookY = presets[0].lookY;
  let currentLookZ = presets[0].lookZ;
  let currentFov = CONFIG.CAMERA.FOV_MIN;
  let shakeIntensity = 0;

  camera.position.set(currentCamX, currentCamY, currentCamZ);
  camera.lookAt(currentLookX, currentLookY, currentLookZ);

  function getCameraPreset() {
    return presets[presetIndex];
  }

  function resetOrbit() {
    yawOffset = 0;
    pitchOffset = 0;
    zoomScale = 1.0;
  }

  function setCameraPreset(index, { keepOrbit = false } = {}) {
    const count = presets.length;
    presetIndex = ((Math.trunc(index) || 0) % count + count) % count;
    if (!keepOrbit) {
      resetOrbit();
    }
    const preset = presets[presetIndex];
    onPresetChange?.(preset, presetIndex);
    return preset;
  }

  function cycleCameraPreset() {
    return setCameraPreset(presetIndex + 1);
  }

  function addShake(intensity = 0.25) {
    shakeIntensity = Math.min(1.1, Math.max(shakeIntensity, intensity));
  }

  function getOrbitState() {
    return Object.freeze({
      presetId: presets[presetIndex].id,
      presetLabel: presets[presetIndex].label,
      presetIndex,
      firstPerson: presets[presetIndex].firstPerson,
      yawOffset,
      pitchOffset,
      zoomScale,
    });
  }

  function updateCamera(
    dinoX = 0,
    dinoY = 0,
    dt = 0,
    { speed = CONFIG.BASE_SPEED, dashActive = false, isDucking = false } = {}
  ) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    const preset = presets[presetIndex];
    const alpha = safeDt === 0 ? 1 : 1 - Math.exp(-CONFIG.CAMERA.SMOOTH_RATE * safeDt);

    let targetCamX;
    let targetCamY;
    let targetCamZ;
    let targetLookX;
    let targetLookY;
    let targetLookZ;

    const portraitBoost =
      camera.aspect < 0.88 ? Math.min(1, (0.88 - camera.aspect) / 0.45) : 0;

    if (preset.firstPerson) {
      const duckOffset = isDucking ? -0.78 : 0;
      const headX = dinoX;
      const headY = Math.max(0.85, dinoY + preset.offsetY + duckOffset);
      const headZ = CONFIG.PLAYER_Z + preset.offsetZ;

      targetCamX = headX;
      targetCamY = headY;
      targetCamZ = headZ;

      const lookDist = 18;
      const fpYaw = Math.max(-1.05, Math.min(1.05, yawOffset));
      const fpPitch = Math.max(-0.45, Math.min(0.45, pitchOffset));
      targetLookX = headX - Math.sin(fpYaw) * lookDist;
      targetLookY = headY - 0.15 + Math.sin(fpPitch) * lookDist * 0.7;
      targetLookZ = headZ - Math.cos(fpYaw) * lookDist;
    } else {
      const pivotX = dinoX * preset.followX;
      const pivotY = 1.2 + dinoY * preset.followY;
      const pivotZ = CONFIG.PLAYER_Z;

      const baseDx = preset.offsetX;
      const baseDy = preset.offsetY - 1.2;
      const baseDz = preset.offsetZ;

      const baseRadius = Math.hypot(baseDx, baseDy, baseDz);
      const baseYaw = Math.atan2(baseDx, baseDz);
      const horiz = Math.hypot(baseDx, baseDz);
      const basePitch = Math.atan2(baseDy, horiz);

      const yaw = baseYaw + yawOffset;
      const pitch = Math.max(
        -0.12,
        Math.min(1.18, basePitch + pitchOffset)
      );
      const radius = baseRadius * zoomScale * (1 + portraitBoost * 0.34);

      const cosPitch = Math.cos(pitch);
      targetCamX = pivotX + Math.sin(yaw) * cosPitch * radius;
      targetCamY = Math.max(
        CONFIG.CAMERA.MIN_HEIGHT,
        pivotY + Math.sin(pitch) * radius
      );
      targetCamZ = pivotZ + Math.cos(yaw) * cosPitch * radius;

      targetLookX = dinoX * preset.lookX;
      targetLookY = preset.lookY + dinoY * preset.lookYFactor;
      targetLookZ = preset.lookZ;
    }

    currentCamX += (targetCamX - currentCamX) * alpha;
    currentCamY += (targetCamY - currentCamY) * alpha;
    currentCamZ += (targetCamZ - currentCamZ) * alpha;
    currentLookX += (targetLookX - currentLookX) * alpha;
    currentLookY += (targetLookY - currentLookY) * alpha;
    currentLookZ += (targetLookZ - currentLookZ) * alpha;

    // Dynamic FOV scaling with speed & Golden Apple dash
    const speedRatio = Math.max(
      0,
      Math.min(1, (speed - CONFIG.BASE_SPEED) / (CONFIG.MAX_SPEED - CONFIG.BASE_SPEED))
    );
    const targetFov =
      CONFIG.CAMERA.FOV_MIN +
      speedRatio * (CONFIG.CAMERA.FOV_MAX - CONFIG.CAMERA.FOV_MIN) +
      (dashActive ? CONFIG.CAMERA.FOV_DASH_BONUS : 0) +
      portraitBoost * 12;

    if (Math.abs(targetFov - currentFov) > 0.02) {
      const fovAlpha = safeDt === 0 ? 1 : 1 - Math.exp(-5.0 * safeDt);
      currentFov += (targetFov - currentFov) * fovAlpha;
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    // Apply decaying camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (shakeIntensity > 0.005) {
      shakeX = (Math.random() * 2 - 1) * shakeIntensity;
      shakeY = (Math.random() * 2 - 1) * shakeIntensity;
      shakeIntensity *= safeDt === 0 ? 0 : Math.exp(-11.0 * safeDt);
      if (shakeIntensity <= 0.005) {
        shakeIntensity = 0;
      }
    }

    camera.position.set(currentCamX + shakeX, Math.max(CONFIG.CAMERA.MIN_HEIGHT * 0.7, currentCamY + shakeY), currentCamZ);
    camera.lookAt(currentLookX, currentLookY, currentLookZ);
  }

  function resize() {
    const nextW = Math.max(1, container.clientWidth || window.innerWidth);
    const nextH = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = nextW / nextH;
    camera.updateProjectionMatrix();
    renderer.setSize(nextW, nextH);
  }

  function getTwoTouchMetrics() {
    const pts = Array.from(activeTouches.values());
    const a = pts[0];
    const b = pts[1];
    return {
      dist: Math.hypot(b.x - a.x, b.y - a.y),
      midX: (a.x + b.x) * 0.5,
      midY: (a.y + b.y) * 0.5,
    };
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch') {
      activeTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        renderer.domElement.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture errors
      }
      if (activeTouches.size === 1) {
        touchStartPos = { x: event.clientX, y: event.clientY };
        touchAnchor = { x: event.clientX, y: event.clientY };
        touchSwipeFired = false;
        touchHoldingDown = false;
      } else if (activeTouches.size === 2) {
        if (touchHoldingDown) {
          onSwipeEnd?.('down');
          touchHoldingDown = false;
        }
        const m = getTwoTouchMetrics();
        pinchPrevDist = m.dist;
        pinchPrevMidX = m.midX;
        pinchPrevMidY = m.midY;
        touchStartPos = null;
        touchAnchor = null;
        touchSwipeFired = true;
      }
      return;
    }

    if (event.button !== 0 && event.button !== 2) {
      return;
    }
    dragging = true;
    activePointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    totalDragDist = 0;
    renderer.domElement.style.cursor = 'grabbing';
    try {
      renderer.domElement.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic pointer events without capture support
    }
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch') {
      if (!activeTouches.has(event.pointerId)) {
        return;
      }
      activeTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (activeTouches.size === 2) {
        const m = getTwoTouchMetrics();
        if (pinchPrevDist > 12) {
          const zoomDelta = (pinchPrevDist - m.dist) * 0.0042;
          zoomScale = Math.max(
            CONFIG.CAMERA.ZOOM_MIN,
            Math.min(CONFIG.CAMERA.ZOOM_MAX, zoomScale + zoomDelta)
          );
        }
        const mdx = m.midX - pinchPrevMidX;
        const mdy = m.midY - pinchPrevMidY;
        yawOffset = Math.max(
          -CONFIG.CAMERA.ORBIT_YAW_LIMIT,
          Math.min(CONFIG.CAMERA.ORBIT_YAW_LIMIT, yawOffset - mdx * 0.0065)
        );
        pitchOffset = Math.max(
          CONFIG.CAMERA.ORBIT_PITCH_MIN,
          Math.min(CONFIG.CAMERA.ORBIT_PITCH_MAX, pitchOffset + mdy * 0.0055)
        );
        pinchPrevDist = m.dist;
        pinchPrevMidX = m.midX;
        pinchPrevMidY = m.midY;
        return;
      }

      if (activeTouches.size === 1 && touchAnchor) {
        const dx = event.clientX - touchAnchor.x;
        const dy = event.clientY - touchAnchor.y;
        const dist = Math.hypot(dx, dy);
        const threshold = 26;
        if (dist >= threshold) {
          touchSwipeFired = true;
          let dir;
          if (Math.abs(dx) >= Math.abs(dy)) {
            dir = dx > 0 ? 'right' : 'left';
          } else {
            dir = dy > 0 ? 'down' : 'up';
          }
          if (dir === 'down') {
            touchHoldingDown = true;
          } else if (dir === 'up' && touchHoldingDown) {
            onSwipeEnd?.('down');
            touchHoldingDown = false;
          }
          onSwipe?.(dir);
          // Reset anchor without requiring finger lift for fluid chained swipes
          touchAnchor = { x: event.clientX, y: event.clientY };
        }
      }
      return;
    }

    if (!dragging || event.pointerId !== activePointerId) {
      return;
    }
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    totalDragDist += Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY);
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;

    yawOffset = Math.max(
      -CONFIG.CAMERA.ORBIT_YAW_LIMIT,
      Math.min(CONFIG.CAMERA.ORBIT_YAW_LIMIT, yawOffset - dx * 0.0065)
    );
    pitchOffset = Math.max(
      CONFIG.CAMERA.ORBIT_PITCH_MIN,
      Math.min(CONFIG.CAMERA.ORBIT_PITCH_MAX, pitchOffset + dy * 0.0055)
    );
  }

  function onPointerUp(event) {
    if (event.pointerType === 'touch') {
      if (!activeTouches.has(event.pointerId)) {
        return;
      }
      const prev = activeTouches.get(event.pointerId);
      activeTouches.delete(event.pointerId);
      try {
        renderer.domElement.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore capture errors
      }
      if (activeTouches.size === 0) {
        if (!touchSwipeFired && touchStartPos) {
          const tapDist = Math.hypot(prev.x - touchStartPos.x, prev.y - touchStartPos.y);
          if (tapDist < 12) {
            onCanvasTap?.();
          }
        }
        if (touchHoldingDown) {
          onSwipeEnd?.('down');
          touchHoldingDown = false;
        }
        touchStartPos = null;
        touchAnchor = null;
        touchSwipeFired = false;
        pinchPrevDist = 0;
      } else if (activeTouches.size === 1) {
        pinchPrevDist = 0;
        const remaining = Array.from(activeTouches.values())[0];
        touchAnchor = { x: remaining.x, y: remaining.y };
      }
      return;
    }

    if (!dragging || event.pointerId !== activePointerId) {
      return;
    }
    dragging = false;
    try {
      renderer.domElement.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore capture errors
    }
    activePointerId = null;
    renderer.domElement.style.cursor = 'grab';

    if (totalDragDist <= 5) {
      onCanvasTap?.();
    }
  }

  function onWheel(event) {
    event.preventDefault();
    const delta = event.deltaY * 0.0012;
    zoomScale = Math.max(
      CONFIG.CAMERA.ZOOM_MIN,
      Math.min(CONFIG.CAMERA.ZOOM_MAX, zoomScale + delta)
    );
  }

  function onDoubleClick() {
    resetOrbit();
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onContextLost(event) {
    event.preventDefault();
  }

  function onContextRestored() {
    resize();
  }

  const dom = renderer.domElement;
  window.addEventListener('resize', resize);
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('dblclick', onDoubleClick);
  dom.addEventListener('contextmenu', onContextMenu);
  dom.addEventListener('webglcontextlost', onContextLost);
  dom.addEventListener('webglcontextrestored', onContextRestored);

  function dispose() {
    window.removeEventListener('resize', resize);
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointermove', onPointerMove);
    dom.removeEventListener('pointerup', onPointerUp);
    dom.removeEventListener('pointercancel', onPointerUp);
    dom.removeEventListener('wheel', onWheel);
    dom.removeEventListener('dblclick', onDoubleClick);
    dom.removeEventListener('contextmenu', onContextMenu);
    dom.removeEventListener('webglcontextlost', onContextLost);
    dom.removeEventListener('webglcontextrestored', onContextRestored);
    renderer.dispose();
    if (dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
  }

  return {
    scene,
    camera,
    renderer,
    hemiLight,
    dirLight,
    updateCamera,
    cycleCameraPreset,
    setCameraPreset,
    getCameraPreset,
    resetOrbit,
    addShake,
    getOrbitState,
    resize,
    dispose,
  };
}
