import * as THREE from 'three';
import { CONFIG } from './config.js';

export const BIOMES = Object.freeze([
  Object.freeze({
    id: 'desert',
    label: '☀️ 白天沙漠',
    sky: 0x9ad4ff,
    hemiSky: 0xdff4ff,
    hemiGround: 0xc29b61,
    hemiIntensity: 0.95,
    sunColor: 0xfff6e5,
    sunIntensity: 1.35,
    sunPos: [16, 28, 12],
    centerLaneTint: 0xffffff,
    sideLaneTint: 0xf2e6d5,
    sandTint: 0xffffff,
    dividerColor: 0xf2e3c2,
    curbLight: 0xd8aa6e,
    curbDark: 0xb8844c,
    sunOpacity: 1.0,
    moonOpacity: 0.0,
    starOpacity: 0.0,
    starColor: 0xffffff,
    nightGlow: 0.0,
    fogNear: 52,
    fogFar: 138,
  }),
  Object.freeze({
    id: 'mesa',
    label: '🌅 黃昏惡地',
    sky: 0xe68452,
    hemiSky: 0xffd1a9,
    hemiGround: 0x8f472e,
    hemiIntensity: 0.88,
    sunColor: 0xffb36b,
    sunIntensity: 1.5,
    sunPos: [-24, 14, -42],
    centerLaneTint: 0xffceb0,
    sideLaneTint: 0xe8a882,
    sandTint: 0xe08d61,
    dividerColor: 0xffdfba,
    curbLight: 0xc96c45,
    curbDark: 0x8c3f26,
    sunOpacity: 1.0,
    moonOpacity: 0.0,
    starOpacity: 0.25,
    starColor: 0xffe4c4,
    nightGlow: 0.2,
    fogNear: 48,
    fogFar: 132,
  }),
  Object.freeze({
    id: 'night',
    label: '🌙 月光夜晚',
    sky: 0x0f1c3f,
    hemiSky: 0x6280c8,
    hemiGround: 0x2a2d43,
    hemiIntensity: 0.72,
    sunColor: 0xcbd5f5,
    sunIntensity: 0.95,
    sunPos: [18, 26, -34],
    centerLaneTint: 0x8597c7,
    sideLaneTint: 0x6c7daa,
    sandTint: 0x64759e,
    dividerColor: 0xdbeafe,
    curbLight: 0x718096,
    curbDark: 0x475569,
    sunOpacity: 0.0,
    moonOpacity: 1.0,
    starOpacity: 1.0,
    starColor: 0xf8fafc,
    nightGlow: 1.0,
    fogNear: 24,
    fogFar: 72,
  }),
  Object.freeze({
    id: 'nether',
    label: '🔥 下界岩漿',
    sky: 0x3b0c0c,
    hemiSky: 0xf97316,
    hemiGround: 0x450a0a,
    hemiIntensity: 0.92,
    sunColor: 0xfb923c,
    sunIntensity: 1.3,
    sunPos: [0, 18, -50],
    centerLaneTint: 0x9ca3af,
    sideLaneTint: 0x7f1d1d,
    sandTint: 0xdc4c1f,
    dividerColor: 0xfde047,
    curbLight: 0xb91c1c,
    curbDark: 0x450a0a,
    sunOpacity: 0.0,
    moonOpacity: 0.0,
    starOpacity: 0.95,
    starColor: 0xfb923c,
    nightGlow: 1.0,
    fogNear: 38,
    fogFar: 104,
  }),
]);

