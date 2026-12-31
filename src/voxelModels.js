import * as THREE from 'three';
import { CONFIG } from './config.js';

function makeBox(
  w,
  h,
  d,
  material,
  x,
  y,
  z,
  { castShadow = true, receiveShadow = true } = {}
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function createDinoModel(textures) {
  const skinMat = new THREE.MeshLambertMaterial({ map: textures.dinoSkin });
  const bellyMat = new THREE.MeshLambertMaterial({ map: textures.dinoBelly });
  const crestMat = new THREE.MeshLambertMaterial({ color: 0xd9a441 });
  const clawMat = new THREE.MeshLambertMaterial({ color: CONFIG.COLORS.DINO_CLAW });
  const eyeWhiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const eyePupilMat = new THREE.MeshLambertMaterial({ color: CONFIG.COLORS.DINO_EYE });
  const nostrilMat = new THREE.MeshLambertMaterial({ color: 0x1a3d24 });

  const group = new THREE.Group();

  function buildLeg(xOffset) {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.78, 0.05);

    legPivot.add(makeBox(0.32, 0.42, 0.40, skinMat, 0, -0.18, 0));
    legPivot.add(makeBox(0.24, 0.36, 0.28, skinMat, 0, -0.50, 0.04));
    legPivot.add(makeBox(0.30, 0.14, 0.44, skinMat, 0, -0.71, -0.06));
    legPivot.add(makeBox(0.08, 0.08, 0.10, clawMat, -0.08, -0.74, -0.30));
    legPivot.add(makeBox(0.08, 0.08, 0.10, clawMat, 0.08, -0.74, -0.30));

    return legPivot;
  }

  const leftLegPivot = buildLeg(-0.32);
  const rightLegPivot = buildLeg(0.32);
  group.add(leftLegPivot, rightLegPivot);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.85, 0.05);
  group.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  torsoGroup.add(makeBox(0.84, 0.72, 0.96, skinMat, 0, 0.24, -0.08));
  torsoGroup.add(makeBox(0.68, 0.56, 0.16, bellyMat, 0, 0.18, -0.54));
  torsoGroup.add(makeBox(0.66, 0.14, 0.80, bellyMat, 0, -0.10, -0.06));
  torsoGroup.add(makeBox(0.16, 0.18, 0.18, crestMat, 0, 0.66, -0.26));
  torsoGroup.add(makeBox(0.16, 0.18, 0.18, crestMat, 0, 0.66, 0.02));
  torsoGroup.add(makeBox(0.16, 0.18, 0.18, crestMat, 0, 0.60, 0.30));

  function buildArm(xOffset) {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 0.28, -0.34);
    armPivot.add(makeBox(0.18, 0.34, 0.22, skinMat, 0, -0.14, -0.08));
    armPivot.add(makeBox(0.16, 0.12, 0.16, bellyMat, 0, -0.28, -0.16));
    return armPivot;
  }

  const leftArm = buildArm(-0.48);
  const rightArm = buildArm(0.48);
  bodyPivot.add(leftArm, rightArm);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.14, 0.36);
  tailPivot.add(makeBox(0.54, 0.44, 0.50, skinMat, 0, -0.02, 0.20));
  tailPivot.add(makeBox(0.36, 0.30, 0.46, skinMat, 0, 0.04, 0.60));
  tailPivot.add(makeBox(0.22, 0.18, 0.38, skinMat, 0, 0.10, 0.96));
  tailPivot.add(makeBox(0.12, 0.14, 0.16, crestMat, 0, 0.26, 0.26));
  tailPivot.add(makeBox(0.12, 0.14, 0.16, crestMat, 0, 0.22, 0.64));
  bodyPivot.add(tailPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.44, -0.44);
  bodyPivot.add(headPivot);

  headPivot.add(makeBox(0.48, 0.32, 0.38, skinMat, 0, 0.04, 0.02));
  headPivot.add(makeBox(0.68, 0.50, 0.62, skinMat, 0, 0.40, -0.16));
  headPivot.add(makeBox(0.54, 0.28, 0.48, skinMat, 0, 0.34, -0.62));
  headPivot.add(makeBox(0.14, 0.16, 0.16, crestMat, 0, 0.72, -0.04));
  headPivot.add(makeBox(0.14, 0.16, 0.16, crestMat, 0, 0.70, 0.16));

  headPivot.add(makeBox(0.06, 0.06, 0.06, nostrilMat, -0.14, 0.44, -0.87));
  headPivot.add(makeBox(0.06, 0.06, 0.06, nostrilMat, 0.14, 0.44, -0.87));

  const leftEyeWhite = makeBox(0.06, 0.14, 0.16, eyeWhiteMat, -0.35, 0.46, -0.24);
  const rightEyeWhite = makeBox(0.06, 0.14, 0.16, eyeWhiteMat, 0.35, 0.46, -0.24);
  headPivot.add(leftEyeWhite, rightEyeWhite);

  const leftPupil = makeBox(0.07, 0.08, 0.08, eyePupilMat, -0.355, 0.46, -0.26);
  const rightPupil = makeBox(0.07, 0.08, 0.08, eyePupilMat, 0.355, 0.46, -0.26);
  headPivot.add(leftPupil, rightPupil);

  const deadEyesGroup = new THREE.Group();
  for (const xSide of [-0.355, 0.355]) {
    const bar1 = makeBox(0.07, 0.04, 0.16, eyePupilMat, xSide, 0.46, -0.24, {
      castShadow: false,
      receiveShadow: false,
    });
    bar1.rotation.x = Math.PI / 4;
    const bar2 = makeBox(0.07, 0.04, 0.16, eyePupilMat, xSide, 0.46, -0.24, {
      castShadow: false,
      receiveShadow: false,
    });
    bar2.rotation.x = -Math.PI / 4;
    deadEyesGroup.add(bar1, bar2);
  }
  deadEyesGroup.visible = false;
  headPivot.add(deadEyesGroup);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.14, -0.36);
  jawPivot.add(makeBox(0.46, 0.14, 0.44, bellyMat, 0, -0.01, -0.22));
  headPivot.add(jawPivot);

  // Raiden muzzle flash cube just ahead of the snout
  const muzzleFlashMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const muzzleFlashMesh = makeBox(0.48, 0.48, 0.48, muzzleFlashMat, 0, 0.28, -1.16, {
    castShadow: false,
    receiveShadow: false,
  });
  muzzleFlashMesh.visible = false;
  headPivot.add(muzzleFlashMesh);

  // Power-up visuals
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(0, 1.05, -0.05);
  const shieldGeo = new THREE.BoxGeometry(1.72, 2.28, 2.15);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const shieldShell = new THREE.Mesh(shieldGeo, shieldMat);
  const shieldEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(shieldGeo),
    new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
  );
  shieldGroup.add(shieldShell, shieldEdges);
  shieldGroup.visible = false;
  group.add(shieldGroup);

  const goldenOrbitGroup = new THREE.Group();
  goldenOrbitGroup.position.set(0, 1.1, 0);
  const goldCubeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 4; i += 1) {
    const cube = makeBox(0.18, 0.18, 0.18, goldCubeMat, 0, 0, 0, {
      castShadow: false,
      receiveShadow: false,
    });
    goldenOrbitGroup.add(cube);
  }
  goldenOrbitGroup.visible = false;
  group.add(goldenOrbitGroup);

  const magnetOrbitGroup = new THREE.Group();
  magnetOrbitGroup.position.set(0, 1.0, 0);
  const magRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const magBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  for (let i = 0; i < 4; i += 1) {
    const cube = makeBox(0.14, 0.14, 0.14, i % 2 === 0 ? magRedMat : magBlueMat, 0, 0, 0, {
      castShadow: false,
      receiveShadow: false,
    });
    magnetOrbitGroup.add(cube);
  }
  magnetOrbitGroup.visible = false;
  group.add(magnetOrbitGroup);

  let firstPersonHidden = false;

  function setPose({
    runPhase = 0,
    isGrounded = true,
    isDucking = false,
    isDead = false,
    isReady = false,
    idleTime = 0,
    roll = 0,
    squash = 0,
    megaScale = 1,
  } = {}) {
    group.rotation.set(0, 0, 0);
    bodyPivot.rotation.set(0, 0, 0);
    jawPivot.rotation.x = 0;

    // Reset squash scale before applying current frame value * megaScale
    const clampedSquash = Math.max(-0.22, Math.min(0.26, squash));
    const ms = Math.max(0.5, Number.isFinite(megaScale) ? megaScale : 1);
    const scaleY = (1 - clampedSquash) * ms;
    const scaleXZ = (1 + clampedSquash * 0.45) * ms;
    group.scale.set(scaleXZ, scaleY, scaleXZ);

    // Subtle eye blink during idle ready state
    const blinkCycle = idleTime % 3.8;
    const isBlinking = isReady && !isDead && blinkCycle > 3.64;
    leftEyeWhite.scale.y = isBlinking ? 0.18 : 1;
    rightEyeWhite.scale.y = isBlinking ? 0.18 : 1;

    leftPupil.visible = !isDead && !isBlinking;
    rightPupil.visible = !isDead && !isBlinking;
    deadEyesGroup.visible = isDead;

    if (isDead) {
      group.scale.set(1, 1, 1);
      leftLegPivot.position.y = 0.78;
      rightLegPivot.position.y = 0.78;
      leftLegPivot.scale.set(1, 1, 1);
      rightLegPivot.scale.set(1, 1, 1);
      leftLegPivot.rotation.x = 0.35;
      rightLegPivot.rotation.x = -0.35;

      torsoGroup.scale.set(1, 1, 1);
      headPivot.position.set(0, 0.44, -0.44);
      headPivot.scale.set(1, 1, 1);
      headPivot.rotation.x = 0.18;
      jawPivot.rotation.x = -0.35;
      tailPivot.position.set(0, 0.14, 0.36);
      tailPivot.rotation.set(0.1, 0, 0);
      leftArm.rotation.x = -0.3;
      rightArm.rotation.x = -0.3;

      bodyPivot.position.set(0, 0.72, 0.05);
      bodyPivot.rotation.x = 0.22;
      group.rotation.z = 0.28;
      return;
    }

    if (isReady) {
      const breathe = Math.sin(idleTime * 2.6);
      leftLegPivot.position.y = 0.78;
      rightLegPivot.position.y = 0.78;
      leftLegPivot.scale.set(1, 1, 1);
      rightLegPivot.scale.set(1, 1, 1);
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;

      torsoGroup.scale.set(1, 1, 1);
      bodyPivot.position.set(0, 0.85 + breathe * 0.03, 0.05);
      bodyPivot.rotation.x = -0.04 + breathe * 0.025;
      headPivot.position.set(0, 0.44, -0.44);
      headPivot.scale.set(1, 1, 1);
      headPivot.rotation.x = 0.04 - breathe * 0.03;
      tailPivot.position.set(0, 0.14, 0.36);
      tailPivot.rotation.set(0.02, Math.sin(idleTime * 1.4) * 0.16, 0);
      leftArm.rotation.x = -0.18 + breathe * 0.08;
      rightArm.rotation.x = -0.18 + breathe * 0.08;
      return;
    }

    if (isDucking) {
      leftLegPivot.position.y = 0.422;
      rightLegPivot.position.y = 0.422;
      leftLegPivot.scale.set(1, 0.54, 1);
      rightLegPivot.scale.set(1, 0.54, 1);

      const stride = Math.sin(runPhase);
      leftLegPivot.rotation.x = stride * 0.42;
      rightLegPivot.rotation.x = -stride * 0.42;

      bodyPivot.position.set(0, 0.36, 0.05);
      bodyPivot.rotation.x = -0.52;
      bodyPivot.rotation.z = roll * 0.7;
      torsoGroup.scale.set(1.06, 0.60, 1.06);

      headPivot.position.set(0, 0.16, -0.52);
      headPivot.rotation.x = 0.46;
      headPivot.scale.set(1.02, 0.72, 1.02);

      tailPivot.position.set(0, 0.02, 0.36);
      tailPivot.rotation.set(0.62, Math.sin(runPhase) * 0.10, 0);

      leftArm.rotation.x = -0.5;
      rightArm.rotation.x = -0.5;
      return;
    }

    leftLegPivot.position.y = 0.78;
    rightLegPivot.position.y = 0.78;
    leftLegPivot.scale.set(1, 1, 1);
    rightLegPivot.scale.set(1, 1, 1);
    torsoGroup.scale.set(1, 1, 1);

    headPivot.position.set(0, 0.44, -0.44);
    headPivot.scale.set(1, 1, 1);
    headPivot.rotation.x = 0.05;
    tailPivot.position.set(0, 0.14, 0.36);
    bodyPivot.rotation.z = roll;
    group.rotation.z = roll * 0.35;

    if (!isGrounded) {
      bodyPivot.position.set(0, 0.85, 0.05);
      bodyPivot.rotation.x = -0.02;
      leftLegPivot.rotation.x = 0.45;
      rightLegPivot.rotation.x = -0.35;
      leftArm.rotation.x = -0.55;
      rightArm.rotation.x = -0.55;
      tailPivot.rotation.set(-0.15, 0, 0);
      return;
    }

    const stride = Math.sin(runPhase);
    leftLegPivot.rotation.x = stride * 0.65;
    rightLegPivot.rotation.x = -stride * 0.65;
    leftArm.rotation.x = -stride * 0.45;
    rightArm.rotation.x = stride * 0.45;
    bodyPivot.position.set(0, 0.85 + Math.abs(Math.cos(runPhase)) * 0.05, 0.05);
    bodyPivot.rotation.x = -0.08 + Math.sin(runPhase * 2) * 0.03;
    tailPivot.rotation.set(Math.sin(runPhase * 2) * 0.05, Math.sin(runPhase) * 0.12, 0);
  }

  function setPowerUpVisuals({
    appleRemaining = 0,
    shieldActive = false,
    magnetRemaining = 0,
    invulnRemaining = 0,
    elapsed = 0,
  } = {}) {
    // Golden apple emissive glow & orbiting cubes
    const appleOn = appleRemaining > 0;
    const appleBlink = appleRemaining > 0 && appleRemaining <= 1.0 && Math.floor(elapsed * 14) % 2 === 0;
    if (appleOn && !appleBlink) {
      const pulse = 0.45 + Math.sin(elapsed * 16) * 0.2;
      skinMat.emissive.setHex(0xd97706);
      skinMat.emissiveIntensity = pulse;
      bellyMat.emissive.setHex(0xfacc15);
      bellyMat.emissiveIntensity = pulse * 0.85;
    } else if (invulnRemaining > 0 && Math.floor(elapsed * 18) % 2 === 0) {
      skinMat.emissive.setHex(0x38bdf8);
      skinMat.emissiveIntensity = 0.45;
      bellyMat.emissive.setHex(0x7dd3fc);
      bellyMat.emissiveIntensity = 0.35;
    } else {
      skinMat.emissive.setHex(0x000000);
      skinMat.emissiveIntensity = 0;
      bellyMat.emissive.setHex(0x000000);
      bellyMat.emissiveIntensity = 0;
    }

    goldenOrbitGroup.visible = appleOn && !firstPersonHidden;
    if (appleOn) {
      for (let i = 0; i < goldenOrbitGroup.children.length; i += 1) {
        const angle = elapsed * 5.2 + (i / goldenOrbitGroup.children.length) * Math.PI * 2;
        const child = goldenOrbitGroup.children[i];
        child.position.set(
          Math.cos(angle) * 1.15,
          Math.sin(elapsed * 6.5 + i) * 0.35,
          Math.sin(angle) * 1.15
        );
        child.rotation.set(elapsed * 3, elapsed * 4, 0);
      }
    }

    shieldGroup.visible = shieldActive && !firstPersonHidden;
    if (shieldActive) {
      shieldMat.opacity = 0.19 + Math.sin(elapsed * 5.0) * 0.05;
    }

    const magnetOn = magnetRemaining > 0;
    magnetOrbitGroup.visible = magnetOn && !firstPersonHidden;
    if (magnetOn) {
      for (let i = 0; i < magnetOrbitGroup.children.length; i += 1) {
        const angle = -elapsed * 4.2 + (i / magnetOrbitGroup.children.length) * Math.PI * 2;
        const child = magnetOrbitGroup.children[i];
        child.position.set(
          Math.cos(angle) * 1.38,
          Math.cos(elapsed * 4 + i * 1.5) * 0.25,
          Math.sin(angle) * 1.38
        );
        child.rotation.y = angle;
      }
    }
  }

  function setFirstPersonHidden(hidden) {
    firstPersonHidden = Boolean(hidden);
    group.visible = !firstPersonHidden;
    if (firstPersonHidden) {
      shieldGroup.visible = false;
      goldenOrbitGroup.visible = false;
      magnetOrbitGroup.visible = false;
      muzzleFlashMesh.visible = false;
    }
  }

  function setMuzzleFlash(intensity = 0, colorHex = 0xfef08a) {
    const f = Math.max(0, Math.min(1, intensity));
    if (f <= 0.04 || firstPersonHidden) {
      muzzleFlashMesh.visible = false;
      return;
    }
    muzzleFlashMat.color.setHex(colorHex);
    muzzleFlashMat.opacity = f;
    muzzleFlashMesh.scale.setScalar(0.65 + f * 0.65);
    muzzleFlashMesh.visible = true;
  }

  function setSkin(skinId = 'classic') {
    if (skinId === 'ender') {
      skinMat.map = null;
      skinMat.color.setHex(0x1f1635);
      bellyMat.map = null;
      bellyMat.color.setHex(0x4c1d95);
      crestMat.color.setHex(0xd946ef);
      eyeWhiteMat.color.setHex(0xe879f9);
      eyePupilMat.color.setHex(0xfef08a);
    } else if (skinId === 'frost') {
      skinMat.map = null;
      skinMat.color.setHex(0x38bdf8);
      bellyMat.map = null;
      bellyMat.color.setHex(0xe0f2fe);
      crestMat.color.setHex(0xbae6fd);
      eyeWhiteMat.color.setHex(0xffffff);
      eyePupilMat.color.setHex(0x0369a1);
    } else if (skinId === 'golden') {
      skinMat.map = null;
      skinMat.color.setHex(0xfacc15);
      bellyMat.map = null;
      bellyMat.color.setHex(0xfef08a);
      crestMat.color.setHex(0xf97316);
      eyeWhiteMat.color.setHex(0xffffff);
      eyePupilMat.color.setHex(0x78350f);
    } else {
      skinMat.map = textures.dinoSkin;
      skinMat.color.setHex(0xffffff);
      bellyMat.map = textures.dinoBelly;
      bellyMat.color.setHex(0xffffff);
      crestMat.color.setHex(0xd9a441);
      eyeWhiteMat.color.setHex(0xffffff);
      eyePupilMat.color.setHex(CONFIG.COLORS.DINO_EYE);
    }
    skinMat.needsUpdate = true;
    bellyMat.needsUpdate = true;
  }

  setPose();
  return { group, setPose, setPowerUpVisuals, setFirstPersonHidden, setMuzzleFlash, setSkin };
}

