/** A Telegram account ID as people type or paste it: digits only, a positive whole number. */
export function parseTelegramId(text: string): number | null {
  const value = text.trim();
  if (!/^\d{4,15}$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** The permanent admin IDs from the TELEGRAM_ADMIN_IDS setting: separated by commas, spaces or new lines. */
export function parseAdminIds(setting: string | undefined): number[] {
  const ids = (setting ?? "").split(/[\s,;]+/).map(parseTelegramId);
  return [...new Set(ids.filter((id): id is number => id !== null))];
}