export function createBiomeController(sceneCtx, track) {
  const { scene, hemiLight, dirLight } = sceneCtx;

  const skyGroup = new THREE.Group();
  scene.add(skyGroup);

  // Blocky Minecraft Sun
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 1,
    fog: false,
  });
  const sunMesh = new THREE.Mesh(new THREE.BoxGeometry(11, 11, 2), sunMat);
  sunMesh.position.set(22, 26, -125);
  skyGroup.add(sunMesh);

  // Blocky Minecraft Moon
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(new THREE.BoxGeometry(9.5, 9.5, 2), moonMat);
  moonMesh.position.set(-24, 29, -125);
  skyGroup.add(moonMesh);

  // Blocky sky stars / nether embers
  const stars = [];
  const starGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  for (let i = 0; i < 48; i += 1) {
    const star = new THREE.Mesh(starGeo, starMat);
    const angle = (i / 48) * Math.PI * 1.4 - Math.PI * 0.7;
    const dist = 105 + (i % 4) * 9;
    const x = Math.sin(angle) * dist * 0.95;
    const y = 14 + ((i * 7) % 34);
    const z = -Math.abs(Math.cos(angle)) * dist - 18;
    star.position.set(x, y, z);
    star.scale.setScalar(0.55 + (i % 3) * 0.35);
    stars.push({ mesh: star, baseY: y, phase: i * 0.73 });
    skyGroup.add(star);
  }

  let currentIndex = 0;
  let nightFactor = BIOMES[0].nightGlow;
  let animElapsed = 0;
  let fogNear = BIOMES[0].fogNear;
  let fogFar = BIOMES[0].fogFar;

  // Current interpolated color instances (zero per-frame allocations)
  const skyColor = new THREE.Color(BIOMES[0].sky);
  const hemiSkyColor = new THREE.Color(BIOMES[0].hemiSky);
  const hemiGroundColor = new THREE.Color(BIOMES[0].hemiGround);
  const sunLightColor = new THREE.Color(BIOMES[0].sunColor);
  const sunPos = new THREE.Vector3(...BIOMES[0].sunPos);
  const centerLaneTint = new THREE.Color(BIOMES[0].centerLaneTint);
  const sideLaneTint = new THREE.Color(BIOMES[0].sideLaneTint);
  const sandTint = new THREE.Color(BIOMES[0].sandTint);
  const dividerColor = new THREE.Color(BIOMES[0].dividerColor);
  const curbLight = new THREE.Color(BIOMES[0].curbLight);
  const curbDark = new THREE.Color(BIOMES[0].curbDark);
  const starColor = new THREE.Color(BIOMES[0].starColor);

  const tmpColor = new THREE.Color();
  const tmpVec = new THREE.Vector3();

  function applyNow() {
    scene.background.copy(skyColor);
    if (scene.fog) {
      scene.fog.color.copy(skyColor);
      scene.fog.near = fogNear;
      scene.fog.far = fogFar;
    }
    if (hemiLight) {
      hemiLight.color.copy(hemiSkyColor);
      hemiLight.groundColor.copy(hemiGroundColor);
    }
    if (dirLight) {
      dirLight.color.copy(sunLightColor);
      dirLight.position.copy(sunPos);
    }
    track?.applyBiomeColors?.({
      centerLaneTint,
      sideLaneTint,
      sandTint,
      dividerColor,
      curbLight,
      curbDark,
    });
    starMat.color.copy(starColor);
    sunMesh.visible = sunMat.opacity > 0.02;
    moonMesh.visible = moonMat.opacity > 0.02;
  }

  function snapToBiome(idx) {
    const b = BIOMES[idx];
    currentIndex = idx;
    skyColor.setHex(b.sky);
    hemiSkyColor.setHex(b.hemiSky);
    hemiGroundColor.setHex(b.hemiGround);
    if (hemiLight) hemiLight.intensity = b.hemiIntensity;
    sunLightColor.setHex(b.sunColor);
    if (dirLight) dirLight.intensity = b.sunIntensity;
    sunPos.set(...b.sunPos);
    centerLaneTint.setHex(b.centerLaneTint);
    sideLaneTint.setHex(b.sideLaneTint);
    sandTint.setHex(b.sandTint);
    dividerColor.setHex(b.dividerColor);
    curbLight.setHex(b.curbLight);
    curbDark.setHex(b.curbDark);
    sunMat.opacity = b.sunOpacity;
    moonMat.opacity = b.moonOpacity;
    starMat.opacity = b.starOpacity;
    starColor.setHex(b.starColor);
    nightFactor = b.nightGlow;
    fogNear = b.fogNear;
    fogFar = b.fogFar;
    applyNow();
  }

  function update(dt, score = 0, onBiomeChange = null) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    animElapsed += safeDt;

    const targetIndex =
      Math.floor(Math.max(0, score) / CONFIG.BIOME_SCORE_STEP) % BIOMES.length;
    if (targetIndex !== currentIndex) {
      currentIndex = targetIndex;
      onBiomeChange?.(BIOMES[currentIndex]);
    }

    const b = BIOMES[currentIndex];
    const alpha = 1 - Math.exp(-1.4 * safeDt);

    skyColor.lerp(tmpColor.setHex(b.sky), alpha);
    hemiSkyColor.lerp(tmpColor.setHex(b.hemiSky), alpha);
    hemiGroundColor.lerp(tmpColor.setHex(b.hemiGround), alpha);
    sunLightColor.lerp(tmpColor.setHex(b.sunColor), alpha);
    sunPos.lerp(tmpVec.set(...b.sunPos), alpha);

    if (hemiLight) {
      hemiLight.intensity += (b.hemiIntensity - hemiLight.intensity) * alpha;
    }
    if (dirLight) {
      dirLight.intensity += (b.sunIntensity - dirLight.intensity) * alpha;
    }

    centerLaneTint.lerp(tmpColor.setHex(b.centerLaneTint), alpha);
    sideLaneTint.lerp(tmpColor.setHex(b.sideLaneTint), alpha);
    sandTint.lerp(tmpColor.setHex(b.sandTint), alpha);
    dividerColor.lerp(tmpColor.setHex(b.dividerColor), alpha);
    curbLight.lerp(tmpColor.setHex(b.curbLight), alpha);
    curbDark.lerp(tmpColor.setHex(b.curbDark), alpha);

    sunMat.opacity += (b.sunOpacity - sunMat.opacity) * alpha;
    moonMat.opacity += (b.moonOpacity - moonMat.opacity) * alpha;
    starMat.opacity += (b.starOpacity - starMat.opacity) * alpha;
    starColor.lerp(tmpColor.setHex(b.starColor), alpha);
    nightFactor += (b.nightGlow - nightFactor) * alpha;
    fogNear += (b.fogNear - fogNear) * alpha;
    fogFar += (b.fogFar - fogFar) * alpha;

    // Gentle twinkle / nether ember rise
    if (starMat.opacity > 0.03) {
      const isNether = b.id === 'nether';
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        if (isNether) {
          s.mesh.position.y = s.baseY + ((animElapsed * 3.5 + s.phase * 5) % 18) - 6;
        } else {
          s.mesh.position.y = s.baseY;
        }
        const twinkle = 0.72 + Math.sin(animElapsed * 2.8 + s.phase) * 0.28;
        s.mesh.scale.setScalar((0.5 + (i % 3) * 0.3) * twinkle);
      }
    }

    applyNow();
  }

  function getCurrentBiome() {
    return BIOMES[currentIndex];
  }

  function getNightFactor() {
    return nightFactor;
  }

  function getFogRange() {
    return { near: fogNear, far: fogFar };
  }

  function reset() {
    animElapsed = 0;
    snapToBiome(0);
  }

  function dispose() {
    sunMesh.geometry.dispose();
    sunMat.dispose();
    moonMesh.geometry.dispose();
    moonMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    if (skyGroup.parent) {
      skyGroup.parent.remove(skyGroup);
    }
  }

  snapToBiome(0);

  return {
    update,
    getCurrentBiome,
    getNightFactor,
    getFogRange,
    reset,
    dispose,
  };
}
