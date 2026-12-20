const TAU = 2 * Math.PI;
const wrap = (n: number, span: number): number => ((n % span) + span) % span;

/** Coordinates in the cable's own frame, before the renderer rotates into world space. */
export function tetherOrbit(distance: number, length: number, time: number, radius: number, offset = 0) {
  const phase = distance / 48 * TAU - time * 10 + offset;
  const envelope = distance <= 0 || distance >= length ? 0 : Math.sin(Math.PI * Math.max(0, Math.min(1, distance / Math.max(1, length)))) ** .55;
  return { y: envelope ? Math.sin(phase) * radius * envelope : 0, depth: Math.cos(phase), envelope };
}

export function tetherPetals(length: number, time: number, radius: number) {
  if (length < 26) return [];
  const count = Math.min(7, Math.max(2, Math.floor(length / 49)));
  return Array.from({ length: count }, (_, i) => {
    const x = wrap(length * (i + .31) / count + time * (36 + i % 3 * 6), length);
    const orbit = tetherOrbit(x, length, time, radius * 1.28, i * 2.4);
    return { x, ...orbit, angle: time * 3.4 + i * 2.3, size: 4.6 + i % 3 * .65 };
  });
}