export function createCactusModel(variant, textures) {
  const v = ((Math.trunc(variant) || 0) % 3 + 3) % 3;
  const cactusMat = new THREE.MeshLambertMaterial({ map: textures.cactus });
  const mats = [cactusMat];
  const group = new THREE.Group();

  if (v === 0) {
    group.add(makeBox(0.48, 1.95, 0.48, cactusMat, 0, 0.975, 0));
    group.add(makeBox(0.36, 0.28, 0.32, cactusMat, -0.42, 0.95, 0));
    group.add(makeBox(0.30, 0.62, 0.32, cactusMat, -0.48, 1.32, 0));
    group.add(makeBox(0.36, 0.28, 0.32, cactusMat, 0.42, 1.18, 0));
    group.add(makeBox(0.30, 0.56, 0.32, cactusMat, 0.48, 1.52, 0));
  } else if (v === 1) {
    group.add(makeBox(0.50, 2.12, 0.50, cactusMat, 0, 1.06, 0));
    group.add(makeBox(0.34, 0.28, 0.34, cactusMat, 0.40, 1.05, 0));
    group.add(makeBox(0.32, 0.72, 0.34, cactusMat, 0.46, 1.48, 0));
    group.add(makeBox(0.26, 0.34, 0.28, cactusMat, -0.36, 0.85, 0));
  } else {
    const bloomMat = new THREE.MeshLambertMaterial({ color: 0xe85a71 });
    mats.push(bloomMat);
    group.add(makeBox(0.46, 1.78, 0.46, cactusMat, -0.24, 0.89, 0));
    group.add(makeBox(0.40, 1.42, 0.40, cactusMat, 0.30, 0.71, 0.08));
    group.add(makeBox(0.26, 0.46, 0.28, cactusMat, -0.56, 1.15, 0));
    group.add(makeBox(0.18, 0.14, 0.18, bloomMat, -0.24, 1.85, 0));
  }

  group.userData.setHitFlash = (amount = 0) => {
    const f = Math.max(0, Math.min(1, amount));
    for (let i = 0; i < mats.length; i += 1) {
      mats[i].emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
      mats[i].emissiveIntensity = f * 0.9;
    }
  };

  return group;
}

