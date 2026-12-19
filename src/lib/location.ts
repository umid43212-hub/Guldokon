/** A point on the map: the shop's location. */
export type Point = { lat: number; lng: number };

const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";

function point(lat: string | undefined, lng: string | undefined): Point | null {
  const a = Number(lat);
  const b = Number(lng);
  if (lat === undefined || lng === undefined || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) > 90 || Math.abs(b) > 180) return null;
  return { lat: a, lng: b };
}

/** Reads coordinates from "39.77, 64.42" or from a Google / Yandex maps address that carries them. */
export function parseLocation(input: string): Point | null {
  let text = input.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // keep the raw text
  }
  // Yandex writes longitude first.
  if (/yandex/i.test(text)) {
    const y = new RegExp(`[?&](?:ll|pt)=${NUM},${NUM}`).exec(text);
    if (y) return point(y[2], y[1]);
  }
  const patterns = [
    `!3d${NUM}!4d${NUM}`,
    `@${NUM},${NUM}`,
    `[?&](?:q|query|ll|destination)=${NUM},${NUM}`,
    `^${NUM}\\s*[,;\\s]\\s*${NUM}$`,
  ];
  for (const p of patterns) {
    const m = new RegExp(p).exec(text);
    if (m) return point(m[1], m[2]);
  }
  return null;
}

export const formatPoint = (p: Point) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;

/** Opens the point in the visitor's maps app. */
export const mapLink = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

/** A small embedded map with a marker on the point. */
export function mapEmbed(p: Point): string {
  const d = 0.006;
  const bbox = [p.lng - d, p.lat - d / 2, p.lng + d, p.lat + d / 2].join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${p.lat},${p.lng}`;
}
