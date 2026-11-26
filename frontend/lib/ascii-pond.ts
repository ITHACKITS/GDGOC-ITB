/**
 * Pure layout helpers for the To do progress pond (components/ui/AsciiKoiProgress.tsx):
 * one water segment per task, and where the koi swims to as tasks get done.
 */

export interface PondSegment {
  readonly start: number;
  readonly end: number;
}

/** Equal segments across `width`, separated by `gap` px; none for an empty list. */
export function pondSegments(count: number, width: number, gap: number): PondSegment[] {
  if (count <= 0) return [];
  const segW = (width - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => {
    const start = i * (segW + gap);
    return { start, end: i === count - 1 ? width : start + segW };
  });
}

/**
 * The koi's head x: the end of the last finished segment, never before the koi's own length
 * (so its body stays in the pond) and never past the last segment.
 */
export function koiTargetX(segments: readonly PondSegment[], done: number, koiLength: number): number {
  if (segments.length === 0) return koiLength;
  if (done <= 0) return Math.max(koiLength, segments[0].start);
  const idx = Math.min(done, segments.length) - 1;
  return Math.max(koiLength, segments[idx].end);
}