export function createPterosaurModel(textures) {
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x643056 });
  const crestMat = new THREE.MeshLambertMaterial({ color: 0x9c4d7e });
  const sparMat = new THREE.MeshLambertMaterial({ color: 0x532547 });
  const beakMat = new THREE.MeshLambertMaterial({ color: 0xe0b04b });
  const wingMat = new THREE.MeshLambertMaterial({ map: textures.pteroWing });
  const eyeWhiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const eyePupilMat = new THREE.MeshLambertMaterial({ color: 0x111111 });

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  bodyGroup.add(makeBox(0.40, 0.34, 0.90, bodyMat, 0, 0, 0));
  bodyGroup.add(makeBox(0.22, 0.22, 0.32, bodyMat, 0, 0.10, 0.54));
  bodyGroup.add(makeBox(0.30, 0.26, 0.38, bodyMat, 0, 0.18, 0.80));
  bodyGroup.add(makeBox(0.18, 0.14, 0.40, beakMat, 0, 0.14, 1.14));
  bodyGroup.add(makeBox(0.10, 0.09, 0.26, beakMat, 0, 0.13, 1.42));
  bodyGroup.add(makeBox(0.12, 0.16, 0.34, crestMat, 0, 0.30, 0.60));
  bodyGroup.add(makeBox(0.09, 0.11, 0.24, crestMat, 0, 0.36, 0.40));
  bodyGroup.add(makeBox(0.22, 0.07, 0.34, sparMat, 0, 0.04, -0.56));

  bodyGroup.add(makeBox(0.05, 0.10, 0.10, eyeWhiteMat, -0.16, 0.22, 0.84));
  bodyGroup.add(makeBox(0.05, 0.10, 0.10, eyeWhiteMat, 0.16, 0.22, 0.84));
  bodyGroup.add(makeBox(0.06, 0.06, 0.06, eyePupilMat, -0.165, 0.22, 0.85));
  bodyGroup.add(makeBox(0.06, 0.06, 0.06, eyePupilMat, 0.165, 0.22, 0.85));

  function buildWing(side) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.20, 0.10, 0.08);
    wingPivot.add(makeBox(0.52, 0.07, 0.58, wingMat, side * 0.26, 0, -0.04));
    wingPivot.add(makeBox(0.54, 0.09, 0.11, sparMat, side * 0.27, 0.01, 0.24));

    const tipPivot = new THREE.Group();
    tipPivot.position.set(side * 0.52, 0, 0);
    tipPivot.add(makeBox(0.36, 0.06, 0.42, wingMat, side * 0.18, 0, -0.06));
    wingPivot.add(tipPivot);

    return { wingPivot, tipPivot };
  }

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  bodyGroup.add(leftWing.wingPivot, rightWing.wingPivot);

  function updateAnimation(elapsedSec = 0) {
    const flap = Math.sin(elapsedSec * 10.5);
    const tipFlap = Math.sin(elapsedSec * 10.5 - 0.6);

    leftWing.wingPivot.rotation.z = flap * 0.55;
    rightWing.wingPivot.rotation.z = -flap * 0.55;
    leftWing.tipPivot.rotation.z = tipFlap * 0.35;
    rightWing.tipPivot.rotation.z = -tipFlap * 0.35;
    bodyGroup.position.y = -flap * 0.06;
  }

  const pteroFlashMats = [bodyMat, crestMat, sparMat, beakMat, wingMat];

  function setNightGlow(factor = 0) {
    const f = Math.max(0, Math.min(1, factor));
    if (f > 0.05) {
      eyeWhiteMat.emissive.setHex(0xf43f5e);
      eyeWhiteMat.emissiveIntensity = f * 1.4;
      eyePupilMat.emissive.setHex(0xffedd5);
      eyePupilMat.emissiveIntensity = f * 0.8;
    } else {
      eyeWhiteMat.emissive.setHex(0x000000);
      eyeWhiteMat.emissiveIntensity = 0;
      eyePupilMat.emissive.setHex(0x000000);
      eyePupilMat.emissiveIntensity = 0;
    }
  }

  function setHitFlash(amount = 0) {
    const f = Math.max(0, Math.min(1, amount));
    for (let i = 0; i < pteroFlashMats.length; i += 1) {
      pteroFlashMats[i].emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
      pteroFlashMats[i].emissiveIntensity = f * 0.9;
    }
  }

  updateAnimation(0);
  return { group, updateAnimation, setNightGlow, setHitFlash };
}

