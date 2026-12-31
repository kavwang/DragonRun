import * as THREE from 'three';
import { CONFIG } from './config.js';

const MAX_BOXES = 96;
const MAX_LIGHTS = 10;

const TEX_NONE = 0;
const TEX_QBLOCK = 1;
const TEX_EMPTY_BLOCK = 2;
const TEX_PIPE = 3;
const TEX_CACTUS = 4;
const TEX_DINO_SKIN = 5;
const TEX_DINO_BELLY = 6;
const TEX_PTERO_WING = 7;
const TEX_GEM = 8;
const TEX_MUSHROOM = 9;
const TEX_FIREBALL = 10;
const TEX_TRACK = 11;
const TEX_SAND = 12;
const TEX_BOOST = 13;
const TEX_RAMP = 14;
const TEX_SHIELD = 15;

const VERT_SHADER = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG_SHADER = /* glsl */ `
precision highp float;
precision highp sampler2D;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBoxTex;
uniform sampler2D uAtlasTex;
uniform int uBoxCount;

uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamForward;
uniform float uTanHalfFov;
uniform float uAspect;

uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uAmbientColor;
uniform vec3 uTrackColorA;
uniform vec3 uTrackColorB;
uniform vec3 uSandColor;
uniform vec3 uCurbColor;
uniform vec3 uDividerColor;
uniform float uTrackReflect;
uniform float uScrollZ;
uniform float uTime;
uniform float uNightFactor;
uniform float uNetherFactor;
uniform float uFogNear;
uniform float uFogFar;

uniform int uLightCount;
uniform vec3 uLightPos[${MAX_LIGHTS}];
uniform vec3 uLightColor[${MAX_LIGHTS}];

const float INF = 1e6;
const float EPS = 0.0025;

struct Hit {
  float t;
  vec3 pos;
  vec3 normal;
  vec3 albedo;
  float refl;
  float emit;
  int kind; // 0=box, 1=ground, 2=curb
};

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 sampleAtlasClamp(int texId, vec2 uv) {
  int col = texId & 3;
  int row = texId >> 2;
  vec2 cuv = clamp(uv, 0.0, 0.9999);
  int px = clamp(int(cuv.x * 32.0), 0, 31);
  int py = clamp(int(cuv.y * 32.0), 0, 31);
  return texelFetch(uAtlasTex, ivec2(col * 32 + px, row * 32 + py), 0).rgb;
}

vec3 sampleAtlasRepeat(int texId, vec2 uv) {
  int col = texId & 3;
  int row = texId >> 2;
  vec2 fuv = clamp(fract(uv), 0.0, 0.9999);
  int px = clamp(int(fuv.x * 32.0), 0, 31);
  int py = clamp(int(fuv.y * 32.0), 0, 31);
  return texelFetch(uAtlasTex, ivec2(col * 32 + px, row * 32 + py), 0).rgb;
}

vec3 getSky(vec3 rd) {
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 sky = mix(uSkyHorizon, uSkyTop, pow(h, 0.58));

  // Blocky Minecraft sun / moon
  vec3 sunDir = normalize(uSunDir);
  float sunCos = dot(rd, sunDir);
  if (sunCos > 0.94 && uNetherFactor < 0.5) {
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir));
    vec3 up = cross(sunDir, right);
    float dx = abs(dot(rd - sunDir * sunCos, right));
    float dy = abs(dot(rd - sunDir * sunCos, up));
    if (max(dx, dy) < 0.068) {
      sky = mix(vec3(1.0, 0.96, 0.65), vec3(0.88, 0.93, 1.0), uNightFactor);
    } else if (max(dx, dy) < 0.105) {
      sky += mix(vec3(0.45, 0.30, 0.12), vec3(0.18, 0.25, 0.45), uNightFactor);
    }
  }

  // Subtle blocky twinkling stars in night / nether embers
  if (rd.y > 0.08 && (uNightFactor > 0.15 || uNetherFactor > 0.2)) {
    vec2 sp = floor(rd.xz / max(0.15, rd.y) * 18.0);
    float rnd = hash21(sp);
    if (rnd > 0.965) {
      float twinkle = 0.6 + 0.4 * sin(uTime * 3.5 + rnd * 60.0);
      vec3 sc = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.45, 0.15), uNetherFactor);
      sky += sc * twinkle * max(uNightFactor, uNetherFactor) * 0.9;
    }
  }

  // Subtle atmospheric sun scatter glow
  sky += uSunColor * pow(max(0.0, sunCos), 10.0) * 0.18 * (1.0 - uNightFactor * 0.5);
  return sky;
}

bool intersectBox(vec3 ro, vec3 invRd, vec3 bmin, vec3 bmax, out float tHit, out vec3 normal) {
  vec3 t0 = (bmin - ro) * invRd;
  vec3 t1 = (bmax - ro) * invRd;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);

  float tNear = max(max(tmin.x, tmin.y), tmin.z);
  float tFar = min(min(tmax.x, tmax.y), tmax.z);

  if (tNear > tFar || tFar < 0.0) {
    return false;
  }
  tHit = tNear > 0.0 ? tNear : tFar;
  if (tHit <= EPS) {
    return false;
  }

  if (tNear > 0.0) {
    if (tmin.x >= tmin.y && tmin.x >= tmin.z) normal = vec3(invRd.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0);
    else if (tmin.y >= tmin.z) normal = vec3(0.0, invRd.y > 0.0 ? -1.0 : 1.0, 0.0);
    else normal = vec3(0.0, 0.0, invRd.z > 0.0 ? -1.0 : 1.0);
  } else {
    normal = vec3(0.0, 1.0, 0.0);
  }
  return true;
}

Hit traceScene(vec3 ro, vec3 rd) {
  Hit hit;
  hit.t = INF;
  hit.kind = -1;
  hit.refl = 0.0;
  hit.emit = 0.0;
  hit.albedo = vec3(0.0);
  hit.normal = vec3(0.0, 1.0, 0.0);
  hit.pos = ro;

  vec3 safeRd = vec3(
    abs(rd.x) < 1e-6 ? 1e-6 : rd.x,
    abs(rd.y) < 1e-6 ? 1e-6 : rd.y,
    abs(rd.z) < 1e-6 ? 1e-6 : rd.z
  );
  vec3 invRd = 1.0 / safeRd;

  // 1. Dynamic voxel AABB boxes from DataTexture
  int hitTexId = 0;
  vec3 hitMin = vec3(0.0);
  vec3 hitMax = vec3(0.0);

  for (int i = 0; i < ${MAX_BOXES}; i++) {
    if (i >= uBoxCount) break;
    vec4 d0 = texelFetch(uBoxTex, ivec2(0, i), 0);
    vec4 d1 = texelFetch(uBoxTex, ivec2(1, i), 0);
    vec4 d2 = texelFetch(uBoxTex, ivec2(2, i), 0);

    float tBox;
    vec3 nBox;
    if (intersectBox(ro, invRd, d0.xyz, d1.xyz, tBox, nBox) && tBox < hit.t) {
      hit.t = tBox;
      hit.normal = nBox;
      hit.albedo = d2.rgb;
      hit.refl = d0.w;
      hit.emit = d1.w;
      hit.kind = 0;
      hitTexId = int(d2.w + 0.5);
      hitMin = d0.xyz;
      hitMax = d1.xyz;
    }
  }

  if (hit.kind == 0) {
    hit.pos = ro + rd * hit.t;
    vec3 boxSize = max(hitMax - hitMin, vec3(1e-4));
    vec3 localP = clamp((hit.pos - hitMin) / boxSize, 0.0, 1.0);
    vec2 fuv;
    if (hit.normal.z > 0.5) fuv = vec2(localP.x, 1.0 - localP.y);
    else if (hit.normal.z < -0.5) fuv = vec2(1.0 - localP.x, 1.0 - localP.y);
    else if (hit.normal.x > 0.5) fuv = vec2(1.0 - localP.z, 1.0 - localP.y);
    else if (hit.normal.x < -0.5) fuv = vec2(localP.z, 1.0 - localP.y);
    else if (hit.normal.y > 0.5) fuv = vec2(localP.x, localP.z);
    else fuv = vec2(localP.x, 1.0 - localP.z);

    if (hitTexId > 0) {
      if (hitTexId == ${TEX_PIPE} && hit.normal.y > 0.5 && abs(fuv.x - 0.5) < 0.35 && abs(fuv.y - 0.5) < 0.35) {
        hit.albedo = vec3(0.02, 0.18, 0.09);
        hit.refl = 0.03;
      } else {
        hit.albedo *= sampleAtlasClamp(hitTexId, fuv);
      }
    } else if (hit.emit < 0.25) {
      vec2 faceDim = abs(hit.normal.y) > 0.5 ? boxSize.xz : (abs(hit.normal.x) > 0.5 ? boxSize.zy : boxSize.xy);
      float grain = 0.93 + 0.14 * hash21(floor(fuv * faceDim * 8.0));
      hit.albedo *= grain;
    }
  }

  // 2. Raised track curbs (|x| in [4.5, 5.1], y in [0, 0.24])
  for (int s = 0; s < 2; s++) {
    float cx0 = s == 0 ? -5.1 : 4.5;
    float cx1 = s == 0 ? -4.5 : 5.1;
    float tCurb;
    vec3 nCurb;
    if (intersectBox(ro, invRd, vec3(cx0, 0.0, -165.0), vec3(cx1, 0.24, 30.0), tCurb, nCurb) && tCurb < hit.t) {
      hit.t = tCurb;
      hit.normal = nCurb;
      hit.pos = ro + rd * tCurb;
      float stripe = mod(floor((hit.pos.z - uScrollZ) / 6.0), 2.0);
      hit.albedo = uCurbColor * (stripe < 0.5 ? 1.08 : 0.82);
      hit.refl = 0.08;
      hit.emit = 0.0;
      hit.kind = 2;
    }
  }

  // 3. Infinite scrolling 3-lane ground plane (y = 0)
  if (rd.y < -1e-5) {
    float tGround = -ro.y / rd.y;
    if (tGround > EPS && tGround < hit.t && tGround < 175.0) {
      vec3 gp = ro + rd * tGround;
      hit.t = tGround;
      hit.pos = gp;
      hit.normal = vec3(0.0, 1.0, 0.0);
      hit.kind = 1;
      float wz = gp.z - uScrollZ;

      if (abs(gp.x) <= 4.5) {
        // Track surface sampled from crisp pixel atlas + biome tint
        bool isCenter = abs(gp.x) < 1.5;
        vec3 base = isCenter ? uTrackColorA : uTrackColorB;
        hit.albedo = sampleAtlasRepeat(${TEX_TRACK}, vec2((gp.x + 1.5) / 3.0, wz / 3.0)) * base;
        hit.refl = uTrackReflect;

        // Crisp lane divider dashes at x = -1.5 & +1.5
        float dashDist = min(abs(gp.x - 1.5), abs(gp.x + 1.5));
        float dashZ = mod(wz, 6.0);
        if (dashDist < 0.09 && dashZ > 1.2 && dashZ < 4.8) {
          hit.albedo = uDividerColor;
          hit.refl = uTrackReflect * 1.15;
          hit.emit = uNetherFactor * 0.25;
        }
      } else {
        // Desert / Mesa / Night / Nether floor sampled from sand atlas + biome tint
        hit.albedo = sampleAtlasRepeat(${TEX_SAND}, vec2(gp.x / 3.125, wz / 3.0)) * uSandColor;
        hit.refl = uNetherFactor > 0.5 ? 0.28 : 0.04;
        if (uNetherFactor > 0.5) {
          vec2 stile = floor(vec2(gp.x, wz) * 1.15);
          if (hash21(stile + 17.3) > 0.82) {
            hit.albedo = vec3(1.0, 0.36, 0.08);
            hit.emit = 0.55;
          }
        }
      }
    }
  }

  return hit;
}

float traceShadow(vec3 ro, vec3 sunDir) {
  vec3 safeDir = vec3(
    abs(sunDir.x) < 1e-6 ? 1e-6 : sunDir.x,
    abs(sunDir.y) < 1e-6 ? 1e-6 : sunDir.y,
    abs(sunDir.z) < 1e-6 ? 1e-6 : sunDir.z
  );
  vec3 invDir = 1.0 / safeDir;

  for (int i = 0; i < ${MAX_BOXES}; i++) {
    if (i >= uBoxCount) break;
    vec4 d0 = texelFetch(uBoxTex, ivec2(0, i), 0);
    vec4 d1 = texelFetch(uBoxTex, ivec2(1, i), 0);
    // Pure emissive glow projectiles don't cast opaque shadows
    if (d1.w > 0.85) continue;
    float tHit;
    vec3 nHit;
    if (intersectBox(ro, invDir, d0.xyz, d1.xyz, tHit, nHit) && tHit < 45.0) {
      return 0.32;
    }
  }
  return 1.0;
}

vec3 shadeHit(Hit hit, vec3 rd) {
  if (hit.emit >= 0.9) {
    vec3 linEmit = pow(max(hit.albedo, vec3(0.0)), vec3(2.2));
    return linEmit * (1.15 + hit.emit * 0.65);
  }

  vec3 n = hit.normal;
  vec3 sunDir = normalize(uSunDir);
  float ndl = max(0.0, dot(n, sunDir));
  float shadow = ndl > 0.0 ? traceShadow(hit.pos + n * 0.03, sunDir) : 0.4;

  // Convert sRGB albedo to linear before physically-based shading
  vec3 linAlbedo = pow(max(hit.albedo, vec3(0.0)), vec3(2.2));
  vec3 linSkyH = pow(max(uSkyHorizon, vec3(0.0)), vec3(2.2));
  vec3 linAmb = pow(max(uAmbientColor, vec3(0.0)), vec3(2.2));

  // Ambient + subtle hemisphere bounce
  vec3 hemi = mix(linAmb * 0.42, mix(linAmb, linSkyH, 0.45) * 0.38, n.y * 0.5 + 0.5);
  vec3 col = linAlbedo * (hemi * (0.68 - uNightFactor * 0.25) + uSunColor * ndl * shadow * 1.15);

  // Sun specular highlight on reflective surfaces
  if (hit.refl > 0.1 && ndl > 0.0) {
    vec3 halfV = normalize(sunDir - rd);
    float spec = pow(max(0.0, dot(n, halfV)), 36.0);
    col += uSunColor * spec * shadow * hit.refl * 1.1;
  }

  // Real dynamic colored point light tracing (lasers, bullets, gems, fireballs, boss!)
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec3 toL = uLightPos[i] - hit.pos;
    float distSq = dot(toL, toL);
    if (distSq > 260.0) continue;
    float dist = sqrt(max(0.01, distSq));
    vec3 lDir = toL / dist;
    float att = 1.0 / (1.0 + distSq * 0.085);
    float lNdl = max(0.0, dot(n, lDir));
    col += linAlbedo * uLightColor[i] * lNdl * att * 2.1;
    if (hit.refl > 0.08) {
      vec3 hv = normalize(lDir - rd);
      float ls = pow(max(0.0, dot(n, hv)), 24.0);
      col += uLightColor[i] * ls * att * hit.refl * 1.4;
    }
  }

  if (hit.emit > 0.0) {
    col += linAlbedo * hit.emit * 1.35;
  }
  return col;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 rd = normalize(
    uCamForward +
    uCamRight * (ndc.x * uAspect * uTanHalfFov) +
    uCamUp * (ndc.y * uTanHalfFov)
  );
  vec3 ro = uCamPos;

  Hit h1 = traceScene(ro, rd);
  vec3 col;
  vec3 linSkyH = pow(max(uSkyHorizon, vec3(0.0)), vec3(2.2));

  if (h1.kind < 0) {
    col = pow(max(getSky(rd), vec3(0.0)), vec3(2.2));
  } else {
    col = shadeHit(h1, rd);

    // Real 2nd-bounce ray-traced reflection!
    if (h1.refl > 0.03) {
      float fresnel = h1.refl * (0.62 + 0.38 * pow(1.0 - max(0.0, dot(h1.normal, -rd)), 3.0));
      vec3 rDir = reflect(rd, h1.normal);
      vec3 rOrg = h1.pos + h1.normal * 0.03;
      Hit h2 = traceScene(rOrg, rDir);
      vec3 rCol = h2.kind < 0 ? pow(max(getSky(rDir), vec3(0.0)), vec3(2.2)) : shadeHit(h2, rDir);
      if (h2.kind >= 0) {
        float rfog = smoothstep(45.0, 145.0, h2.t);
        rCol = mix(rCol, linSkyH, rfog);
      }
      float reflWeight = clamp(fresnel, 0.0, 0.78);
      if (h1.kind == 1 && h2.kind < 0) {
        reflWeight *= mix(0.16, 0.48, max(uNightFactor, uNetherFactor));
      }
      col = mix(col, rCol, reflWeight);
    }

    // Distance atmospheric fog matched to current biome
    float fogFactor = smoothstep(uFogNear, uFogFar, h1.t);
    col = mix(col, linSkyH, fogFactor);
  }

  // ACES filmic tone mapping + sRGB gamma output
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

function hexToRgbArray(hex) {
  return [
    ((hex >> 16) & 255) / 255,
    ((hex >> 8) & 255) / 255,
    (hex & 255) / 255,
  ];
}

function skinPalette(skinId) {
  if (skinId === 'ender') {
    return { skin: [0.18, 0.10, 0.28], belly: [0.38, 0.14, 0.65], crest: [0.85, 0.27, 0.94], refl: 0.26 };
  }
  if (skinId === 'frost') {
    return { skin: [0.22, 0.74, 0.97], belly: [0.86, 0.95, 1.0], crest: [0.73, 0.90, 0.99], refl: 0.48 };
  }
  if (skinId === 'golden') {
    return { skin: [0.98, 0.80, 0.12], belly: [1.0, 0.94, 0.55], crest: [0.98, 0.45, 0.09], refl: 0.62 };
  }
  return { skin: [0.22, 0.62, 0.36], belly: [0.76, 0.92, 0.62], crest: [0.85, 0.65, 0.25], refl: 0.18 };
}

function loadInitialRt() {
  try {
    return window.localStorage.getItem(CONFIG.RT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function buildAtlasTexture(textures) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);

  const drawTile = (id, tex) => {
    if (!tex?.image) return;
    const col = id & 3;
    const row = id >> 2;
    ctx.drawImage(tex.image, col * 32, row * 32, 32, 32);
  };

  drawTile(TEX_QBLOCK, textures?.questionBlock);
  drawTile(TEX_EMPTY_BLOCK, textures?.emptyBlock);
  drawTile(TEX_PIPE, textures?.pipeGreen);
  drawTile(TEX_CACTUS, textures?.cactus);
  drawTile(TEX_DINO_SKIN, textures?.dinoSkin);
  drawTile(TEX_DINO_BELLY, textures?.dinoBelly);
  drawTile(TEX_PTERO_WING, textures?.pteroWing);
  drawTile(TEX_GEM, textures?.gemFacet);
  drawTile(TEX_MUSHROOM, textures?.mushroomCap);
  drawTile(TEX_FIREBALL, textures?.enemyFireball);
  drawTile(TEX_TRACK, textures?.trackLane);
  drawTile(TEX_SAND, textures?.sand);

  // TEX_BOOST (13): dark slate base + 3 bright alternating cyan/yellow '^' chevrons pointing to y=0 (-Z)
  {
    const ox = (TEX_BOOST & 3) * 32;
    const oy = (TEX_BOOST >> 2) * 32;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox, oy, 32, 32);
    const chevronColors = ['#22d3ee', '#fef08a', '#22d3ee'];
    const apexYs = [3, 12, 21];
    for (let c = 0; c < 3; c += 1) {
      ctx.fillStyle = chevronColors[c];
      const ay = apexYs[c];
      for (let dx = 0; dx <= 11; dx += 1) {
        const y = ay + Math.floor(dx * 0.65);
        ctx.fillRect(ox + 15 - dx, oy + y, 2, 3);
        ctx.fillRect(ox + 15 + dx, oy + y, 2, 3);
      }
    }
  }

  // TEX_RAMP (14): slate stripes + gold launch lip near y=0 (-Z) + 3 cyan horizontal launch strips
  {
    const ox = (TEX_RAMP & 3) * 32;
    const oy = (TEX_RAMP >> 2) * 32;
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox, oy, 32, 32);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ox, oy + 7, 32, 4);
    ctx.fillRect(ox, oy + 15, 32, 4);
    ctx.fillRect(ox, oy + 23, 32, 4);
    // Gold launch lip near y=0
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox, oy, 32, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ox, oy, 32, 2);
    // 3 cyan horizontal launch strips
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ox + 4, oy + 10, 24, 3);
    ctx.fillRect(ox + 4, oy + 17, 24, 3);
    ctx.fillRect(ox + 4, oy + 24, 24, 3);
  }

  // TEX_SHIELD (15): light border, sky-blue face, crisp white '+' cross center
  {
    const ox = (TEX_SHIELD & 3) * 32;
    const oy = (TEX_SHIELD >> 2) * 32;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(ox, oy, 32, 32);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(ox + 3, oy + 25, 26, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ox + 3, oy + 3, 26, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 13, oy + 7, 6, 18);
    ctx.fillRect(ox + 7, oy + 13, 18, 6);
  }

  const atlasTex = new THREE.CanvasTexture(canvas);
  atlasTex.magFilter = THREE.NearestFilter;
  atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.generateMipmaps = false;
  atlasTex.flipY = false;
  atlasTex.colorSpace = THREE.NoColorSpace;
  atlasTex.needsUpdate = true;
  return atlasTex;
}

export function createRayTracer(renderer, textures = null) {
  const boxData = new Float32Array(4 * MAX_BOXES * 4);
  const boxTex = new THREE.DataTexture(boxData, 4, MAX_BOXES, THREE.RGBAFormat, THREE.FloatType);
  boxTex.magFilter = THREE.NearestFilter;
  boxTex.minFilter = THREE.NearestFilter;
  boxTex.generateMipmaps = false;
  boxTex.needsUpdate = true;

  const atlasTex = buildAtlasTexture(textures);

  const lightPos = [];
  const lightColor = [];
  for (let i = 0; i < MAX_LIGHTS; i += 1) {
    lightPos.push(new THREE.Vector3(0, -100, 0));
    lightColor.push(new THREE.Vector3(0, 0, 0));
  }

  const rtScene = new THREE.Scene();
  const rtCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uBoxTex: { value: boxTex },
    uAtlasTex: { value: atlasTex },
    uBoxCount: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamForward: { value: new THREE.Vector3(0, 0, -1) },
    uTanHalfFov: { value: 0.55 },
    uAspect: { value: 16 / 9 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.72, 0.35).normalize() },
    uSunColor: { value: new THREE.Vector3(1.0, 0.96, 0.88) },
    uSkyTop: { value: new THREE.Vector3(0.32, 0.62, 0.98) },
    uSkyHorizon: { value: new THREE.Vector3(0.62, 0.84, 1.0) },
    uAmbientColor: { value: new THREE.Vector3(0.76, 0.86, 0.96) },
    uTrackColorA: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uTrackColorB: { value: new THREE.Vector3(0.95, 0.90, 0.84) },
    uSandColor: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uCurbColor: { value: new THREE.Vector3(0.85, 0.67, 0.43) },
    uDividerColor: { value: new THREE.Vector3(0.95, 0.89, 0.76) },
    uTrackReflect: { value: 0.26 },
    uScrollZ: { value: 0 },
    uTime: { value: 0 },
    uNightFactor: { value: 0 },
    uNetherFactor: { value: 0 },
    uFogNear: { value: 52 },
    uFogFar: { value: 148 },
    uLightCount: { value: 0 },
    uLightPos: { value: lightPos },
    uLightColor: { value: lightColor },
  };

  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  rtScene.add(quad);

  const isCoarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const defaultPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  let enabled = false;
  let boxCount = 0;
  let lightCount = 0;

  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const tmpColor = new THREE.Color();

  function pushBox(cx, cy, cz, w, h, d, rgb, refl = 0.1, emit = 0.0, texId = 0) {
    if (boxCount >= MAX_BOXES) return;
    const base = boxCount * 16;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;
    boxData[base + 0] = cx - hw;
    boxData[base + 1] = cy - hh;
    boxData[base + 2] = cz - hd;
    boxData[base + 3] = refl;

    boxData[base + 4] = cx + hw;
    boxData[base + 5] = cy + hh;
    boxData[base + 6] = cz + hd;
    boxData[base + 7] = emit;

    boxData[base + 8] = rgb[0];
    boxData[base + 9] = rgb[1];
    boxData[base + 10] = rgb[2];
    boxData[base + 11] = texId;

    boxCount += 1;
  }

  function pushLight(x, y, z, rgb, strength = 1.0) {
    if (lightCount >= MAX_LIGHTS) return;
    lightPos[lightCount].set(x, y, z);
    lightColor[lightCount].set(rgb[0] * strength, rgb[1] * strength, rgb[2] * strength);
    lightCount += 1;
  }

  function setEnabled(next, { persist = true } = {}) {
    enabled = Boolean(next);
    const targetRatio = enabled ? (isCoarse ? 0.52 : 0.72) : defaultPixelRatio;
    renderer.setPixelRatio(targetRatio);
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setSize(size.x, size.y, false);
    if (persist) {
      try {
        window.localStorage.setItem(CONFIG.RT_STORAGE_KEY, enabled ? '1' : '0');
      } catch {}
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function render({
    camera,
    scene,
    biome,
    nightFactor = 0,
    fogRange = null,
    distance = 0,
    elapsed = 0,
    playerState,
    skinId = 'classic',
    firstPerson = false,
    shieldActive = false,
    appleActive = false,
    obstacles = [],
    qblocks = [],
    drones = [],
    ramps = [],
    boostPads = [],
    collectibles = [],
    weaponVisuals = null,
    bossVisual = null,
    meteors = [],
  }) {
    boxCount = 0;
    lightCount = 0;

    // 1. Sync live Three.js camera basis (matches chase / action / side / FP & orbit!)
    camera.updateMatrixWorld();
    camera.getWorldDirection(camForward).normalize();
    camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    uniforms.uCamPos.value.copy(camera.position);
    uniforms.uCamForward.value.copy(camForward);
    uniforms.uCamRight.value.copy(camRight);
    uniforms.uCamUp.value.copy(camUp);
    uniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    uniforms.uAspect.value = camera.aspect;
    uniforms.uScrollZ.value = distance;
    uniforms.uTime.value = elapsed;

    // 2. Sync biome sky & track colors
    const bId = biome?.id || 'desert';
    const isNether = bId === 'nether' ? 1 : 0;
    uniforms.uNightFactor.value = nightFactor;
    uniforms.uNetherFactor.value = isNether;
    uniforms.uFogNear.value = Number.isFinite(fogRange?.near) ? fogRange.near : 52;
    uniforms.uFogFar.value = Number.isFinite(fogRange?.far) ? fogRange.far : 148;
    if (scene?.background) {
      tmpColor.copy(scene.background);
      uniforms.uSkyHorizon.value.set(tmpColor.r, tmpColor.g, tmpColor.b);
      uniforms.uSkyTop.value.set(tmpColor.r * 0.52, tmpColor.g * 0.62, Math.min(1, tmpColor.b * 0.92 + 0.08));
    }
    const setVecFromHex = (vec, hex, fallback) => {
      const arr = hexToRgbArray(Number.isFinite(hex) ? hex : fallback);
      vec.set(arr[0], arr[1], arr[2]);
    };
    setVecFromHex(uniforms.uTrackColorA.value, biome?.centerLaneTint, 0xffffff);
    setVecFromHex(uniforms.uTrackColorB.value, biome?.sideLaneTint, 0xf2e6d5);
    setVecFromHex(uniforms.uSandColor.value, biome?.sandTint, 0xffffff);
    setVecFromHex(uniforms.uDividerColor.value, biome?.dividerColor, 0xf2e3c2);
    setVecFromHex(uniforms.uCurbColor.value, biome?.curbLight, 0xd8aa6e);

    if (bId === 'mesa') {
      uniforms.uSunDir.value.set(-0.45, 0.34, -0.75).normalize();
      uniforms.uSunColor.value.set(1.0, 0.68, 0.42);
      uniforms.uTrackReflect.value = 0.36;
    } else if (bId === 'night') {
      uniforms.uSunDir.value.set(0.32, 0.62, -0.62).normalize();
      uniforms.uSunColor.value.set(0.72, 0.80, 1.0);
      uniforms.uTrackReflect.value = 0.48;
    } else if (bId === 'nether') {
      uniforms.uSunDir.value.set(0.0, 0.45, -0.82).normalize();
      uniforms.uSunColor.value.set(1.0, 0.48, 0.16);
      uniforms.uTrackReflect.value = 0.46;
    } else {
      uniforms.uSunDir.value.set(0.42, 0.72, 0.28).normalize();
      uniforms.uSunColor.value.set(1.0, 0.96, 0.85);
      uniforms.uTrackReflect.value = 0.26;
    }

    // 3. Pack Articulated Voxel Dinosaur (omitted in First-Person)
    if (playerState && !firstPerson) {
      const sp = skinPalette(skinId);
      const isClassic = skinId === 'classic';
      const px = playerState.x;
      const py = playerState.y;
      const pz = CONFIG.PLAYER_Z;
      const s = playerState.megaScale || 1;
      const duck = playerState.isDucking ? 0.55 : 1.0;
      const skinTex = isClassic ? TEX_DINO_SKIN : TEX_NONE;
      const bellyTex = isClassic ? TEX_DINO_BELLY : TEX_NONE;
      const skinCol = isClassic
        ? (appleActive ? [1.0, 0.92, 0.45] : [1, 1, 1])
        : (appleActive ? [1.0, 0.86, 0.22] : sp.skin);
      const bellyCol = isClassic
        ? (appleActive ? [1.0, 0.95, 0.65] : [1, 1, 1])
        : sp.belly;
      const eyeCol = skinId === 'ender' ? [0.91, 0.47, 0.98] : [1, 1, 1];
      const skinEmit = appleActive ? 0.45 : 0.0;
      const stride = Math.sin(elapsed * 11) * (playerState.isGrounded ? 0.22 : 0.12) * s;

      // Legs
      pushBox(px - 0.28 * s, py + 0.38 * duck * s, pz + stride, 0.30 * s, 0.76 * duck * s, 0.34 * s, skinCol, sp.refl, skinEmit, skinTex);
      pushBox(px + 0.28 * s, py + 0.38 * duck * s, pz - stride, 0.30 * s, 0.76 * duck * s, 0.34 * s, skinCol, sp.refl, skinEmit, skinTex);
      // Torso & belly
      pushBox(px, py + 1.05 * duck * s, pz - 0.05 * s, 0.84 * s, 0.72 * duck * s, 0.96 * s, skinCol, sp.refl, skinEmit, skinTex);
      pushBox(px, py + 0.96 * duck * s, pz - 0.54 * s, 0.62 * s, 0.50 * duck * s, 0.14 * s, bellyCol, sp.refl * 0.7, skinEmit * 0.5, bellyTex);
      // Crest
      pushBox(px, py + 1.50 * duck * s, pz + 0.02 * s, 0.16 * s, 0.22 * duck * s, 0.65 * s, sp.crest, 0.35, skinEmit, TEX_NONE);
      // Head, snout & crisp eyes
      pushBox(px, py + 1.62 * duck * s, pz - 0.58 * s, 0.68 * s, 0.52 * duck * s, 0.66 * s, skinCol, sp.refl, skinEmit, skinTex);
      pushBox(px, py + 1.56 * duck * s, pz - 1.05 * s, 0.50 * s, 0.30 * duck * s, 0.44 * s, skinCol, sp.refl, skinEmit, skinTex);
      pushBox(px - 0.35 * s, py + 1.66 * duck * s, pz - 0.62 * s, 0.06 * s, 0.12 * duck * s, 0.14 * s, eyeCol, 0.2, skinId === 'ender' ? 0.5 : 0.0, TEX_NONE);
      pushBox(px + 0.35 * s, py + 1.66 * duck * s, pz - 0.62 * s, 0.06 * s, 0.12 * duck * s, 0.14 * s, eyeCol, 0.2, skinId === 'ender' ? 0.5 : 0.0, TEX_NONE);
      // Tail
      pushBox(px, py + 0.98 * duck * s, pz + 0.82 * s, 0.38 * s, 0.34 * duck * s, 0.88 * s, skinCol, sp.refl, skinEmit, skinTex);

      if (shieldActive) {
        pushLight(px, py + 1.1, pz, [0.22, 0.74, 0.98], 2.2);
      } else if (appleActive) {
        pushLight(px, py + 1.2, pz, [1.0, 0.84, 0.18], 2.6);
      }
    }

    // 4. Pack Boss & glowing Boss Laser Beams
    if (bossVisual?.active) {
      const bx = bossVisual.x;
      const by = bossVisual.y;
      const bz = bossVisual.z;
      const flash = bossVisual.hitFlash > 0.2;
      const bodyCol = flash
        ? [1, 1, 1]
        : bossVisual.id === 'turtle'
        ? [0.10, 0.52, 0.24]
        : bossVisual.id === 'ender'
        ? [0.12, 0.05, 0.22]
        : bossVisual.id === 'magma'
        ? [0.20, 0.14, 0.12]
        : [0.36, 0.10, 0.44];
      const wingTex = !flash && bossVisual.id !== 'turtle' ? TEX_PTERO_WING : TEX_NONE;
      const wingCol = flash
        ? [1, 1, 1]
        : bossVisual.id === 'turtle'
        ? bodyCol
        : bossVisual.id === 'ender'
        ? [0.45, 0.25, 0.65]
        : bossVisual.id === 'magma'
        ? [0.65, 0.35, 0.25]
        : [1.0, 0.52, 0.62];
      const coreCol =
        bossVisual.critFlash > 0.1
          ? [1.0, 0.96, 0.65]
          : bossVisual.id === 'ender'
          ? [0.92, 0.30, 0.96]
          : [1.0, 0.35, 0.12];

      pushBox(bx, by, bz, 3.0, 1.8, 3.0, bodyCol, 0.35, flash ? 0.8 : 0.0, TEX_NONE);
      pushBox(bx - 3.0, by + 0.35, bz, 2.8, 0.32, 1.8, wingCol, 0.25, 0.0, wingTex);
      pushBox(bx + 3.0, by + 0.35, bz, 2.8, 0.32, 1.8, wingCol, 0.25, 0.0, wingTex);
      pushBox(bx, by, bz + 1.65, 1.2, 0.9, 0.3, coreCol, 0.4, bossVisual.critFlash > 0.1 ? 1.8 : 1.2, TEX_NONE);
      pushLight(bx, by + 0.2, bz + 1.8, coreCol, bossVisual.critFlash > 0.1 ? 6.0 : 4.0);

      for (const bm of bossVisual.beams || []) {
        const bc = hexToRgbArray(bm.color || 0xd946ef);
        if (bm.phase === 'FIRE') {
          pushBox(bm.x, 1.15, -14, 1.2, 2.2, 40, bc, 0.1, 1.6, TEX_NONE);
          pushLight(bm.x, 1.5, -8, bc, 4.5);
        } else {
          pushBox(bm.x, 0.05, -14, 1.2, 0.08, 40, bc, 0.1, 1.0, TEX_NONE);
        }
      }

      for (const sw of bossVisual.sweeps || []) {
        const sc = hexToRgbArray(sw.color || 0xf97316);
        if (sw.phase === 'TRAVEL') {
          pushBox(0, sw.y, sw.z, 9.2, 0.88, 0.85, sc, 0.15, 1.5, TEX_NONE);
          pushLight(0, sw.y, sw.z, sc, 4.2);
        } else {
          pushBox(0, sw.y, sw.z, 9.2, 0.14, 0.55, sc, 0.1, 1.1, TEX_NONE);
        }
      }
    }

    // 5. Pack Player Bullets, Missiles, Enemy Fireballs & Shockwave Lights
    if (weaponVisuals) {
      for (const b of weaponVisuals.playerShots) {
        const rgb = hexToRgbArray(b.color);
        if (b.type === 'laser') {
          pushBox(b.x, b.y, b.z, 0.32, 0.32, 3.2, rgb, 0.1, 1.5, TEX_NONE);
          pushLight(b.x, b.y, b.z, rgb, 2.8);
        } else {
          pushBox(b.x, b.y, b.z, 0.34, 0.34, 0.78, rgb, 0.1, 1.35, TEX_NONE);
          pushLight(b.x, b.y, b.z, rgb, 1.8);
        }
      }
      for (const m of weaponVisuals.missiles) {
        pushBox(m.x, m.y, m.z, 0.28, 0.28, 0.9, [1.0, 0.9, 0.4], 0.3, 1.2, TEX_NONE);
        pushLight(m.x, m.y, m.z, [1.0, 0.7, 0.2], 2.0);
      }
      for (const e of weaponVisuals.enemyShots) {
        pushBox(e.x, e.y, e.z, e.size * 1.15, e.size * 1.15, e.size * 1.15, [1, 1, 1], 0.2, 0.95, TEX_FIREBALL);
        pushLight(e.x, e.y, e.z, [1.0, 0.16, 0.26], 3.2);
      }
      if (weaponVisuals.shockwave) {
        const sw = weaponVisuals.shockwave;
        pushLight(sw.x, 2.5, sw.z, [0.22, 0.85, 1.0], 8.0 * sw.opacity);
      }
    }

    // 6. Pack Falling Meteors
    for (const mt of meteors) {
      pushBox(mt.x, mt.y, mt.z, 1.25, 1.25, 1.25, [1, 1, 1], 0.1, 0.95, TEX_FIREBALL);
      pushLight(mt.x, Math.max(1.2, mt.y), mt.z, [1.0, 0.36, 0.10], 3.5);
    }

    // 7. Pack Mario ? Blocks, Drones, Ramps, Boost Pads
    for (const qb of qblocks) {
      if (qb.used) {
        pushBox(qb.x, qb.y, qb.z, 1.18, 1.18, 1.18, [1, 1, 1], 0.08, 0.0, TEX_EMPTY_BLOCK);
      } else {
        pushBox(qb.x, qb.y, qb.z, 1.18, 1.18, 1.18, [1, 1, 1], 0.32, 0.24, TEX_QBLOCK);
      }
    }
    for (const dr of drones) {
      pushBox(dr.x, dr.y + 0.22, dr.z, 1.6, 0.48, 1.15, [0.95, 0.96, 0.98], 0.35, 0.0, TEX_NONE);
      pushBox(dr.x, dr.y + 0.49, dr.z, 1.56, 0.12, 0.42, [0.94, 0.27, 0.27], 0.25, 0.0, TEX_NONE);
      pushBox(dr.x, dr.y - 0.42, dr.z, 0.78, 0.74, 0.78, [1.0, 0.96, 0.72], 0.28, 0.20, TEX_QBLOCK);
    }
    for (const r of ramps) {
      pushBox(r.x, 0.45, r.z, 1.85, 0.9, 2.8, [1, 1, 1], 0.32, 0.18, TEX_RAMP);
    }
    for (const bp of boostPads) {
      pushBox(bp.x, 0.06, bp.z, 1.9, 0.1, 3.0, [1, 1, 1], 0.45, 0.55, TEX_BOOST);
    }

    // 8. Pack Nearest Collectibles (highly reflective glowing gems & textured power-ups)
    for (const c of collectibles) {
      if (c.z > 12 || c.z < -95) continue;
      if (c.category === 'gem') {
        pushBox(c.x, c.y, c.z, 0.52, 0.62, 0.52, [1, 1, 1], 0.72, 0.45, TEX_GEM);
        pushLight(c.x, c.y, c.z, [0.18, 0.90, 0.78], 1.3);
      } else if (c.kind === 'mushroom') {
        pushBox(c.x, c.y - 0.20, c.z, 0.54, 0.42, 0.54, [0.99, 0.95, 0.78], 0.15, 0.0, TEX_NONE);
        pushBox(c.x, c.y + 0.22, c.z, 0.94, 0.52, 0.94, [1, 1, 1], 0.42, 0.22, TEX_MUSHROOM);
        pushLight(c.x, c.y, c.z, [0.94, 0.25, 0.25], 2.2);
      } else if (c.kind === 'shield') {
        pushBox(c.x, c.y, c.z, 0.88, 0.88, 0.88, [1, 1, 1], 0.55, 0.45, TEX_SHIELD);
        pushLight(c.x, c.y, c.z, [0.18, 0.72, 0.98], 2.2);
      } else if (c.kind === 'apple') {
        pushBox(c.x, c.y, c.z, 0.76, 0.70, 0.76, [1.0, 0.82, 0.12], 0.55, 0.6, TEX_NONE);
        pushBox(c.x + 0.14, c.y + 0.44, c.z, 0.30, 0.16, 0.18, [0.29, 0.87, 0.50], 0.25, 0.2, TEX_NONE);
        pushLight(c.x, c.y, c.z, [1.0, 0.82, 0.12], 2.2);
      } else if (c.kind === 'raiden') {
        const pCol = c.weaponType === 'laser' ? [0.22, 0.75, 1.0] : [1.0, 0.32, 0.18];
        pushBox(c.x, c.y, c.z, 0.74, 0.56, 0.56, pCol, 0.5, 0.65, TEX_NONE);
        pushBox(c.x - 0.38, c.y, c.z, 0.16, 0.72, 0.72, [0.89, 0.91, 0.94], 0.55, 0.05, TEX_NONE);
        pushBox(c.x + 0.38, c.y, c.z, 0.16, 0.72, 0.72, [0.89, 0.91, 0.94], 0.55, 0.05, TEX_NONE);
        pushLight(c.x, c.y, c.z, pCol, 2.2);
      } else {
        // Magnet U-shape
        pushBox(c.x, c.y - 0.28, c.z, 0.82, 0.26, 0.34, [0.94, 0.27, 0.27], 0.35, 0.35, TEX_NONE);
        pushBox(c.x - 0.28, c.y + 0.12, c.z, 0.26, 0.62, 0.34, [0.94, 0.27, 0.27], 0.35, 0.35, TEX_NONE);
        pushBox(c.x + 0.28, c.y + 0.12, c.z, 0.26, 0.62, 0.34, [0.23, 0.51, 0.96], 0.35, 0.35, TEX_NONE);
        pushLight(c.x, c.y, c.z, [0.68, 0.38, 0.98], 2.2);
      }
    }

    // 9. Pack Nearest Track Obstacles (cactus, glossy pipe, pterosaur, rolling boulder)
    for (const obs of obstacles) {
      if (obs.z > 12 || obs.z < -105) continue;
      if (obs.type === 'pipe') {
        pushBox(obs.x, 0.64, obs.z, 1.16, 1.28, 1.16, [1, 1, 1], 0.36, 0.0, TEX_PIPE);
        pushBox(obs.x, 1.50, obs.z, 1.42, 0.44, 1.42, [0.95, 1.0, 0.97], 0.42, 0.0, TEX_PIPE);
      } else if (obs.type === 'lava') {
        pushBox(obs.x, 0.08, obs.z, 2.3, 0.14, 3.5, [1, 0.92, 0.8], 0.12, 0.95, TEX_FIREBALL);
        pushLight(obs.x, 0.9, obs.z, [1.0, 0.38, 0.08], 2.8);
      } else if (obs.type === 'boulder') {
        pushBox(obs.x, 0.72, obs.z, 1.22, 1.22, 1.22, [0.68, 0.64, 0.60], 0.12, 0.08, TEX_EMPTY_BLOCK);
        pushBox(obs.x, 0.72, obs.z, 0.74, 0.74, 1.36, [0.98, 0.45, 0.09], 0.2, 0.95, TEX_NONE);
      } else if (obs.type === 'pterosaur') {
        const wingY = obs.y + Math.sin(elapsed * 10.5) * 0.16;
        pushBox(obs.x, obs.y, obs.z, 0.5, 0.42, 1.15, [0.55, 0.24, 0.48], 0.22, 0.0, TEX_NONE);
        pushBox(obs.x, obs.y + 0.08, obs.z + 0.72, 0.20, 0.16, 0.42, [0.88, 0.69, 0.29], 0.2, 0.0, TEX_NONE);
        pushBox(obs.x - 0.75, wingY, obs.z, 0.95, 0.12, 0.6, [1, 1, 1], 0.18, 0.0, TEX_PTERO_WING);
        pushBox(obs.x + 0.75, wingY, obs.z, 0.95, 0.12, 0.6, [1, 1, 1], 0.18, 0.0, TEX_PTERO_WING);
      } else {
        // Cactus
        pushBox(obs.x, 0.98, obs.z, 0.48, 1.96, 0.48, [1, 1, 1], 0.08, 0.0, TEX_CACTUS);
        pushBox(obs.x - 0.42, 1.15, obs.z, 0.38, 0.58, 0.34, [1, 1, 1], 0.08, 0.0, TEX_CACTUS);
        pushBox(obs.x + 0.42, 1.35, obs.z, 0.38, 0.58, 0.34, [1, 1, 1], 0.08, 0.0, TEX_CACTUS);
      }
    }

    uniforms.uBoxCount.value = boxCount;
    uniforms.uLightCount.value = lightCount;
    boxTex.needsUpdate = true;

    renderer.render(rtScene, rtCamera);
  }

  function dispose() {
    boxTex.dispose();
    atlasTex.dispose();
    material.dispose();
    quad.geometry.dispose();
  }

  // Restore saved preference (default OFF so first load stays fast on all devices)
  if (loadInitialRt()) {
    setEnabled(true, { persist: false });
  }

  return {
    setEnabled,
    isEnabled,
    toggle,
    render,
    dispose,
  };
}
