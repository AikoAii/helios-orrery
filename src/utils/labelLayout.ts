export interface LabelAnchorInput {
  id: string;
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
  priority: number; // higher wins vertical slot preference
  preferredOffsetY?: number;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PlacedLabel {
  id: string;
  anchorX: number;
  anchorY: number;
  x: number; // center x of label box
  y: number; // center y of label box
  width: number;
  height: number;
  offsetDist: number;
  showLeader: boolean;
}

export interface LayoutLabelsOptions {
  viewportWidth: number;
  viewportHeight: number;
  obstacles?: Rect[];
  padding?: number;
  compact?: boolean;
}

const DEFAULT_EDGE_PAD = 10;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rectsOverlap(a: Rect, b: Rect, gapX: number, gapY: number): boolean {
  return !(
    a.right + gapX <= b.left ||
    a.left >= b.right + gapX ||
    a.bottom + gapY <= b.top ||
    a.top >= b.bottom + gapY
  );
}

function labelToRect(x: number, y: number, w: number, h: number): Rect {
  return {
    left: x - w * 0.5,
    top: y - h * 0.5,
    right: x + w * 0.5,
    bottom: y + h * 0.5,
  };
}

/**
 * Pure screen-space label collision solver.
 * - Places labels near their projected anchors (default slightly above).
 * - Sorts vertically per cluster so leader lines avoid crossing.
 * - Pushes labels away from UI obstacles (Header, TelemetryCard, ControlDock).
 * - Uses tighter spacing on narrow mobile viewports (e.g., 390x844).
 */
export function layoutLabels(
  inputs: LabelAnchorInput[],
  options: LayoutLabelsOptions,
): PlacedLabel[] {
  if (inputs.length === 0) return [];

  const { viewportWidth, viewportHeight, obstacles = [], compact = viewportWidth < 640 } = options;
  const edgePad = options.padding ?? DEFAULT_EDGE_PAD;
  const gapX = compact ? 5 : 8;
  const gapY = compact ? 3 : 5;
  const defaultOffsetY = compact ? -14 : -18;

  // Initial desired positions sorted by anchorY (top-to-bottom) then anchorX (left-to-right)
  // so vertical relaxation preserves relative ordering and keeps leader lines non-crossing.
  const items: PlacedLabel[] = [...inputs]
    .sort((a, b) => {
      if (Math.abs(a.anchorY - b.anchorY) > 1) return a.anchorY - b.anchorY;
      if (Math.abs(a.anchorX - b.anchorX) > 1) return a.anchorX - b.anchorX;
      return b.priority - a.priority;
    })
    .map((item) => {
      const halfW = item.width * 0.5;
      const halfH = item.height * 0.5;
      const prefY = item.preferredOffsetY ?? defaultOffsetY;
      return {
        id: item.id,
        anchorX: item.anchorX,
        anchorY: item.anchorY,
        x: clamp(item.anchorX, edgePad + halfW, Math.max(edgePad + halfW, viewportWidth - edgePad - halfW)),
        y: clamp(item.anchorY + prefY, edgePad + halfH, Math.max(edgePad + halfH, viewportHeight - edgePad - halfH)),
        width: item.width,
        height: item.height,
        offsetDist: 0,
        showLeader: false,
      };
    });

  // Push out of static UI obstacle rects first
  const resolveObstacles = (it: PlacedLabel) => {
    const halfW = it.width * 0.5;
    const halfH = it.height * 0.5;
    for (const obs of obstacles) {
      const rect = labelToRect(it.x, it.y, it.width, it.height);
      if (!rectsOverlap(rect, obs, 4, 4)) continue;

      const moveLeft = rect.right - (obs.left - 4);
      const moveRight = obs.right + 4 - rect.left;
      const moveUp = rect.bottom - (obs.top - 4);
      const moveDown = obs.bottom + 4 - rect.top;

      // Pick the smallest valid shift inside the viewport
      const candidates: Array<{ dist: number; nx: number; ny: number }> = [
        { dist: moveUp, nx: it.x, ny: it.y - moveUp },
        { dist: moveDown, nx: it.x, ny: it.y + moveDown },
        { dist: moveLeft, nx: it.x - moveLeft, ny: it.y },
        { dist: moveRight, nx: it.x + moveRight, ny: it.y },
      ]
        .filter(
          (c) =>
            c.nx - halfW >= edgePad &&
            c.nx + halfW <= viewportWidth - edgePad &&
            c.ny - halfH >= edgePad &&
            c.ny + halfH <= viewportHeight - edgePad,
        )
        .sort((a, b) => a.dist - b.dist);

      if (candidates.length > 0) {
        it.x = candidates[0].nx;
        it.y = candidates[0].ny;
      }
    }
  };

  for (const it of items) resolveObstacles(it);

  // Iterative pairwise vertical relaxation preserving sorted order (prevents crossings)
  const iterations = compact ? 12 : 10;
  for (let pass = 0; pass < iterations; pass += 1) {
    let moved = false;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        const rectA = labelToRect(a.x, a.y, a.width, a.height);
        const rectB = labelToRect(b.x, b.y, b.width, b.height);
        if (!rectsOverlap(rectA, rectB, gapX, gapY)) continue;

        const overlapY =
          Math.min(rectA.bottom, rectB.bottom) - Math.max(rectA.top, rectB.top) + gapY;
        if (overlapY <= 0) continue;

        // Keep `a` above `b` to match their sorted anchor order so leader lines don't cross
        const push = overlapY * 0.52;
        a.y -= push;
        b.y += push;

        // Slight horizontal nudge if two labels share nearly identical anchorY on tight mobile screens
        if (Math.abs(a.anchorY - b.anchorY) < 6 && Math.abs(a.x - b.x) < 2) {
          const nudge = compact ? 8 : 12;
          if (a.anchorX <= b.anchorX) {
            a.x -= nudge * 0.5;
            b.x += nudge * 0.5;
          } else {
            a.x += nudge * 0.5;
            b.x -= nudge * 0.5;
          }
        }
        moved = true;
      }
    }

    // Clamp & re-check obstacles after each pass
    for (const it of items) {
      const halfW = it.width * 0.5;
      const halfH = it.height * 0.5;
      it.x = clamp(it.x, edgePad + halfW, Math.max(edgePad + halfW, viewportWidth - edgePad - halfW));
      it.y = clamp(it.y, edgePad + halfH, Math.max(edgePad + halfH, viewportHeight - edgePad - halfH));
      resolveObstacles(it);
    }

    if (!moved) break;
  }

  // Final leader-line distance evaluation (draw thin connector only when offset meaningfully)
  const leaderThreshold = compact ? 18 : 24;
  for (const it of items) {
    const dist = Math.hypot(it.x - it.anchorX, it.y - it.anchorY);
    it.offsetDist = dist;
    it.showLeader = dist > leaderThreshold;
  }

  return items;
}

/**
 * Exponential anti-jitter smoother with sub-pixel hysteresis deadzone.
 * Prevents micro-vibration of labels when orbitals advance slowly.
 */
export function smoothLabelPosition(
  prev: { x: number; y: number } | undefined,
  targetX: number,
  targetY: number,
  alpha = 0.28,
  deadzonePx = 0.65,
  snapDistancePx = 96,
): { x: number; y: number } {
  if (!prev) return { x: targetX, y: targetY };
  const dx = targetX - prev.x;
  const dy = targetY - prev.y;
  const dist = Math.hypot(dx, dy);
  if (dist < deadzonePx) return prev;
  if (dist > snapDistancePx) return { x: targetX, y: targetY };
  return {
    x: prev.x + dx * alpha,
    y: prev.y + dy * alpha,
  };
}
