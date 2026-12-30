import * as THREE from 'three';

const POOL_SIZE = 128;

export function createParticleSystem(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  const particles = [];
  let cursor = 0;

  for (let i = 0; i < POOL_SIZE; i += 1) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mesh = new THREE.Mesh(sharedGeo, mat);
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);

    particles.push({
      mesh,
      mat,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      gravity: 18,
      age: 0,
      maxAge: 0.5,
      baseScale: 0.14,
      scrollWithWorld: true,
    });
  }

  function emit({
    x,
    y,
    z,
    vx,
    vy,
    vz,
    color = 0xffffff,
    scale = 0.16,
    life = 0.45,
    gravity = 20,
    scrollWithWorld = true,
  }) {
    const p = particles[cursor];
    cursor = (cursor + 1) % POOL_SIZE;

    p.active = true;
    p.age = 0;
    p.maxAge = Math.max(0.08, life);
    p.baseScale = scale;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.rx = (Math.random() - 0.5) * 10;
    p.ry = (Math.random() - 0.5) * 10;
    p.gravity = gravity;
    p.scrollWithWorld = scrollWithWorld;

    p.mat.color.setHex(color);
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
  }

  function spawnRunDust(x, z, colorHex = 0xe7d3a8) {
    for (let i = 0; i < 2; i += 1) {
      emit({
        x: x + (Math.random() - 0.5) * 0.65,
        y: 0.08 + Math.random() * 0.08,
        z: z + 0.35 + Math.random() * 0.25,
        vx: (Math.random() - 0.5) * 1.6,
        vy: 1.0 + Math.random() * 1.2,
        vz: 1.5 + Math.random() * 2.0,
        color: colorHex,
        scale: 0.11 + Math.random() * 0.08,
        life: 0.28 + Math.random() * 0.16,
        gravity: 9,
        scrollWithWorld: true,
      });
    }
  }

  function spawnLandDust(x, z, colorHex = 0xe7d3a8, intense = false) {
    const count = intense ? 14 : 7;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (intense ? 4.5 : 2.6) + Math.random() * 2.0;
      emit({
        x: x + Math.cos(angle) * 0.35,
        y: 0.1,
        z: z + Math.sin(angle) * 0.35,
        vx: Math.cos(angle) * spd,
        vy: (intense ? 2.4 : 1.4) + Math.random() * (intense ? 2.8 : 1.4),
        vz: Math.sin(angle) * spd * 0.6,
        color: intense && i % 3 === 0 ? 0xfef3c7 : colorHex,
        scale: intense ? 0.18 + Math.random() * 0.12 : 0.12 + Math.random() * 0.08,
        life: intense ? 0.45 + Math.random() * 0.22 : 0.3 + Math.random() * 0.16,
        gravity: 16,
        scrollWithWorld: true,
      });
    }
  }

  function spawnGemBurst(x, y, z, colorHex = 0x2dd4bf) {
    const count = 10;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 3.8;
      emit({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 1.8 + Math.random() * 4.2,
        vz: Math.sin(angle) * spd * 0.5,
        color: i % 2 === 0 ? colorHex : 0xfef08a,
        scale: 0.12 + Math.random() * 0.1,
        life: 0.38 + Math.random() * 0.22,
        gravity: 12,
        scrollWithWorld: false,
      });
    }
  }

  function spawnSmashDebris(x, y, z, colorHex = 0x3b8c32, count = 16) {
    for (let i = 0; i < count; i += 1) {
      emit({
        x: x + (Math.random() - 0.5) * 0.9,
        y: Math.max(0.2, y + (Math.random() - 0.3) * 1.1),
        z: z + (Math.random() - 0.5) * 0.6,
        vx: (Math.random() - 0.5) * 11,
        vy: 4.5 + Math.random() * 8.5,
        vz: -3.5 - Math.random() * 8,
        color: i % 4 === 0 ? 0xfacc15 : colorHex,
        scale: 0.2 + Math.random() * 0.22,
        life: 0.65 + Math.random() * 0.35,
        gravity: 26,
        scrollWithWorld: false,
      });
    }
  }

  function spawnShieldShatter(x, y, z) {
    const count = 18;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const spd = 4.5 + Math.random() * 5.0;
      emit({
        x,
        y: y + 0.8 + (Math.random() - 0.5) * 0.8,
        z,
        vx: Math.cos(angle) * spd,
        vy: 2.0 + Math.random() * 5.0,
        vz: Math.sin(angle) * spd * 0.7,
        color: i % 2 === 0 ? 0x38bdf8 : 0xe0f2fe,
        scale: 0.16 + Math.random() * 0.14,
        life: 0.5 + Math.random() * 0.25,
        gravity: 16,
        scrollWithWorld: false,
      });
    }
  }

  function spawnDeflectSpark(x, y, z) {
    for (let i = 0; i < 3; i += 1) {
      emit({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 5.2,
        vy: 1.5 + Math.random() * 3.0,
        vz: 2.5 + Math.random() * 4.0,
        color: i === 0 ? 0xffffff : 0xfef08a,
        scale: 0.08 + Math.random() * 0.05,
        life: 0.16 + Math.random() * 0.08,
        gravity: 14,
        scrollWithWorld: false,
      });
    }
  }

  function spawnCrashDebris(x, y, z) {
    const colors = [0x38995a, 0xc2ea9e, 0xd9a441, 0xef4444, 0xfef08a];
    for (let i = 0; i < 22; i += 1) {
      emit({
        x: x + (Math.random() - 0.5) * 0.7,
        y: y + 0.6 + Math.random() * 0.8,
        z: z + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 10,
        vy: 3.5 + Math.random() * 7.5,
        vz: (Math.random() - 0.5) * 9,
        color: colors[i % colors.length],
        scale: 0.18 + Math.random() * 0.16,
        life: 0.75 + Math.random() * 0.4,
        gravity: 22,
        scrollWithWorld: false,
      });
    }
  }

  function update(dt, worldSpeed = 0) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    const dzWorld = Math.max(0, worldSpeed) * safeDt;

    for (let i = 0; i < POOL_SIZE; i += 1) {
      const p = particles[i];
      if (!p.active) {
        continue;
      }

      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.vy -= p.gravity * safeDt;
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt + (p.scrollWithWorld ? dzWorld : 0);

      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vy = Math.abs(p.vy) * 0.25;
        p.vx *= 0.8;
      }

      p.mesh.rotation.x += p.rx * safeDt;
      p.mesh.rotation.y += p.ry * safeDt;

      const t = 1 - p.age / p.maxAge;
      p.mesh.scale.setScalar(Math.max(0.01, p.baseScale * t));
    }
  }

  function reset() {
    for (let i = 0; i < POOL_SIZE; i += 1) {
      particles[i].active = false;
      particles[i].mesh.visible = false;
    }
    cursor = 0;
  }

  function dispose() {
    reset();
    for (let i = 0; i < POOL_SIZE; i += 1) {
      particles[i].mat.dispose();
    }
    sharedGeo.dispose();
    if (group.parent) {
      group.parent.remove(group);
    }
  }

  return {
    spawnRunDust,
    spawnLandDust,
    spawnGemBurst,
    spawnSmashDebris,
    spawnShieldShatter,
    spawnDeflectSpark,
    spawnCrashDebris,
    update,
    reset,
    dispose,
  };
}
