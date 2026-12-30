function isValidBox(box) {
  if (box === null || typeof box !== 'object') {
    return false;
  }
  const { minX, maxX, minY, maxY, minZ, maxZ } = box;
  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxY) ||
    !Number.isFinite(minZ) ||
    !Number.isFinite(maxZ)
  ) {
    return false;
  }
  return minX <= maxX && minY <= maxY && minZ <= maxZ;
}

export function boxesOverlap(a, b) {
  if (!isValidBox(a) || !isValidBox(b)) {
    return false;
  }
  return (
    a.minX < b.maxX &&
    a.maxX > b.minX &&
    a.minY < b.maxY &&
    a.maxY > b.minY &&
    a.minZ < b.maxZ &&
    a.maxZ > b.minZ
  );
}

export function findCollision(playerBox, obstacleBoxes) {
  if (!isValidBox(playerBox)) {
    return null;
  }
  if (!obstacleBoxes || typeof obstacleBoxes[Symbol.iterator] !== 'function') {
    return null;
  }
  for (const obstacleBox of obstacleBoxes) {
    if (boxesOverlap(playerBox, obstacleBox)) {
      return obstacleBox;
    }
  }
  return null;
}