export function createPipeModel(textures) {
  const pipeMat = new THREE.MeshLambertMaterial({
    map: textures?.pipeGreen ?? null,
    color: 0xffffff,
  });
  const rimMat = new THREE.MeshLambertMaterial({
    map: textures?.pipeGreen ?? null,
    color: 0xecfdf5,
  });
  const hollowMat = new THREE.MeshBasicMaterial({ color: 0x052e16 });

  const group = new THREE.Group();
  // Shaft: y = 0 .. 1.28
  group.add(makeBox(1.16, 1.28, 1.16, pipeMat, 0, 0.64, 0));
  // Wide Mario rim lip: y = 1.28 .. 1.72
  group.add(makeBox(1.42, 0.44, 1.42, rimMat, 0, 1.50, 0));
  // Dark hollow opening on top
  group.add(makeBox(1.06, 0.06, 1.06, hollowMat, 0, 1.71, 0, { castShadow: false }));

  function setHitFlash(amount = 0) {
    const f = Math.max(0, Math.min(1, amount));
    pipeMat.emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
    pipeMat.emissiveIntensity = f * 0.9;
    rimMat.emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
    rimMat.emissiveIntensity = f * 0.9;
  }

  group.userData.setHitFlash = setHitFlash;
  return { group, setHitFlash };
}

export function createQuestionBlockModel(textures) {
  const qMat = new THREE.MeshLambertMaterial({
    map: textures?.questionBlock ?? null,
    color: 0xffffff,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
  });
  const usedMat = new THREE.MeshLambertMaterial({
    map: textures?.emptyBlock ?? null,
    color: 0xffffff,
  });

  const group = new THREE.Group();
  const blockMesh = makeBox(1.18, 1.18, 1.18, qMat, 0, 0, 0);
  group.add(blockMesh);

  function setUsed(used) {
    blockMesh.material = used ? usedMat : qMat;
  }

  function setBounce(offsetY = 0) {
    blockMesh.position.y = offsetY;
  }

  return { group, setUsed, setBounce };
}

export function createMegaMushroomModel(textures) {
  const group = new THREE.Group();
  const capMat = new THREE.MeshLambertMaterial({
    map: textures?.mushroomCap ?? null,
    color: 0xffffff,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.22,
  });
  const stemMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  // Stem & face
  group.add(makeBox(0.58, 0.44, 0.58, stemMat, 0, -0.22, 0));
  group.add(makeBox(0.08, 0.14, 0.08, eyeMat, -0.14, -0.18, 0.29, { castShadow: false }));
  group.add(makeBox(0.08, 0.14, 0.08, eyeMat, 0.14, -0.18, 0.29, { castShadow: false }));
  // Wide 32x32 textured Mario cap
  group.add(makeBox(0.96, 0.50, 0.96, capMat, 0, 0.22, 0));
  group.add(makeBox(0.72, 0.22, 0.72, capMat, 0, 0.54, 0));
  group.scale.setScalar(1.15);
  return group;
}

