import { parseTelegramId } from "./telegram-admin-ids";

export const MAX_CHANNELS = 5;

/** Public channels as "@name", read from "@name", "name" or a t.me address; separated by commas, spaces or new lines. */
export function parseChannels(setting: string | undefined): string[] {
  const out: string[] = [];
  for (const raw of (setting ?? "").split(/[\s,;]+/)) {
    const name = raw.trim().replace(/^https?:\/\/(?:t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/[/?].*$/, "");
    if (!/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(name)) continue;
    const channel = `@${name}`;
    if (!out.some((c) => c.toLowerCase() === channel.toLowerCase())) out.push(channel);
  }
  return out.slice(0, MAX_CHANNELS);
}

export const channelLink = (channel: string) => `https://t.me/${channel.replace(/^@/, "")}`;

/** Telegram's membership statuses that count as subscribed. */
export const isSubscribedStatus = (status: string | undefined) =>
  status === "creator" || status === "administrator" || status === "member" || status === "restricted";

export const referralPayload = (chatId: number) => `r_${chatId}`;

/** Who invited this chat, from a "/start r_<id>" payload; nobody can invite themselves. */
export function parseReferrer(payload: string, selfId: number): number | null {
  const m = /^r_(\d+)$/.exec(payload);
  const id = m ? parseTelegramId(m[1] ?? "") : null;
  return id !== null && id !== selfId ? id : null;
}
