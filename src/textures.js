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

  const questionBlock = createPixelTexture(
    [
      'dddddddddddddddd',
      'dlyyyyyyyyyyyyyd',
      'dydyyyyyyyyyyydy',
      'dyyyywwwwwwyyyyd',
      'dyyywwddddwwyyyd',
      'dyyywwdyydwwyyyd',
      'dyyyyyyyywwdyyyd',
      'dyyyyyyywwdyyyyd',
      'dyyyyyywwdyyyyyd',
      'dyyyyyywwdyyyyyd',
      'dyyyyyyddyyyyyyd',
      'dyyyyyywwyyyyyyd',
      'dyyyyyywwyyyyyyd',
      'dydyyyyddyyyyydy',
      'dlyyyyyyyyyyyysd',
      'dddddddddddddddd',
    ],
    {
      y: '#f59e0b',
      l: '#fde047',
      s: '#b45309',
      d: '#451a03',
      w: '#fffbeb',
    },
    1,
    1
  );

  const emptyBlock = createPixelTexture(
    [
      'dddddddddddddddd',
      'dbmmmmmmmmmmmmbd',
      'dmdmmmmmmmmmmmdm',
      'dmmmmmmmmmmmmmmm',
      'dmmmsmmmmmmmmsmm',
      'dmmmmmmmmmmmmmmm',
      'dmmmmmmmmmmmmmmm',
      'dmmmmmmmmmmmmmmm',
      'dmmmmmmmmmmmmmmm',
      'dmmmmmmmmmmmmmmm',
      'dmmmmmmmmmmmmmmm',
      'dmmmsmmmmmmmmsmm',
      'dmmmmmmmmmmmmmmm',
      'dmdmmmmmmmmmmmdm',
      'dbmmmmmmmmmmmmbd',
      'dddddddddddddddd',
    ],
    {
      m: '#78350f',
      b: '#92400e',
      s: '#451a03',
      d: '#270f02',
    },
    1,
    1
  );

  const pipeGreen = createPixelTexture(
    [
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
      'dlhhmmlgmmddssdd',
    ],
    {
      h: '#86efac',
      l: '#4ade80',
      m: '#22c55e',
      g: '#16a34a',
      d: '#15803d',
      s: '#14532d',
    },
    1,
    1
  );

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
  };
}