export function createRaidenCapsuleModel() {
  const group = new THREE.Group();
  const coreMat = new THREE.MeshLambertMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.75,
  });
  const frameMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  group.add(makeBox(0.76, 0.52, 0.52, coreMat, 0, 0, 0));
  group.add(makeBox(0.18, 0.66, 0.66, frameMat, -0.34, 0, 0));
  group.add(makeBox(0.18, 0.66, 0.66, frameMat, 0.34, 0, 0));
  group.add(makeBox(0.24, 0.24, 0.56, glowMat, 0, 0, 0, { castShadow: false }));

  function setWeaponType(type) {
    if (type === 'laser') {
      coreMat.color.setHex(0x38bdf8);
      coreMat.emissive.setHex(0x0284c7);
      glowMat.color.setHex(0xe0f2fe);
    } else {
      coreMat.color.setHex(0xef4444);
      coreMat.emissive.setHex(0xdc2626);
      glowMat.color.setHex(0xfef08a);
    }
  }

  setWeaponType('vulcan');
  return { group, setWeaponType };
}

export function createBossModel(textures) {
  const armorMat = new THREE.MeshLambertMaterial({ color: 0x3b0764 });
  const crimsonMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const obsidianMat = new THREE.MeshLambertMaterial({ color: 0x1e1b4b });
  const crownMat = new THREE.MeshLambertMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const wingMat = new THREE.MeshLambertMaterial({
    map: textures?.pteroWing ?? null,
    color: 0xf43f5e,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const cannonMat = new THREE.MeshLambertMaterial({ color: 0x64748b });

  const flashMats = [armorMat, crimsonMat, obsidianMat, wingMat];

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Armored giant torso & Raiden reactor core
  bodyGroup.add(makeBox(2.3, 1.5, 3.0, armorMat, 0, 0, 0));
  bodyGroup.add(makeBox(2.6, 0.5, 1.8, obsidianMat, 0, 0.72, -0.1));
  bodyGroup.add(makeBox(1.1, 0.9, 0.25, coreMat, 0, -0.05, 1.52, { castShadow: false }));
  // Head & horned golden crown facing player (+Z)
  bodyGroup.add(makeBox(1.3, 1.0, 1.4, crimsonMat, 0, 0.65, 1.75));
  bodyGroup.add(makeBox(0.85, 0.48, 1.35, obsidianMat, 0, 0.48, 2.85));
  bodyGroup.add(makeBox(0.28, 0.8, 0.28, crownMat, -0.42, 1.35, 1.5));
  bodyGroup.add(makeBox(0.28, 0.8, 0.28, crownMat, 0.42, 1.35, 1.5));
  bodyGroup.add(makeBox(0.32, 1.0, 0.32, crownMat, 0, 1.45, 1.75));
  // Glowing eyes
  bodyGroup.add(makeBox(0.24, 0.22, 0.16, eyeMat, -0.44, 0.78, 2.46, { castShadow: false }));
  bodyGroup.add(makeBox(0.24, 0.22, 0.16, eyeMat, 0.44, 0.78, 2.46, { castShadow: false }));
  // Tail
  bodyGroup.add(makeBox(0.95, 0.4, 1.8, obsidianMat, 0, 0.1, -2.2));
  // Twin Raiden cannons under wings
  bodyGroup.add(makeBox(0.55, 0.55, 1.6, cannonMat, -1.65, -0.55, 0.95));
  bodyGroup.add(makeBox(0.55, 0.55, 1.6, cannonMat, 1.65, -0.55, 0.95));

  function buildWing(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.15, 0.35, 0.1);
    pivot.add(makeBox(2.4, 0.22, 2.1, wingMat, side * 1.2, 0, -0.1));
    pivot.add(makeBox(2.5, 0.28, 0.42, obsidianMat, side * 1.25, 0.04, 0.92));

    const tip = new THREE.Group();
    tip.position.set(side * 2.4, 0, 0);
    tip.add(makeBox(1.8, 0.18, 1.45, wingMat, side * 0.9, 0, -0.18));
    pivot.add(tip);
    return { pivot, tip };
  }

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  bodyGroup.add(leftWing.pivot, rightWing.pivot);

  function updateAnimation(elapsedSec = 0, hitFlash = 0) {
    const flap = Math.sin(elapsedSec * 5.2);
    const tipFlap = Math.sin(elapsedSec * 5.2 - 0.55);
    leftWing.pivot.rotation.z = flap * 0.38;
    rightWing.pivot.rotation.z = -flap * 0.38;
    leftWing.tip.rotation.z = tipFlap * 0.28;
    rightWing.tip.rotation.z = -tipFlap * 0.28;
    bodyGroup.position.y = Math.sin(elapsedSec * 2.6) * 0.22;

    const corePulse = Math.floor(elapsedSec * 8) % 2 === 0 ? 0x38bdf8 : 0xf43f5e;
    coreMat.color.setHex(hitFlash > 0.2 ? 0xffffff : corePulse);

    const f = Math.max(0, Math.min(1, hitFlash));
    for (let i = 0; i < flashMats.length; i += 1) {
      flashMats[i].emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
      flashMats[i].emissiveIntensity = f * 0.95;
    }
  }

  updateAnimation(0, 0);
  return { group, updateAnimation };
}

function makeGroundRing(innerR, outerR, colorHex, opacity = 0.65) {
  const geo = new THREE.RingGeometry(innerR, outerR, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

export function createPickupBeacon(colorHex = 0x2dd4bf) {
  const group = new THREE.Group();
  const pillarMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.0, 0.46), pillarMat);
  pillar.position.set(0, 1.35, 0);
  group.add(pillar);

  const groundRing = makeGroundRing(0.58, 0.88, colorHex, 0.72);
  group.add(groundRing);

  function setColor(hex) {
    pillarMat.color.setHex(hex);
    groundRing.material.color.setHex(hex);
  }

  return { group, groundRing, setColor };
}

export function createEnemyBulletModel(textures) {
  const group = new THREE.Group();
  const coreGroup = new THREE.Group();
  group.add(coreGroup);

  const coreMat = new THREE.MeshBasicMaterial({
    map: textures?.enemyFireball ?? null,
    color: 0xffffff,
  });
  const core = makeBox(0.76, 0.76, 0.76, coreMat, 0, 0, 0, {
    castShadow: false,
    receiveShadow: false,
  });
  coreGroup.add(core);

  // 6 sharp black-tipped crimson danger spikes protruding along ±X, ±Y, ±Z
  const spikeMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
  const tipMat = new THREE.MeshBasicMaterial({ color: 0x0a0002 });
  const dirs = [
    [1, 0, 0], [-1, 0, 0],
    [0, 1, 0], [0, -1, 0],
    [0, 0, 1], [0, 0, -1],
  ];
  for (const [dx, dy, dz] of dirs) {
    const base = makeBox(
      dx ? 0.34 : 0.22,
      dy ? 0.34 : 0.22,
      dz ? 0.34 : 0.22,
      spikeMat,
      dx * 0.46,
      dy * 0.46,
      dz * 0.46,
      { castShadow: false, receiveShadow: false }
    );
    const tip = makeBox(
      dx ? 0.20 : 0.12,
      dy ? 0.20 : 0.12,
      dz ? 0.20 : 0.12,
      tipMat,
      dx * 0.68,
      dy * 0.68,
      dz * 0.68,
      { castShadow: false, receiveShadow: false }
    );
    coreGroup.add(base, tip);
  }

  // Trailing glowing magma flame tail pointing toward -Z (behind motion toward +Z)
  const tailMat1 = new THREE.MeshBasicMaterial({
    color: 0xff3b1f,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const tailMat2 = new THREE.MeshBasicMaterial({
    color: 0xff9f1c,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const tail1 = makeBox(0.46, 0.46, 0.92, tailMat1, 0, 0, -0.78, {
    castShadow: false,
    receiveShadow: false,
  });
  const tail2 = makeBox(0.26, 0.26, 0.85, tailMat2, 0, 0, -1.48, {
    castShadow: false,
    receiveShadow: false,
  });
  group.add(tail1, tail2);

  // Pulsing neon-red danger warning ring on the track ground
  const groundRing = makeGroundRing(0.55, 0.92, 0xff1e42, 0.78);
  group.add(groundRing);

  function setColor(hex) {
    spikeMat.color.setHex(hex);
    groundRing.material.color.setHex(hex);
    tailMat1.color.setHex(hex);
  }

  return { group, coreGroup, groundRing, setColor };
}

export function createSupplyDroneModel(textures) {
  const hullMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const accentMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const crateMat = new THREE.MeshLambertMaterial({
    map: textures?.questionBlock ?? null,
    color: 0xfef08a,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
  });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const flashMats = [hullMat, accentMat, crateMat];

  const group = new THREE.Group();
  // Armored white/red carrier fuselage
  group.add(makeBox(1.45, 0.46, 1.15, hullMat, 0, 0.22, 0));
  group.add(makeBox(1.52, 0.16, 0.42, accentMat, 0, 0.34, 0));
  group.add(makeBox(0.52, 0.14, 0.22, lightMat, 0, 0.22, 0.58, { castShadow: false }));

  // Side rotor arms
  group.add(makeBox(0.55, 0.14, 0.20, accentMat, -0.95, 0.26, 0));
  group.add(makeBox(0.55, 0.14, 0.20, accentMat, 0.95, 0.26, 0));

  const leftRotor = new THREE.Group();
  leftRotor.position.set(-1.18, 0.38, 0);
  leftRotor.add(makeBox(0.95, 0.06, 0.12, rotorMat, 0, 0, 0, { castShadow: false }));
  leftRotor.add(makeBox(0.12, 0.06, 0.95, rotorMat, 0, 0, 0, { castShadow: false }));

  const rightRotor = new THREE.Group();
  rightRotor.position.set(1.18, 0.38, 0);
  rightRotor.add(makeBox(0.95, 0.06, 0.12, rotorMat, 0, 0, 0, { castShadow: false }));
  rightRotor.add(makeBox(0.12, 0.06, 0.95, rotorMat, 0, 0, 0, { castShadow: false }));

  group.add(leftRotor, rightRotor);

  // Hanging golden cargo crate
  group.add(makeBox(0.12, 0.28, 0.12, rotorMat, 0, -0.05, 0, { castShadow: false }));
  group.add(makeBox(0.76, 0.72, 0.76, crateMat, 0, -0.45, 0));

  function updateAnimation(elapsedSec = 0, hitFlash = 0) {
    leftRotor.rotation.y = elapsedSec * 18;
    rightRotor.rotation.y = -elapsedSec * 18;
    const f = Math.max(0, Math.min(1, hitFlash));
    for (let i = 0; i < flashMats.length; i += 1) {
      flashMats[i].emissive.setHex(f > 0.02 ? 0xffffff : (flashMats[i] === crateMat ? 0xca8a04 : 0x000000));
      flashMats[i].emissiveIntensity = f > 0.02 ? f * 0.95 : (flashMats[i] === crateMat ? 0.35 : 0);
    }
  }

  updateAnimation(0, 0);
  return { group, updateAnimation };
}

export function createRampModel() {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const topMat = new THREE.MeshLambertMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Stepped voxel launch ramp rising toward -Z
  group.add(makeBox(1.85, 0.25, 0.85, baseMat, 0, 0.125, 1.05));
  group.add(makeBox(1.85, 0.55, 0.85, baseMat, 0, 0.275, 0.25));
  group.add(makeBox(1.85, 0.92, 0.90, baseMat, 0, 0.46, -0.58));
  group.add(makeBox(1.85, 1.25, 0.80, topMat, 0, 0.625, -1.35));
  // Bright arrow stripes on top
  group.add(makeBox(1.3, 0.06, 0.22, glowMat, 0, 0.28, 1.05, { castShadow: false }));
  group.add(makeBox(1.3, 0.06, 0.22, glowMat, 0, 0.58, 0.25, { castShadow: false }));
  group.add(makeBox(1.3, 0.06, 0.22, glowMat, 0, 0.95, -0.58, { castShadow: false }));
  return group;
}

export function createBoostPadModel() {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const chevronMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const altMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  group.add(makeBox(1.9, 0.06, 3.0, frameMat, 0, 0.03, 0, { castShadow: false }));
  for (let i = 0; i < 3; i += 1) {
    const z = 0.85 - i * 0.85;
    const mat = i % 2 === 0 ? chevronMat : altMat;
    const left = makeBox(0.75, 0.05, 0.20, mat, -0.28, 0.065, z, { castShadow: false });
    left.rotation.y = 0.45;
    const right = makeBox(0.75, 0.05, 0.20, mat, 0.28, 0.065, z, { castShadow: false });
    right.rotation.y = -0.45;
    group.add(left, right);
  }
  return group;
}

export function createBoulderModel(textures) {
  const group = new THREE.Group();
  const spinMesh = new THREE.Group();
  spinMesh.position.set(0, 0.72, 0);
  group.add(spinMesh);

  const rockMat = new THREE.MeshLambertMaterial({
    map: textures?.emptyBlock ?? null,
    color: 0x78716c,
  });
  const magmaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  spinMesh.add(makeBox(1.18, 1.18, 1.18, rockMat, 0, 0, 0));
  spinMesh.add(makeBox(1.32, 0.72, 0.72, rockMat, 0, 0, 0));
  spinMesh.add(makeBox(0.72, 1.32, 0.72, rockMat, 0, 0, 0));
  spinMesh.add(makeBox(0.72, 0.72, 1.32, magmaMat, 0, 0, 0, { castShadow: false }));
  return { group, spinMesh };
}

export function createLavaCrackModel(textures) {
  const group = new THREE.Group();
  const obsidianMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });
  const lavaMat = new THREE.MeshBasicMaterial({
    map: textures?.enemyFireball ?? null,
    color: 0xff6b1a,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  // Obsidian crust rim (flat, jumpable floor hazard)
  group.add(makeBox(2.35, 0.12, 3.5, obsidianMat, 0, 0.06, 0, { castShadow: false }));
  // Glowing molten core
  const core = makeBox(1.88, 0.14, 2.95, lavaMat, 0, 0.08, 0, { castShadow: false });
  group.add(core);
  // Bright bubbling inner fissure
  const fissure = makeBox(0.92, 0.06, 2.3, glowMat, 0, 0.15, 0, { castShadow: false });
  group.add(fissure);

  function updateAnimation(elapsedSec = 0) {
    const pulse = 0.65 + Math.sin(elapsedSec * 9.5) * 0.25;
    glowMat.opacity = pulse;
    lavaMat.color.setHex(Math.floor(elapsedSec * 6) % 2 === 0 ? 0xff6b1a : 0xff4500);
  }

  return { group, updateAnimation };
}

export function createMissileModel() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const noseMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

  group.add(makeBox(0.22, 0.22, 0.75, bodyMat, 0, 0, 0, { castShadow: false }));
  group.add(makeBox(0.18, 0.18, 0.26, noseMat, 0, 0, -0.46, { castShadow: false }));
  group.add(makeBox(0.56, 0.06, 0.22, noseMat, 0, 0, 0.22, { castShadow: false }));
  group.add(makeBox(0.14, 0.14, 0.34, flameMat, 0, 0, 0.50, { castShadow: false }));
  return group;
}

export function createMeteorModel(textures) {
  const group = new THREE.Group();
  const coreGroup = new THREE.Group();
  group.add(coreGroup);

  const rockMat = new THREE.MeshBasicMaterial({
    map: textures?.enemyFireball ?? null,
    color: 0xffffff,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff5a1f,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  coreGroup.add(makeBox(1.15, 1.15, 1.15, rockMat, 0, 0, 0, { castShadow: false }));
  coreGroup.add(makeBox(0.78, 1.55, 0.78, flameMat, 0, 0.95, 0, { castShadow: false }));
  coreGroup.add(makeBox(0.45, 1.25, 0.45, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65, depthWrite: false }), 0, 2.0, 0, { castShadow: false }));

  const groundRing = makeGroundRing(0.75, 1.28, 0xff1e42, 0.85);
  group.add(groundRing);

  return { group, coreGroup, groundRing };
}

export function createBombShockwaveModel() {
  const geo = new THREE.RingGeometry(0.6, 1.25, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.45, 0);
  mesh.visible = false;
  return { mesh, mat };
}

export function createTurtleBossModel() {
  const shellMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
  const spikeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const cannonMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
  const flashMats = [shellMat, rimMat, skinMat, cannonMat];

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // Giant Bowser-style fortress shell & spikes
  body.add(makeBox(3.4, 1.8, 3.0, shellMat, 0, 0.2, -0.2));
  body.add(makeBox(3.6, 0.42, 3.2, rimMat, 0, -0.58, -0.2));
  for (const [sx, sy, sz] of [
    [-0.95, 1.35, -0.5], [0.95, 1.35, -0.5],
    [0, 1.5, 0.2], [0, 1.35, -1.1],
  ]) {
    body.add(makeBox(0.42, 0.68, 0.42, spikeMat, sx, sy, sz, { castShadow: false }));
  }
  // Head facing player (+Z)
  body.add(makeBox(1.8, 1.25, 1.4, skinMat, 0, 0.1, 1.65));
  body.add(makeBox(0.32, 0.26, 0.16, eyeMat, -0.48, 0.26, 2.38, { castShadow: false }));
  body.add(makeBox(0.32, 0.26, 0.16, eyeMat, 0.48, 0.26, 2.38, { castShadow: false }));
  // Twin dorsal cannons
  body.add(makeBox(0.7, 0.7, 1.9, cannonMat, -1.8, 0.55, 1.0));
  body.add(makeBox(0.7, 0.7, 1.9, cannonMat, 1.8, 0.55, 1.0));

  function updateAnimation(elapsedSec = 0, hitFlash = 0) {
    body.position.y = Math.sin(elapsedSec * 3.8) * 0.16;
    body.rotation.z = Math.sin(elapsedSec * 2.2) * 0.05;
    const f = Math.max(0, Math.min(1, hitFlash));
    for (let i = 0; i < flashMats.length; i += 1) {
      flashMats[i].emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
      flashMats[i].emissiveIntensity = f * 0.95;
    }
  }

  return { group, updateAnimation };
}

export function createEnderBossModel() {
  const obsMat = new THREE.MeshLambertMaterial({ color: 0x0f0720 });
  const armorMat = new THREE.MeshLambertMaterial({ color: 0x3b0764 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xd946ef });
  const flashMats = [obsMat, armorMat];

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  body.add(makeBox(1.8, 1.4, 3.6, obsMat, 0, 0, 0));
  body.add(makeBox(0.45, 0.45, 0.45, coreMat, 0, 0.9, -0.7, { castShadow: false }));
  body.add(makeBox(0.45, 0.45, 0.45, coreMat, 0, 0.9, 0.3, { castShadow: false }));
  // Ender dragon head facing +Z
  body.add(makeBox(1.3, 1.1, 1.8, armorMat, 0, 0.55, 2.3));
  body.add(makeBox(0.38, 0.22, 0.14, eyeMat, -0.38, 0.72, 3.22, { castShadow: false }));
  body.add(makeBox(0.38, 0.22, 0.14, eyeMat, 0.38, 0.72, 3.22, { castShadow: false }));
  // Mouth reactor
  body.add(makeBox(0.65, 0.35, 0.2, coreMat, 0, 0.25, 3.22, { castShadow: false }));

  function buildWing(side) {
    const p = new THREE.Group();
    p.position.set(side * 0.9, 0.35, 0.1);
    p.add(makeBox(3.4, 0.18, 2.2, obsMat, side * 1.7, 0, -0.1));
    p.add(makeBox(3.5, 0.24, 0.32, coreMat, side * 1.75, 0.04, 0.95, { castShadow: false }));
    return p;
  }
  const lw = buildWing(-1);
  const rw = buildWing(1);
  body.add(lw, rw);

  function updateAnimation(elapsedSec = 0, hitFlash = 0) {
    const flap = Math.sin(elapsedSec * 4.8);
    lw.rotation.z = flap * 0.34;
    rw.rotation.z = -flap * 0.34;
    body.position.y = Math.sin(elapsedSec * 2.4) * 0.25;
    const f = Math.max(0, Math.min(1, hitFlash));
    for (let i = 0; i < flashMats.length; i += 1) {
      flashMats[i].emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
      flashMats[i].emissiveIntensity = f * 0.95;
    }
  }

  return { group, updateAnimation };
}

export function createMagmaBossModel() {
  const basaltMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const hornMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const flashMats = [basaltMat, hornMat];

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  body.add(makeBox(2.6, 1.8, 2.8, basaltMat, 0, 0.2, 0));
  body.add(makeBox(1.5, 1.1, 0.25, lavaMat, 0, 0.2, 1.44, { castShadow: false }));
  // Horned demon head
  body.add(makeBox(1.7, 1.3, 1.4, basaltMat, 0, 0.9, 1.6));
  body.add(makeBox(0.36, 1.1, 0.36, hornMat, -0.78, 1.7, 1.4));
  body.add(makeBox(0.36, 1.1, 0.36, hornMat, 0.78, 1.7, 1.4));
  body.add(makeBox(0.36, 0.24, 0.16, lavaMat, -0.45, 1.05, 2.32, { castShadow: false }));
  body.add(makeBox(0.36, 0.24, 0.16, lavaMat, 0.45, 1.05, 2.32, { castShadow: false }));

  function buildWing(side) {
    const p = new THREE.Group();
    p.position.set(side * 1.3, 0.55, -0.1);
    p.add(makeBox(2.8, 0.24, 2.0, basaltMat, side * 1.4, 0, 0));
    p.add(makeBox(2.6, 0.16, 0.8, lavaMat, side * 1.4, 0.05, 0.2, { castShadow: false }));
    return p;
  }
  const lw = buildWing(-1);
  const rw = buildWing(1);
  body.add(lw, rw);

  function updateAnimation(elapsedSec = 0, hitFlash = 0) {
    const flap = Math.sin(elapsedSec * 5.6);
    lw.rotation.z = flap * 0.4;
    rw.rotation.z = -flap * 0.4;
    body.position.y = Math.sin(elapsedSec * 3.0) * 0.26;
    lavaMat.color.setHex(Math.floor(elapsedSec * 10) % 2 === 0 ? 0xf97316 : 0xfacc15);
    const f = Math.max(0, Math.min(1, hitFlash));
    for (let i = 0; i < flashMats.length; i += 1) {
      flashMats[i].emissive.setHex(f > 0.02 ? 0xffffff : 0x000000);
      flashMats[i].emissiveIntensity = f * 0.95;
    }
  }

  return { group, updateAnimation };
}

export function createGemModel(textures) {
  const group = new THREE.Group();
  const outerMat = new THREE.MeshLambertMaterial({
    map: textures?.gemFacet ?? null,
    color: 0xffffff,
    emissive: 0x0d9488,
    emissiveIntensity: 0.45,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xf0fdfa });

  const crystalGroup = new THREE.Group();
  const upper = makeBox(0.46, 0.46, 0.46, outerMat, 0, 0.06, 0, {
    castShadow: true,
    receiveShadow: false,
  });
  upper.rotation.set(Math.PI / 4, Math.PI / 4, 0);

  const lower = makeBox(0.32, 0.32, 0.32, outerMat, 0, -0.18, 0, {
    castShadow: false,
    receiveShadow: false,
  });
  lower.rotation.set(Math.PI / 4, Math.PI / 4, 0);

  const core = makeBox(0.24, 0.24, 0.24, coreMat, 0, 0.08, 0, {
    castShadow: false,
    receiveShadow: false,
  });
  core.rotation.set(Math.PI / 4, Math.PI / 4, 0);

  crystalGroup.add(upper, lower, core);
  group.add(crystalGroup);

  const groundRing = makeGroundRing(0.32, 0.54, 0x2dd4bf, 0.62);
  group.add(groundRing);
  group.userData.groundRing = groundRing;
  group.userData.spinTarget = crystalGroup;
  return group;
}

export function createPowerUpModel(kind) {
  const group = new THREE.Group();

  if (kind === 'apple') {
    const bodyMat = new THREE.MeshLambertMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
    });
    const highlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const stemMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x4ade80 });

    group.add(makeBox(0.68, 0.62, 0.68, bodyMat, 0, 0, 0));
    group.add(makeBox(0.18, 0.18, 0.08, highlightMat, -0.16, 0.12, 0.34, { castShadow: false }));
    group.add(makeBox(0.18, 0.18, 0.08, highlightMat, -0.16, 0.12, -0.34, { castShadow: false }));
    group.add(makeBox(0.12, 0.24, 0.12, stemMat, 0, 0.42, 0));
    group.add(makeBox(0.26, 0.12, 0.16, leafMat, 0.16, 0.42, 0));
    return group;
  }

  if (kind === 'shield') {
    const rimMat = new THREE.MeshLambertMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
    });
    const faceMat = new THREE.MeshLambertMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
    });
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    group.add(makeBox(0.72, 0.72, 0.24, rimMat, 0, 0.08, 0));
    group.add(makeBox(0.46, 0.22, 0.24, rimMat, 0, -0.36, 0));
    group.add(makeBox(0.56, 0.56, 0.28, faceMat, 0, 0.08, 0));
    group.add(makeBox(0.12, 0.42, 0.31, crossMat, 0, 0.06, 0, { castShadow: false }));
    group.add(makeBox(0.36, 0.12, 0.31, crossMat, 0, 0.12, 0, { castShadow: false }));
    return group;
  }

  // Magnet (blocky U-shape)
  const redMat = new THREE.MeshLambertMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.35,
  });
  const blueMat = new THREE.MeshLambertMaterial({
    color: 0x3b82f6,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.35,
  });
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  group.add(makeBox(0.74, 0.22, 0.28, redMat, 0, -0.28, 0));
  group.add(makeBox(0.22, 0.54, 0.28, redMat, -0.26, 0.08, 0));
  group.add(makeBox(0.22, 0.54, 0.28, blueMat, 0.26, 0.08, 0));
  group.add(makeBox(0.24, 0.18, 0.3, tipMat, -0.26, 0.38, 0, { castShadow: false }));
  group.add(makeBox(0.24, 0.18, 0.3, tipMat, 0.26, 0.38, 0, { castShadow: false }));
  return group;
}

