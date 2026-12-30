import * as THREE from 'three';

export function createPixelTexture(patternRows, palette, repeatX = 1, repeatY = 1) {
  if (!Array.isArray(patternRows) || patternRows.length === 0 || !patternRows[0]?.length) {
    throw new Error('createPixelTexture requires a non-empty 2D character pattern.');
  }

  const height = patternRows.length;
  const width = patternRows[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D context for procedural pixel texture.');
  }

  for (let y = 0; y < height; y += 1) {
    const row = patternRows[y];
    for (let x = 0; x < width; x += 1) {
      const ch = row[x];
      ctx.fillStyle = palette[ch] ?? '#ff00ff';
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;

  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }

  tex.needsUpdate = true;
  return tex;
}

function createCanvasTexture32(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D context for 32x32 procedural texture.');
  }
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createGameTextures() {
  const trackLane = createPixelTexture(
    [
      'aaabaaaacaaabaaa',
      'abaaabaaaacaaaba',
      'aaacaaabaaabaaac',
      'daaaabaaacaaabaa',
      'aaabaaacaaabaaad',
      'abaaadbaaaabaaab',
      'caaaabaaabaaacaa',
      'aaabaaacaaadaaab',
      'abaaabaaacaaabaa',
      'aaacaaadaaabaaac',
      'baaaabaaabaaabaa',
      'aaadaaacaaabaaab',
      'abaaabaaacaaadaa',
      'caaaabaaabaaabaa',
      'aaabaaacaaabaaac',
      'daabaaabaaacaaab',
    ],
    {
      a: '#b8925e',
      b: '#a47e4c',
      c: '#cba775',
      d: '#8c693d',
    },
    1,
    8
  );

  const sand = createPixelTexture(
    [
      'ssstsssvssstssss',
      'stssusssssstsssv',
      'sssvssstssusssss',
      'stsssssssvssstss',
      'ssusssstsssssssv',
      'svssstssusssstss',
      'ssstsssssvssssus',
      'stssusssstsssvss',
      'sssvssstssssssst',
      'usssstsssvssstss',
      'ssstssussssssvss',
      'stsssvssstssusss',
      'ssussssssvssstss',
      'svssstssussssssv',
      'ssstssssssstssus',
      'stssussssvssstss',
    ],
    {
      s: '#ecd69b',
      t: '#e0c584',
      u: '#cfaf6c',
      v: '#f5e4b5',
    },
    16,
    8
  );

  const cactus = createPixelTexture(
    [
      'dglgdglgdglgdglg',
      'dglgdplgdglgdglg',
      'dglgdglgdglgdplg',
      'dplgdglgdglgdglg',
      'dglgdglgdplgdglg',
      'dglgdglgdglgdglg',
      'dglgdplgdglgdglg',
      'dglgdglgdglgdplg',
      'dglgdglgdplgdglg',
      'dplgdglgdglgdglg',
      'dglgdglgdglgdglg',
      'dglgdplgdglgdplg',
      'dglgdglgdglgdglg',
      'dglgdglgdplgdglg',
      'dplgdglgdglgdglg',
      'dglgdglgdglgdglg',
    ],
    {
      g: '#3b8c32',
      d: '#23591d',
      l: '#59b549',
      p: '#dceba8',
    },
    1,
    1
  );

  const dinoSkin = createPixelTexture(
    [
      'aaabaaacaaabaaad',
      'abaaacaaabaaacaa',
      'aaadaaabaaacaaab',
      'acaaabaaadaaabaa',
      'aaabaaacaaabaaac',
      'abaaadaaabaaabaa',
      'aaacaaabaaadaaac',
      'baaaacaaabaaabaa',
      'aaabaaadaaacaaab',
      'acaaabaaabaaadaa',
      'aaadaaacaaabaaac',
      'abaaabaaacaaabaa',
      'aaacaaadaaabaaab',
      'daaaabaaacaaabaa',
      'aaabaaacaaadaaac',
      'abaaacaaabaaabaa',
    ],
    {
      a: '#38995a',
      b: '#287544',
      c: '#4ec073',
      d: '#1d5732',
    },
    1,
    1
  );

  const dinoBelly = createPixelTexture(
    [
      'aabaaaca',
      'acaaabaa',
      'bbbbbbbb',
      'aaacaaab',
      'baaaacaa',
      'bbbbbbbb',
      'acaaabaa',
      'aaabaaac',
    ],
    {
      a: '#c2ea9e',
      b: '#a1d17b',
      c: '#dcf6c2',
    },
    1,
    1
  );

  const pteroWing = createPixelTexture(
    [
      'dddddddddddddddd',
      'aaabaaacaaabaaac',
      'abaaacaaabaaabaa',
      'aaacaaabaaacaaab',
      'baaaabaaacaaabaa',
      'aaacaaabaaabaaac',
      'abaaacaaabaaacaa',
      'aaabaaacaaabaaab',
      'caaaabaaacaaabaa',
      'aaabaaabaaacaaab',
      'abaaacaaabaaabaa',
      'aaacaaabaaacaaac',
      'baaaacaaabaaabaa',
      'aaabaaacaaabaaac',
      'abaaabaaacaaabaa',
      'bbbbbbbbbbbbbbbb',
    ],
    {
      a: '#7c3c6b',
      b: '#59254c',
      c: '#a0558b',
      d: '#cc7d62',
    },
    1,
    1
  );

  const questionBlock = createCanvasTexture32((ctx, s) => {
    // Base gold brick fill
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, s, s);
    // Outer dark border
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, 0, s, 2);
    ctx.fillRect(0, s - 2, s, 2);
    ctx.fillRect(0, 0, 2, s);
    ctx.fillRect(s - 2, 0, 2, s);
    // Inner top/left highlight bevel
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(2, 2, s - 4, 2);
    ctx.fillRect(2, 2, 2, s - 4);
    // Inner bottom/right shadow bevel
    ctx.fillStyle = '#b45309';
    ctx.fillRect(2, s - 4, s - 4, 2);
    ctx.fillRect(s - 4, 2, 2, s - 4);
    // Subtle inner golden glow gradient
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(5, 5, s - 10, s - 10);
    // 4 corner bolts
    const bolts = [
      [5, 5],
      [s - 7, 5],
      [5, s - 7],
      [s - 7, s - 7],
    ];
    for (const [bx, by] of bolts) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bx, by, 2, 2);
    }
    // Crisp bold '?' pixel glyph with dark drop shadow
    const qMask = [
      '  ######  ',
      ' ######## ',
      '###    ###',
      '###    ###',
      '      ### ',
      '    ####  ',
      '   ####   ',
      '   ###    ',
      '          ',
      '   ###    ',
      '   ###    ',
    ];
    const scale = 2;
    const ox = 6;
    const oy = 6;
    for (let r = 0; r < qMask.length; r += 1) {
      for (let c = 0; c < qMask[r].length; c += 1) {
        if (qMask[r][c] === '#') {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(ox + c * scale + 2, oy + r * scale + 2, scale, scale);
        }
      }
    }
    for (let r = 0; r < qMask.length; r += 1) {
      for (let c = 0; c < qMask[r].length; c += 1) {
        if (qMask[r][c] === '#') {
          ctx.fillStyle = '#fffbeb';
          ctx.fillRect(ox + c * scale, oy + r * scale, scale, scale);
        }
      }
    }
  });

  const emptyBlock = createCanvasTexture32((ctx, s) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, s, s);
    // Outer dark border
    ctx.fillStyle = '#270f02';
    ctx.fillRect(0, 0, s, 2);
    ctx.fillRect(0, s - 2, s, 2);
    ctx.fillRect(0, 0, 2, s);
    ctx.fillRect(s - 2, 0, 2, s);
    // Bevel
    ctx.fillStyle = '#92400e';
    ctx.fillRect(2, 2, s - 4, 2);
    ctx.fillRect(2, 2, 2, s - 4);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(2, s - 4, s - 4, 2);
    ctx.fillRect(s - 4, 2, 2, s - 4);
    // Hammered subtle texture & rivets
    for (let y = 6; y < s - 6; y += 4) {
      for (let x = 6; x < s - 6; x += 6) {
        ctx.fillStyle = (x + y) % 8 === 0 ? '#662b0b' : '#854015';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.fillStyle = '#270f02';
    ctx.fillRect(5, 5, 2, 2);
    ctx.fillRect(s - 7, 5, 2, 2);
    ctx.fillRect(5, s - 7, 2, 2);
    ctx.fillRect(s - 7, s - 7, 2, 2);
  });

  const pipeGreen = createCanvasTexture32((ctx, s) => {
    const stripes = [
      '#14532d', '#14532d',
      '#15803d', '#15803d',
      '#22c55e', '#4ade80',
      '#bbf7d0', '#dcfce7',
      '#86efac', '#4ade80',
      '#22c55e', '#22c55e',
      '#16a34a', '#16a34a',
      '#16a34a', '#15803d',
      '#15803d', '#15803d',
      '#166534', '#166534',
      '#15803d', '#15803d',
      '#14532d', '#14532d',
      '#0f3d21', '#0f3d21',
      '#14532d', '#14532d',
      '#0a2e18', '#0a2e18',
      '#052e16', '#052e16',
    ];
    for (let x = 0; x < s; x += 1) {
      ctx.fillStyle = stripes[x % stripes.length];
      ctx.fillRect(x, 0, 1, s);
    }
    // Subtle metallic sheen specks
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let y = 2; y < s; y += 8) {
      ctx.fillRect(6, y, 2, 4);
    }
  });

  const gemFacet = createCanvasTexture32((ctx, s) => {
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(0, 0, s, s);
    // Bright outer bevel
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(2, 2, s - 4, s - 4);
    // Faceted diagonal sheen bands
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(4, 4, 16, 12);
    ctx.fillStyle = '#99f6e4';
    ctx.fillRect(4, 4, 10, 6);
    ctx.fillStyle = '#f0fdfa';
    ctx.fillRect(6, 6, 4, 4);
    ctx.fillRect(12, 8, 2, 2);
    // Lower dark facet
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(14, 18, 14, 10);
    ctx.fillRect(18, 14, 10, 6);
    ctx.fillStyle = '#115e59';
    ctx.fillRect(20, 22, 8, 6);
    // Crisp dark crystal outline
    ctx.fillStyle = '#042f2e';
    ctx.fillRect(0, 0, s, 2);
    ctx.fillRect(0, s - 2, s, 2);
    ctx.fillRect(0, 0, 2, s);
    ctx.fillRect(s - 2, 0, 2, s);
  });

  const mushroomCap = createCanvasTexture32((ctx, s) => {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, s, s);
    // Top bright red highlight
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 0, s, 14);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(2, 2, s - 4, 4);
    // Bottom rim shadow
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, s - 4, s, 4);
    // Clean rounded pixel white spots
    const drawSpot = (cx, cy, r) => {
      for (let y = -r; y <= r; y += 1) {
        for (let x = -r; x <= r; x += 1) {
          if (x * x + y * y <= r * r + 1) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(cx + x, cy + y, 1, 1);
          }
        }
      }
      ctx.fillStyle = '#fee2e2';
      ctx.fillRect(cx - 1, cy - r + 1, 2, 2);
    };
    drawSpot(9, 12, 4);
    drawSpot(23, 12, 4);
    drawSpot(16, 22, 4);
  });

  const enemyFireball = createCanvasTexture32((ctx, s) => {
    // Dark charred crimson hazard shell
    ctx.fillStyle = '#1f0308';
    ctx.fillRect(0, 0, s, s);
    // Deep crimson plates
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(2, 2, s - 4, s - 4);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(4, 4, s - 8, s - 8);
    // Cracked magma veins (high-contrast danger pattern)
    ctx.fillStyle = '#ff1e42';
    ctx.fillRect(6, 6, 6, 20);
    ctx.fillRect(14, 4, 4, 24);
    ctx.fillRect(4, 14, 24, 4);
    ctx.fillRect(22, 8, 4, 16);
    // Hot core center
    ctx.fillStyle = '#ff7849';
    ctx.fillRect(12, 12, 8, 8);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(14, 14, 4, 4);
    // Jagged dark outer danger frame
    ctx.fillStyle = '#0a0002';
    ctx.fillRect(0, 0, s, 2);
    ctx.fillRect(0, s - 2, s, 2);
    ctx.fillRect(0, 0, 2, s);
    ctx.fillRect(s - 2, 0, 2, s);
  });

  return {
    trackLane,
    sand,
    cactus,
    dinoSkin,
    dinoBelly,
    pteroWing,
    questionBlock,
    emptyBlock,
    pipeGreen,
    gemFacet,
    mushroomCap,
    enemyFireball,
  };
}
