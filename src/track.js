import * as THREE from 'three';
import { CONFIG, laneToX } from './config.js';
import { createCloudModel, createSceneryPropModel } from './voxelModels.js';

export function createTrack(scene, textures) {
  const CHUNK_LENGTH = 24;
  const NUM_CHUNKS = 8;
  const TOTAL_LENGTH = CHUNK_LENGTH * NUM_CHUNKS;
  const START_Z = 24;
  const RECYCLE_Z = 36;

  const CLOUD_COUNT = 12;
  const CLOUD_MIN_Z = -144;
  const CLOUD_RECYCLE_Z = 24;
  const CLOUD_SPAN_Z = CLOUD_RECYCLE_Z - CLOUD_MIN_Z;

  const trackGroup = new THREE.Group();
  scene.add(trackGroup);

  const laneGeo = new THREE.BoxGeometry(CONFIG.LANE_WIDTH, 0.20, CHUNK_LENGTH);
  const centerLaneMat = new THREE.MeshLambertMaterial({ map: textures.trackLane });
  const sideLaneMat = new THREE.MeshLambertMaterial({
    map: textures.trackLane,
    color: 0xf2e6d5,
  });

  const dividerGeo = new THREE.BoxGeometry(0.16, 0.03, 3.6);
  const dividerMat = new THREE.MeshLambertMaterial({ color: 0xf2e3c2 });

  const curbGeo = new THREE.BoxGeometry(0.60, 0.32, 6.0);
  const curbMatLight = new THREE.MeshLambertMaterial({ color: 0xd8aa6e });
  const curbMatDark = new THREE.MeshLambertMaterial({ color: 0xb8844c });

  const sandGeo = new THREE.BoxGeometry(50, 0.20, CHUNK_LENGTH);
  const sandMat = new THREE.MeshLambertMaterial({ map: textures.sand });

  const dividerZPositions = [-9, -3, 3, 9];
  const curbZPositions = [-9, -3, 3, 9];
  const curbXOffset = CONFIG.TRACK_WIDTH * 0.5 - 0.30; // 4.80 (outer edge 5.10, inner 4.50)
  const sandXOffset = CONFIG.TRACK_WIDTH * 0.5 + 25; // 30.1 (inner edge 5.10, outer 55.10)

  const chunks = [];

  for (let i = 0; i < NUM_CHUNKS; i += 1) {
    const chunk = new THREE.Group();
    chunk.position.z = START_Z - i * CHUNK_LENGTH;

    for (const lane of [-1, 0, 1]) {
      const slab = new THREE.Mesh(laneGeo, lane === 0 ? centerLaneMat : sideLaneMat);
      slab.position.set(laneToX(lane), -0.10, 0);
      slab.receiveShadow = true;
      chunk.add(slab);
    }

    for (const divX of [-CONFIG.LANE_WIDTH * 0.5, CONFIG.LANE_WIDTH * 0.5]) {
      for (const zPos of dividerZPositions) {
        const dash = new THREE.Mesh(dividerGeo, dividerMat);
        dash.position.set(divX, 0.015, zPos);
        dash.receiveShadow = true;
        chunk.add(dash);
      }
    }

    for (let cIdx = 0; cIdx < curbZPositions.length; cIdx += 1) {
      const zPos = curbZPositions[cIdx];
      const mat = (cIdx + i) % 2 === 0 ? curbMatLight : curbMatDark;

      const leftCurb = new THREE.Mesh(curbGeo, mat);
      leftCurb.position.set(-curbXOffset, 0.06, zPos);
      leftCurb.castShadow = true;
      leftCurb.receiveShadow = true;

      const rightCurb = new THREE.Mesh(curbGeo, mat);
      rightCurb.position.set(curbXOffset, 0.06, zPos);
      rightCurb.castShadow = true;
      rightCurb.receiveShadow = true;

      chunk.add(leftCurb, rightCurb);
    }

    const leftSand = new THREE.Mesh(sandGeo, sandMat);
    leftSand.position.set(-sandXOffset, -0.14, 0);
    leftSand.receiveShadow = true;

    const rightSand = new THREE.Mesh(sandGeo, sandMat);
    rightSand.position.set(sandXOffset, -0.14, 0);
    rightSand.receiveShadow = true;

    chunk.add(leftSand, rightSand);

    const propConfigs = [
      {
        side: i % 2 === 0 ? -1 : 1,
        dist: 8.8 + (i % 3) * 3.4,
        z: -6 + (i % 2) * 3,
        variant: i % 3,
      },
      {
        side: i % 2 === 0 ? 1 : -1,
        dist: 10.5 + ((i + 1) % 3) * 3.8,
        z: 5 - (i % 2) * 2,
        variant: (i + 1) % 3,
      },
    ];
    if (i % 2 === 1) {
      propConfigs.push({
        side: i % 4 === 1 ? -1 : 1,
        dist: 15.5 + (i % 2) * 4.5,
        z: 0,
        variant: (i + 2) % 3,
      });
    }

    for (const cfg of propConfigs) {
      const prop = createSceneryPropModel(cfg.variant, textures);
      prop.position.set(cfg.side * cfg.dist, -0.04, cfg.z);
      prop.rotation.y = ((i + cfg.variant) % 4) * (Math.PI * 0.5);
      chunk.add(prop);
    }

    chunks.push(chunk);
    trackGroup.add(chunk);
  }

  const clouds = [];
  const initialCloudZ = [];

  for (let i = 0; i < CLOUD_COUNT; i += 1) {
    const cloud = createCloudModel();
    const xPos = -34 + ((i * 19) % 69);
    const yPos = 14 + (i % 5) * 1.6;
    const zPos = 12 - i * 13;
    const scale = 0.85 + (i % 3) * 0.25;

    cloud.position.set(xPos, yPos, zPos);
    cloud.scale.setScalar(scale);

    clouds.push(cloud);
    initialCloudZ.push(zPos);
    trackGroup.add(cloud);
  }

  function update(dt, speed) {
    const dz = Math.max(0, speed * dt);

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      chunk.position.z += dz;
      while (chunk.position.z >= RECYCLE_Z) {
        chunk.position.z -= TOTAL_LENGTH;
      }
    }

    const cloudDz = dz * 0.25;
    for (let i = 0; i < clouds.length; i += 1) {
      const cloud = clouds[i];
      cloud.position.z += cloudDz;
      while (cloud.position.z >= CLOUD_RECYCLE_Z) {
        cloud.position.z -= CLOUD_SPAN_Z;
      }
    }
  }

  function reset() {
    for (let i = 0; i < chunks.length; i += 1) {
      chunks[i].position.z = START_Z - i * CHUNK_LENGTH;
    }
    for (let i = 0; i < clouds.length; i += 1) {
      clouds[i].position.z = initialCloudZ[i];
    }
  }

  function applyBiomeColors({
    centerLaneTint,
    sideLaneTint,
    sandTint,
    dividerColor,
    curbLight,
    curbDark,
  } = {}) {
    if (centerLaneTint) centerLaneMat.color.copy(centerLaneTint);
    if (sideLaneTint) sideLaneMat.color.copy(sideLaneTint);
    if (sandTint) sandMat.color.copy(sandTint);
    if (dividerColor) dividerMat.color.copy(dividerColor);
    if (curbLight) curbMatLight.color.copy(curbLight);
    if (curbDark) curbMatDark.color.copy(curbDark);
  }

  return { update, reset, applyBiomeColors };
}
