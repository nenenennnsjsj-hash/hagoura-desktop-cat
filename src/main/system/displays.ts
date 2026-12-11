import { screen } from 'electron';
import type { Bounds, DisplayInfo, Point } from '../../shared/types';
import { clampToBounds } from '../../pet-engine/movement';

export function listDisplays(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    bounds: d.bounds as Bounds,
    workArea: d.workArea as Bounds,
    scaleFactor: d.scaleFactor,
    isPrimary: d.id === primary.id,
  }));
}

/** Display whose work area contains or is nearest to the point. */
export function nearestDisplay(x: number, y: number): DisplayInfo {
  const displays = listDisplays();
  let best = displays[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const d of displays) {
    const wa = d.workArea;
    const cx = Math.min(Math.max(x, wa.x), wa.x + wa.width);
    const cy = Math.min(Math.max(y, wa.y), wa.y + wa.height);
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

/** Clamp a pet-window position into the nearest display's work area. */
export function clampToNearestDisplay(x: number, y: number, w: number, h: number): Point {
  const d = nearestDisplay(x + w / 2, y + h / 2);
  return clampToBounds(x, y, w, h, d.workArea);
}
