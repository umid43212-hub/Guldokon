/** Reads a price in so'm from an admin's Telegram message: "350 000", "350000 so'm", "350 ming", "1.2 mln". */
export function parsePrice(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/[’`ʻ]/g, "'");
  const m = /^(\d[\d\s.,]*)\s*(ming|mln|million|so'm|som|sum|uzs)?\.?$/.exec(t);
  if (!m?.[1]) return null;
  const unit = m[2] ?? "";
  let value: number;
  if (unit === "ming" || unit === "mln" || unit === "million") {
    const n = Number(m[1].replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(n)) return null;
    value = Math.round(n * (unit === "ming" ? 1_000 : 1_000_000));
  } else {
    const digits = m[1].replace(/[\s.,]/g, "");
    if (!/^\d+$/.test(digits)) return null;
    value = Number(digits);
  }
  if (!Number.isSafeInteger(value) || value < 0 || value > 2_000_000_000) return null;
  return value;
}
