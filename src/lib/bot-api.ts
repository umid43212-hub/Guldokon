import { supabase } from "@/integrations/supabase/client";

/** The bot and its endpoints run on Lovable hosting; every other host reaches them by this address. */
const configured: unknown = import.meta.env["VITE_BOT_API_URL"];
export const BOT_API_BASE = (
  typeof configured === "string" && configured ? configured : "https://project--2e443b5b-e476-4e17-9f7d-a57066fb9827-dev.lovable.app"
).replace(/\/+$/, "");

export const BOT_USERNAME = "UzGullarbot";

/** Opens the bot with this order attached, so the buyer gets status messages in Telegram. */
export const orderBotLink = (token: string) => `https://t.me/${BOT_USERNAME}?start=o_${token}`;

async function post(path: string, body: unknown, bearer?: string): Promise<Response> {
  return fetch(`${BOT_API_BASE}/api/public/telegram/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify(body),
    keepalive: true,
  });
}

/** Tells the bot something happened to this order (placed, or received by the buyer). Never blocks the buyer. */
export async function pingOrderEvent(token: string): Promise<void> {
  try {
    await post("order-event", { token });
  } catch (error) {
    console.error("order event failed", error);
  }
}

/** Admin only: sends the buyer a Telegram message about the order's current status, when their chat is linked. */
export async function notifyOrderStatus(orderId: string): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    const jwt = data.session?.access_token;
    if (!jwt) return false;
    const res = await post("order-status", { orderId }, jwt);
    if (!res.ok) return false;
    const json: unknown = await res.json();
    return typeof json === "object" && json !== null && "sent" in json && json.sent === true;
  } catch (error) {
    console.error("status notify failed", error);
    return false;
  }
}

/** Turns the key from the owner's Telegram button into a sign-in ticket for the admin panel. */
export async function exchangeAdminKey(key: string): Promise<string | null> {
  const res = await post("admin-session", { key });
  if (!res.ok) return null;
  const json: unknown = await res.json();
  if (typeof json === "object" && json !== null && "tokenHash" in json && typeof json.tokenHash === "string") return json.tokenHash;
  return null;
}
