// Small geometry helpers shared by the editor, the terrain painter and the debris particles.

/** Whether (x, y) is inside the flat point list `p` [x0, y0, x1, y1, ...] (even-odd rule). */
export function pointInPolygon(p, x, y) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  }
  return inside;
}

/** Whether (x, y) is inside any terrain polygon (raw point lists or prepared polygons). */
export function insideRock(terrain, x, y) {
  for (const poly of terrain) if (pointInPolygon(poly.points ?? poly, x, y)) return true;
  return false;
}