export function createCloudModel() {
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xf7fbff });
  const group = new THREE.Group();
  group.add(
    makeBox(2.8, 0.65, 1.8, cloudMat, 0, 0, 0, {
      castShadow: false,
      receiveShadow: false,
    }),
    makeBox(1.8, 0.85, 1.4, cloudMat, 0.4, 0.25, 0, {
      castShadow: false,
      receiveShadow: false,
    }),
    makeBox(1.6, 0.55, 1.2, cloudMat, -0.9, -0.05, 0.2, {
      castShadow: false,
      receiveShadow: false,
    })
  );
  return group;
}

export function createSceneryPropModel(variant, textures) {
  const v = ((Math.trunc(variant) || 0) % 3 + 3) % 3;
  const group = new THREE.Group();

  if (v === 0) {
    const rockBaseMat = new THREE.MeshLambertMaterial({ color: 0xc98b55 });
    const rockTopMat = new THREE.MeshLambertMaterial({ color: 0xd9a06a });
    group.add(makeBox(1.3, 0.9, 1.1, rockBaseMat, 0, 0.45, 0));
    group.add(makeBox(0.85, 0.6, 0.75, rockTopMat, 0.12, 1.2, -0.05));
  } else if (v === 1) {
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6e4e32 });
    const shrubMat = new THREE.MeshLambertMaterial({ color: 0x8b9646 });
    group.add(makeBox(0.24, 0.5, 0.24, trunkMat, 0, 0.25, 0));
    group.add(makeBox(0.95, 0.65, 0.95, shrubMat, 0, 0.72, 0));
  } else {
    const pillarMat = new THREE.MeshLambertMaterial({
      color: 0xd4a96a,
      map: textures?.sand ?? null,
    });
    const bandMat = new THREE.MeshLambertMaterial({ color: 0xb8884c });
    group.add(makeBox(0.9, 1.4, 0.9, pillarMat, 0, 0.7, 0));
    group.add(makeBox(0.96, 0.3, 0.96, bandMat, 0, 1.55, 0));
    group.add(makeBox(0.8, 0.5, 0.8, pillarMat, 0, 1.95, 0));
  }

  return group;
}
