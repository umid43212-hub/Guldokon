import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { writeProductCopy } from "./ai.server";
import { IMAGE_BUCKET } from "./images";
import { CONFIRMABLE_STATUSES } from "./order-rules";
import { salesReportSchema } from "./sales-report";
import { parseAdminIds, parseTelegramId } from "./telegram-admin-ids";
import { channelLink, isSubscribedStatus, parseChannels, parseReferrer, referralPayload } from "./telegram-growth";
import { parsePrice } from "./telegram-price";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const MAX_MEDIA = 10;
const MAX_FILE_BYTES = 20 * 1024 * 1024; // Telegram lets bots download files up to 20 MB.

type Admin = SupabaseClient<Database>;
type DraftMedia = { path: string; kind: "image" | "video" };
type OrderRow = Database["public"]["Tables"]["orders"]["Row"];

type TgFile = { file_id: string; file_size?: number; mime_type?: string };
type TgUser = { id: number; first_name?: string; username?: string };
type TgMessage = {
  message_id: number;
  chat: { id: number; type: string };
  from?: TgUser;
  text?: string;
  caption?: string;
  photo?: TgFile[];
  video?: TgFile;
  document?: TgFile;
  location?: { latitude: number; longitude: number };
};
export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; from?: TgUser; data?: string; message?: { message_id?: number; chat: { id: number } } };
};

function gatewayHeaders(): Record<string, string> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const telegramKey = process.env["TELEGRAM_API_KEY"];
  if (!lovableKey || !telegramKey) throw new Error("Telegram bot is not configured");
  return { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": telegramKey };
}

export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}/${method}`, {
    method: "POST",
    headers: { ...gatewayHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`Telegram ${method} failed [${res.status}]: ${text}`);
    throw new Error(`Telegram ${method} failed [${res.status}]`);
  }
  const json = JSON.parse(text) as { ok: boolean; result: T; description?: string };
  if (!json.ok) {
    console.error(`Telegram ${method} failed: ${text}`);
    throw new Error(`Telegram ${method} failed`);
  }
  return json.result;
}

export function webhookSecret(): string {
  const key = process.env["TELEGRAM_API_KEY"];
  if (!key) throw new Error("Telegram bot is not configured");
  return createHash("sha256").update(`telegram-webhook:${key}`).digest("base64url");
}

export function isValidWebhookSecret(actual: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(webhookSecret());
  return a.length === b.length && timingSafeEqual(a, b);
}

const say = (chatId: number, text: string, extra: Record<string, unknown> = {}) =>
  tg("sendMessage", { chat_id: chatId, text, ...extra });

const formatSom = (n: number) => `${n.toLocaleString("ru-RU").replace(/\u00a0/g, " ")} so'm`;

function readMedia(value: unknown): DraftMedia[] {
  if (!Array.isArray(value)) return [];
  const out: DraftMedia[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const path = "path" in item ? item.path : null;
    const kind = "kind" in item ? item.kind : null;
    if (typeof path === "string" && (kind === "image" || kind === "video")) out.push({ path, kind });
  }
  return out;
}

async function openDraft(db: Admin, chatId: number) {
  const { data } = await db
    .from("telegram_drafts")
    .select("*")
    .eq("chat_id", chatId)
    .neq("step", "done")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

async function categoryKeyboard(db: Admin, draftId: string) {
  const { data } = await db.from("categories").select("id, name").eq("is_active", true).order("sort_order").order("id");
  const rows = (data ?? []).map((c) => [{ text: c.name, callback_data: `c:${draftId}:${c.id}` }]);
  return { inline_keyboard: rows };
}

/** The storefront address customers open inside Telegram as a mini app. */
const SHOP_URL = (process.env["SHOP_URL"] ?? "https://guldokon-web-production.up.railway.app").replace(/\/+$/, "");

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function categoryIcon(slug: string): string {
  if (slug.includes("gul")) return "💐";
  if (slug.includes("shokolad")) return "🍫";
  if (slug.includes("ayiq")) return "🧸";
  return "🎁";
}

/** The customer menu: the shop, one button per section, the cart and the contacts. */
async function shopKeyboard(db: Admin, adminUrl?: string) {
  const { data } = await db.from("categories").select("name, slug").eq("is_active", true).order("sort_order").order("id").limit(12);
  const sections = (data ?? []).map((c) => ({
    text: `${categoryIcon(c.slug)} ${c.name}`,
    web_app: { url: `${SHOP_URL}/category/${encodeURIComponent(c.slug)}` },
  }));
  const rows: Record<string, unknown>[][] = [[{ text: "🌸 Do'konni ochish", web_app: { url: `${SHOP_URL}/` } }]];
  for (let i = 0; i < sections.length; i += 2) rows.push(sections.slice(i, i + 2));
  rows.push([
    { text: "🛒 Savat", web_app: { url: `${SHOP_URL}/cart` } },
    { text: "📍 Manzil", callback_data: "loc" },
    { text: "📞 Aloqa", callback_data: "contact" },
  ]);
  rows.push([{ text: "👥 Do'stlarni taklif qilish", callback_data: "ref" }]);
  if (adminUrl) {
    rows.push([{ text: "⚙️ Admin panel", web_app: { url: adminUrl } }]);
    rows.push([
      { text: "📦 Buyurtmalar", callback_data: "ol" },
      { text: "📊 Hisobot", callback_data: "rep" },
    ]);
  }
  return { inline_keyboard: rows };
}

/** The greeting every customer sees: the shop photo, a short welcome and the menu. */
let heroFileId = "";

async function welcome(db: Admin, chatId: number, isOwner: boolean) {
  // Everything the greeting needs is read at once: one slow step instead of four in a row.
  const [{ data: shop }, reply_markup] = await Promise.all([
    db.from("shop_settings").select("shop_name, tagline, working_hours, delivery_note").maybeSingle(),
    (isOwner ? adminPanelUrl(db, chatId) : Promise.resolve(undefined)).then((url) => shopKeyboard(db, url)),
  ]);
  const commands = isOwner ? setOwnerCommands(chatId) : Promise.resolve();
  const lines = [
    `🌸 <b>${esc(shop?.shop_name || "Guldokon")}</b>`,
    shop?.tagline ? `<i>${esc(shop.tagline)}</i>` : "",
    "",
    "Assalomu alaykum, xush kelibsiz! Sovg'ani shu yerning o'zida tanlab, buyurtma bering.",
    "",
    shop?.working_hours ? `🕘 ${esc(shop.working_hours)}` : "",
    shop?.delivery_note ? `🚚 ${esc(shop.delivery_note)}` : "",
    isOwner ? "\n➕ Mahsulot qo'shish uchun shu yerga rasm yoki video yuboring.\n⚙️ Do'konni boshqarish — pastdagi Admin panel tugmasi.\n📍 Do'kon joylashuvini kiritish — shu yerga joylashuv (lokatsiya) yuboring." : "",
  ];
  const caption = lines.filter((l, i) => l !== "" || (i > 0 && lines[i - 1] !== "")).join("\n").trim();
  try {
    // Telegram keeps the photo after the first send; its file id spares a download on every greeting.
    const sent = await tg<{ photo?: { file_id: string }[] }>("sendPhoto", { chat_id: chatId, photo: heroFileId || `${SHOP_URL}/hero.jpg`, caption, parse_mode: "HTML", reply_markup });
    heroFileId = sent.photo?.at(-1)?.file_id ?? heroFileId;
  } catch {
    heroFileId = "";
    // The photo is decoration: the menu must arrive even when Telegram cannot fetch it.
    await say(chatId, caption, { parse_mode: "HTML", reply_markup });
  }
  await commands;
}

async function sendContacts(db: Admin, chatId: number) {
  const { data: shop } = await db.from("shop_settings").select("phone, telegram_username, address, working_hours, delivery_note, latitude").maybeSingle();
  const user = (shop?.telegram_username ?? "").replace(/^@/, "");
  const lines = [
    "📞 <b>Aloqa</b>",
    "",
    shop?.phone ? `Telefon: ${esc(shop.phone)}` : "",
    user ? `Telegram: @${esc(user)}` : "",
    shop?.address ? `📍 ${esc(shop.address)}` : "",
    shop?.working_hours ? `🕘 ${esc(shop.working_hours)}` : "",
    shop?.delivery_note ? `🚚 ${esc(shop.delivery_note)}` : "",
  ].filter((l, i) => l !== "" || i === 1);
  await say(chatId, lines.join("\n"), {
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        ...(shop?.latitude != null ? [[{ text: "📍 Xaritada ko'rish", callback_data: "loc" }]] : []),
        [{ text: "🌸 Do'konni ochish", web_app: { url: `${SHOP_URL}/` } }],
      ],
    },
  });
}

/** The shop's point on the map, for every chat. */
async function sendShopLocation(db: Admin, chatId: number) {
  const { data: shop } = await db.from("shop_settings").select("shop_name, address, latitude, longitude").maybeSingle();
  if (shop?.latitude == null || shop.longitude == null) {
    await say(chatId, shop?.address ? `📍 ${shop.address}` : "Do'kon manzili hali kiritilmagan.");
    return;
  }
  await tg("sendVenue", {
    chat_id: chatId,
    latitude: shop.latitude,
    longitude: shop.longitude,
    title: shop.shop_name || "Guldokon",
    address: shop.address || "Do'kon joylashuvi",
  });
}

/** An admin sets the shop's point by sending a location into the chat. */
async function saveShopLocation(db: Admin, chatId: number, loc: { latitude: number; longitude: number }) {
  const { error } = await db.from("shop_settings").update({ latitude: loc.latitude, longitude: loc.longitude }).eq("id", true);
  if (error) {
    console.error("shop location save failed", error);
    await say(chatId, "Joylashuvni saqlab bo'lmadi, qayta urinib ko'ring.");
    return;
  }
  await say(chatId, "📍 Do'kon joylashuvi saqlandi. Endi u botdagi Manzil tugmasida va saytning Aloqa sahifasida hammaga ko'rinadi.");
}

async function linkAdmin(db: Admin, chatId: number, code: string) {
  const { data: row } = await db.from("telegram_link_codes").select("user_id, expires_at").eq("code", code).maybeSingle();
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    await say(chatId, "Kod noto'g'ri yoki muddati o'tgan. Admin paneldagi Sozlamalar bo'limidan yangi kod oling.");
    return;
  }
  // A code without an account is the owner's one-time code, issued outside the admin panel.
  if (row.user_id) {
    const { data: role } = await db.from("user_roles").select("id").eq("user_id", row.user_id).eq("role", "admin").maybeSingle();
    if (!role) {
      await say(chatId, "Bu kod admin hisobiga tegishli emas.");
      return;
    }
  }
  const { error } = await db.from("telegram_admins").upsert({ chat_id: chatId, user_id: row.user_id }, { onConflict: "chat_id" });
  if (error) throw new Error(`link failed: ${error.message}`);
  await db.from("telegram_link_codes").delete().eq("code", code);
  await setOwnerCommands(chatId);
  await say(
    chatId,
    "✅ Bot do'koningizga bog'landi.\n\n➕ Mahsulot qo'shish: shu yerga rasm yoki video yuboring (10 tagacha), bo'limni tanlang, narxini yozing — nom va tavsifni o'zim yozib, do'konga chiqaraman.\n\n🛍 Yangi buyurtmalar shu yerga keladi.\n⚙️ Do'konni boshqarish: pastdagi tugma yoki /admin",
    { reply_markup: { inline_keyboard: [[{ text: "⚙️ Admin panel", web_app: { url: await adminPanelUrl(db, chatId) } }]] } },
  );
}

async function saveMedia(db: Admin, chatId: number, msg: TgMessage) {
  const photo = msg.photo?.length ? msg.photo[msg.photo.length - 1] : undefined;
  const docKind = msg.document?.mime_type?.startsWith("image/") ? "image" : msg.document?.mime_type?.startsWith("video/") ? "video" : null;
  const file = photo ?? msg.video ?? (docKind ? msg.document : undefined);
  const kind: "image" | "video" = photo ? "image" : msg.video ? "video" : (docKind ?? "image");
  if (!file) return;

  if ((file.file_size ?? 0) > MAX_FILE_BYTES) {
    await say(chatId, "Bu fayl juda katta (20 MB dan oshiq). Kichikroq video yuboring yoki uni admin panel orqali yuklang.");
    return;
  }

  let draft = await openDraft(db, chatId);
  let isNew = false;
  if (!draft) {
    const { data, error } = await db.from("telegram_drafts").insert({ chat_id: chatId }).select("*").single();
    if (error) {
      // An album arrives as several messages at once: another one may have just opened the draft.
      draft = await openDraft(db, chatId);
      if (!draft) throw new Error(`draft failed: ${error.message}`);
    } else {
      draft = data;
      isNew = true;
    }
  }

  const info = await tg<{ file_path?: string }>("getFile", { file_id: file.file_id });
  if (!info.file_path) throw new Error("no file_path");
  const res = await fetch(`${GATEWAY_URL}/file/${info.file_path}`, { headers: gatewayHeaders() });
  if (!res.ok) throw new Error(`file download failed [${res.status}]`);
  const bytes = await res.arrayBuffer();
  const ext = (info.file_path.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || (kind === "video" ? "mp4" : "jpg");
  const contentType = file.mime_type ?? (kind === "video" ? "video/mp4" : "image/jpeg");
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const up = await db.storage.from(IMAGE_BUCKET).upload(path, bytes, { contentType });
  if (up.error) throw new Error(`upload failed: ${up.error.message}`);

  const { data: count } = await db.rpc("telegram_draft_add_media", { _draft_id: draft.id, _path: path, _kind: kind });
  if (!count) {
    await db.storage.from(IMAGE_BUCKET).remove([path]);
    await say(chatId, `Bitta mahsulotga ko'pi bilan ${MAX_MEDIA} ta rasm va video qo'shiladi. Ortiqchasi qo'shilmadi.`);
    return;
  }
  const caption = (msg.caption ?? "").trim().slice(0, 300);
  if (caption && !draft.hint) await db.from("telegram_drafts").update({ hint: caption }).eq("id", draft.id);

  if (isNew) {
    await say(chatId, "Qabul qildim. Yana rasm yoki video yuborishingiz mumkin.\n\nTayyor bo'lsa, bo'limni tanlang:", {
      reply_markup: await categoryKeyboard(db, draft.id),
    });
  }
}

async function chooseCategory(db: Admin, chatId: number, data: string) {
  const [, draftId, categoryId] = data.split(":");
  if (!draftId || !categoryId) return;
  const { data: cat } = await db.from("categories").select("id, name").eq("id", categoryId).maybeSingle();
  const { data: draft } = await db
    .from("telegram_drafts")
    .update({ category_id: categoryId, step: "price", updated_at: new Date().toISOString() })
    .eq("id", draftId)
    .eq("chat_id", chatId)
    .neq("step", "done")
    .select("id")
    .maybeSingle();
  if (!cat || !draft) {
    await say(chatId, "Bu mahsulot allaqachon yakunlangan yoki bekor qilingan. Yangi rasm yuboring.");
    return;
  }
  await say(chatId, `Bo'lim: ${cat.name}.\n\nEndi narxini so'mda yozing. Masalan: 350000`);
}

async function publish(db: Admin, chatId: number, draft: NonNullable<Awaited<ReturnType<typeof openDraft>>>, price: number) {
  const media = readMedia(draft.media).slice(0, MAX_MEDIA);
  if (media.length === 0 || !draft.category_id) {
    await say(chatId, "Avval rasm yoki video yuboring.");
    return;
  }
  // Claim the draft first so a repeated message cannot publish it twice.
  const { data: claimed } = await db
    .from("telegram_drafts")
    .update({ step: "done", updated_at: new Date().toISOString() })
    .eq("id", draft.id)
    .eq("step", "price")
    .select("id")
    .maybeSingle();
  if (!claimed) return;

  await say(chatId, "Yozyapman, bir oz kuting...");
  const { data: cat } = await db.from("categories").select("name").eq("id", draft.category_id).maybeSingle();
  const images = media.filter((m) => m.kind === "image").slice(0, 4).map((m) => m.path);
  let name = draft.hint.split("\n")[0]?.slice(0, 120) || "Yangi mahsulot";
  let description = draft.hint;
  let aiNote = "";
  if (images.length > 0) {
    const { data: signed } = await db.storage.from(IMAGE_BUCKET).createSignedUrls(images, 600);
    const urls = (signed ?? []).map((r) => r.signedUrl).filter((u): u is string => Boolean(u));
    const copy = urls.length > 0 ? await writeProductCopy(urls, cat?.name ?? "", draft.hint) : null;
    if (copy?.ok) {
      name = copy.name || name;
      description = copy.description;
    } else {
      aiNote = "\n\nMatnni sun'iy intellekt yoza olmadi — nom va tavsifni admin panelda to'g'rilang.";
    }
  } else {
    aiNote = "\n\nFaqat video yuborilgani uchun matn yozilmadi — nom va tavsifni admin panelda kiriting.";
  }

  const firstImage = media.find((m) => m.kind === "image")?.path ?? null;
  const { data: product, error } = await db
    .from("products")
    .insert({ category_id: draft.category_id, name, description, price, image_path: firstImage })
    .select("id")
    .single();
  if (error) {
    await db.from("telegram_drafts").update({ step: "price" }).eq("id", draft.id);
    throw new Error(`product insert failed: ${error.message}`);
  }
  const { error: mediaError } = await db
    .from("product_media")
    .insert(media.map((m, i) => ({ product_id: product.id, path: m.path, kind: m.kind, sort_order: i })));
  if (mediaError) console.error("product_media insert failed", mediaError);
  await db.from("telegram_drafts").update({ product_id: product.id }).eq("id", draft.id);

  await say(
    chatId,
    `Do'konga chiqdi.\n\n${name}\nNarxi: ${formatSom(price)}\nBo'lim: ${cat?.name ?? ""}\n\n${description}${aiNote}\n\nYana mahsulot qo'shish uchun yangi rasm yuboring.`,
  );
}

// ---------- Owner tools: admin panel key, orders, report ----------

const ADMIN_KEY_DAYS = 30;
export const hashAdminKey = (key: string) => createHash("sha256").update(`admin-key:${key}`).digest("hex");

/** A fresh address that opens the admin panel signed in; it is only ever sent into the owner's chat. */
async function adminPanelUrl(db: Admin, chatId: number): Promise<string> {
  const key = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
  const [, { error }] = await Promise.all([
    db.from("telegram_admin_sessions").delete().lt("expires_at", new Date().toISOString()),
    db.from("telegram_admin_sessions").insert({
      token_hash: hashAdminKey(key),
      chat_id: chatId,
      expires_at: new Date(Date.now() + ADMIN_KEY_DAYS * 86_400_000).toISOString(),
    }),
  ]);
  if (error) throw new Error(`admin key failed: ${error.message}`);
  return `${SHOP_URL}/tg-admin?k=${key}`;
}

async function setOwnerCommands(chatId: number) {
  await tg("setMyCommands", {
    scope: { type: "chat", chat_id: chatId },
    commands: [
      { command: "start", description: "Menyu" },
      { command: "admin", description: "Admin panel" },
      { command: "buyurtmalar", description: "Faol buyurtmalar" },
      { command: "hisobot", description: "Savdo hisoboti" },
      { command: "adminlar", description: "Adminlar ro'yxati" },
      { command: "cancel", description: "Mahsulot qo'shishni bekor qilish" },
    ],
  }).catch(() => undefined);
}

const STATUS_TEXT: Record<string, string> = {
  new: "🆕 Yangi",
  confirmed: "✅ Tasdiqlangan",
  delivering: "🚚 Yetkazilmoqda",
  done: "📦 Yetkazildi",
  received: "🤝 Xaridor oldi",
  cancelled: "❌ Bekor qilingan",
};
const statusText = (s: string) => STATUS_TEXT[s] ?? s;
const OWNER_STATUSES = ["confirmed", "delivering", "done", "cancelled"];
const CONFIRMABLE = CONFIRMABLE_STATUSES;

async function itemLines(db: Admin, orderId: string): Promise<string[]> {
  const { data } = await db.from("order_items").select("product_name, unit_price, quantity").eq("order_id", orderId).order("id");
  return (data ?? []).map((i) => `• ${esc(i.product_name)} × ${i.quantity} — ${formatSom(i.unit_price * i.quantity)}`);
}

async function ownerOrderText(db: Admin, o: OrderRow): Promise<string> {
  const lines = [`🛍 <b>Buyurtma ${o.number}</b> — ${statusText(o.status)}`, "", ...(await itemLines(db, o.id)), `<b>Jami: ${formatSom(o.total)}</b>`, ""];
  lines.push(`👤 ${esc(o.customer_name)}`, `📞 ${esc(o.phone)}`);
  if (o.telegram_username) lines.push(`✈️ ${esc(o.telegram_username)}`);
  if (o.delivery_address) lines.push(`📍 ${esc(o.delivery_address)}`);
  if (o.note) lines.push(`💬 ${esc(o.note)}`);
  if (!o.customer_chat_id) lines.push("", "ℹ️ Xaridor botga ulanmagan — holat xabarlari unga bormaydi.");
  return lines.join("\n");
}

function ownerOrderKeyboard(o: OrderRow) {
  const b = (text: string, status: string) => ({ text, callback_data: `o:${o.number}:${status}` });
  const rows =
    o.status === "new"
      ? [[b("✅ Tasdiqlash", "confirmed")], [b("❌ Bekor qilish", "cancelled")]]
      : o.status === "confirmed"
        ? [[b("🚚 Yo'lga chiqdi", "delivering")], [b("❌ Bekor qilish", "cancelled")]]
        : o.status === "delivering"
          ? [[b("📦 Yetkazildi", "done")]]
          : [];
  return { inline_keyboard: rows };
}

async function toOwners(db: Admin, text: string, extra: Record<string, unknown> = {}) {
  const { data } = await db.from("telegram_admins").select("chat_id");
  for (const row of data ?? []) {
    await say(row.chat_id, text, { parse_mode: "HTML", ...extra }).catch((e: unknown) => console.error("owner notify failed", e));
  }
  return (data ?? []).length;
}

/** A new order appears in every linked owner chat with one-tap status buttons. */
export async function notifyOwnersNewOrder(db: Admin, o: OrderRow) {
  return toOwners(db, await ownerOrderText(db, o), { reply_markup: ownerOrderKeyboard(o) });
}

export async function notifyOwnersReceived(db: Admin, o: OrderRow) {
  return toOwners(db, `🤝 <b>Buyurtma ${o.number}</b>: xaridor mahsulotni olganini tasdiqladi.\nJami: ${formatSom(o.total)}`);
}

const confirmKeyboard = (o: OrderRow) => ({ inline_keyboard: [[{ text: "✅ Oldim, tasdiqlayman", callback_data: `rc:${o.public_token}` }]] });

/** Tells the buyer about the order's current status; returns false when their chat is not linked. */
export async function notifyCustomerStatus(db: Admin, o: OrderRow): Promise<boolean> {
  if (!o.customer_chat_id) return false;
  const text =
    o.status === "confirmed"
      ? `✅ Buyurtma ${o.number} tasdiqlandi. Tayyorlab, yo'lga chiqaramiz.`
      : o.status === "delivering"
        ? `🚚 Buyurtma ${o.number} yo'lga chiqdi.\n\nQo'lingizga tekkach, pastdagi tugma bilan tasdiqlang.`
        : o.status === "done"
          ? `📦 Buyurtma ${o.number} yetkazildi.\n\nOldingizmi? Iltimos, tasdiqlang:`
          : o.status === "cancelled"
            ? `❌ Buyurtma ${o.number} bekor qilindi. Savol bo'lsa, /aloqa orqali bog'laning.`
            : "";
  if (!text) return false;
  try {
    await say(o.customer_chat_id, text, CONFIRMABLE.includes(o.status) ? { reply_markup: confirmKeyboard(o) } : {});
    return true;
  } catch (error) {
    console.error("customer notify failed", error);
    return false;
  }
}

/** /start o_<token>: the buyer attaches their own chat to their order. */
async function linkCustomerOrder(db: Admin, chatId: number, token: string) {
  const { data: o } = /^[a-f0-9]{32}$/.test(token)
    ? await db.from("orders").select("*").eq("public_token", token).maybeSingle()
    : { data: null };
  if (!o) {
    await say(chatId, "Buyurtma topilmadi. Havolani buyurtma sahifasidan qayta oching.");
    return;
  }
  if (o.customer_chat_id && o.customer_chat_id !== chatId) {
    await say(chatId, "Bu buyurtma boshqa Telegram hisobiga ulangan.");
    return;
  }
  await db.from("orders").update({ customer_chat_id: chatId }).eq("id", o.id);
  const text = [
    `🛍 <b>Buyurtma ${o.number}</b>`,
    "",
    ...(await itemLines(db, o.id)),
    `<b>Jami: ${formatSom(o.total)}</b>`,
    "",
    `Holati: ${statusText(o.status)}`,
    "",
    "Holat o'zgarsa, shu yerga xabar beraman. Mahsulotni olgach, shu yerda tasdiqlaysiz.",
  ].join("\n");
  await say(chatId, text, { parse_mode: "HTML", ...(CONFIRMABLE.includes(o.status) ? { reply_markup: confirmKeyboard(o) } : {}) });
}

async function customerConfirm(db: Admin, chatId: number, token: string) {
  const now = new Date().toISOString();
  const { data: o } = await db
    .from("orders")
    .update({ status: "received", received_at: now, received_notified_at: now })
    .eq("public_token", token)
    .eq("customer_chat_id", chatId)
    .in("status", CONFIRMABLE)
    .select("*")
    .maybeSingle();
  if (!o) {
    await say(chatId, "Bu buyurtma allaqachon tasdiqlangan yoki hali yo'lga chiqmagan.");
    return;
  }
  await say(chatId, `🤝 Rahmat! Buyurtma ${o.number} qabul qilingani tasdiqlandi. Yana kutib qolamiz 🌸`);
  await notifyOwnersReceived(db, o);
}

async function ownerSetStatus(db: Admin, chatId: number, data: string, messageId: number | undefined) {
  const [, num, status] = data.split(":");
  const number = Number(num);
  if (!Number.isInteger(number) || !status || !OWNER_STATUSES.includes(status)) return;
  const { data: o } = await db
    .from("orders")
    .update({ status })
    .eq("number", number)
    .not("status", "in", "(received,cancelled)")
    .select("*")
    .maybeSingle();
  if (!o) {
    await say(chatId, `Buyurtma ${number} allaqachon yopilgan.`);
    return;
  }
  const text = await ownerOrderText(db, o);
  const edited = messageId
    ? await tg("editMessageText", { chat_id: chatId, message_id: messageId, text, parse_mode: "HTML", reply_markup: ownerOrderKeyboard(o) }).then(
        () => true,
        () => false,
      )
    : false;
  if (!edited) await say(chatId, text, { parse_mode: "HTML", reply_markup: ownerOrderKeyboard(o) });
  await notifyCustomerStatus(db, o);
}

async function sendActiveOrders(db: Admin, chatId: number) {
  const { data } = await db
    .from("orders")
    .select("*")
    .in("status", ["new", "confirmed", "delivering"])
    .order("created_at", { ascending: false })
    .order("id")
    .limit(8);
  if (!data?.length) {
    await say(chatId, "Hozir faol buyurtma yo'q. Hammasini Admin panelda ko'rishingiz mumkin: /admin");
    return;
  }
  for (const o of [...data].reverse()) {
    await say(chatId, await ownerOrderText(db, o), { parse_mode: "HTML", reply_markup: ownerOrderKeyboard(o) });
  }
}

async function sendReport(db: Admin, chatId: number) {
  const { data, error } = await db.rpc("sales_report");
  const parsed = salesReportSchema.safeParse(data);
  if (error || !parsed.success) throw new Error(`report failed: ${error?.message ?? "bad shape"}`);
  const r = parsed.data;
  const line = (label: string, p: { orders: number; total: number }) => `${label}: <b>${formatSom(p.total)}</b> (${p.orders} ta)`;
  const statuses = Object.entries(r.by_status).map(([s, c]) => `${statusText(s)}: ${c}`);
  const text = [
    "📊 <b>Savdo hisoboti</b>",
    "",
    line("Bugun", r.today),
    line("7 kun", r.week),
    line("30 kun", r.month),
    line("Jami", r.all),
    "",
    `👥 Xaridorlar: ${r.customers}`,
    ...(statuses.length ? ["", "<b>Holatlar</b>", ...statuses] : []),
    ...(r.top.length ? ["", "<b>30 kunda ko'p sotilgan</b>", ...r.top.map((t, i) => `${i + 1}. ${esc(t.name)} — ${t.quantity} ta`)] : []),
    "",
    "Bekor qilingan buyurtmalar summaga kirmaydi.",
  ].join("\n");
  await say(chatId, text, { parse_mode: "HTML" });
}

async function sendAdminPanel(db: Admin, chatId: number) {
  await say(chatId, "⚙️ Admin panel: buyurtmalar, hisobot, mahsulotlar, bo'limlar va do'kon ma'lumotlari.", {
    reply_markup: { inline_keyboard: [[{ text: "⚙️ Admin panelni ochish", web_app: { url: await adminPanelUrl(db, chatId) } }]] },
  });
}

// ---------- Admins by Telegram ID ----------

/** IDs from the TELEGRAM_ADMIN_IDS setting are always admins; the rest are added from the bot or the panel. */
const permanentAdminIds = () => parseAdminIds(process.env["TELEGRAM_ADMIN_IDS"]);

async function sendAdminList(db: Admin, chatId: number) {
  const { data } = await db.from("telegram_admins").select("chat_id").order("linked_at");
  const fixed = permanentAdminIds();
  const ids = [...new Set([...(data ?? []).map((r) => r.chat_id), ...fixed])];
  const lines = ids.map((id) => `• <code>${id}</code>${id === chatId ? " — siz" : ""}${fixed.includes(id) ? " (doimiy)" : ""}`);
  await say(
    chatId,
    ["👥 <b>Adminlar</b>", "", ...lines, "", "Qo'shish: /addadmin 123456789", "O'chirish: /deladmin 123456789", "O'z ID raqamini bilish uchun odam botga /id deb yozadi."].join("\n"),
    { parse_mode: "HTML" },
  );
}

async function addAdminById(db: Admin, chatId: number, arg: string) {
  const id = parseTelegramId(arg);
  if (id === null) {
    await say(chatId, "ID faqat raqamlardan iborat bo'ladi. Masalan: /addadmin 123456789\n\nOdam o'z ID raqamini botga /id deb yozib biladi.");
    return;
  }
  const { error } = await db.from("telegram_admins").upsert({ chat_id: id }, { onConflict: "chat_id", ignoreDuplicates: true });
  if (error) throw new Error(`add admin failed: ${error.message}`);
  // The bot can only write to people who have opened it, so this message may not arrive.
  const told = await say(id, "✅ Sizga do'kon admini huquqi berildi. Boshlash uchun /start deb yozing.").then(
    () => true,
    () => false,
  );
  await say(chatId, told ? `✅ ${id} admin qilindi va unga xabar yuborildi.` : `✅ ${id} admin qilindi. U botni ochib /start bosgach, admin menyusi chiqadi.`);
}

async function removeAdminById(db: Admin, chatId: number, arg: string) {
  const id = parseTelegramId(arg);
  if (id === null) {
    await say(chatId, "ID faqat raqamlardan iborat bo'ladi. Masalan: /deladmin 123456789");
    return;
  }
  if (id === chatId) {
    await say(chatId, "O'zingizni o'chira olmaysiz.");
    return;
  }
  if (permanentAdminIds().includes(id)) {
    await say(chatId, "Bu ID doimiy adminlar ro'yxatida turibdi, uni botdan o'chirib bo'lmaydi.");
    return;
  }
  const { data } = await db.from("telegram_admins").delete().eq("chat_id", id).select("chat_id");
  await db.from("telegram_admin_sessions").delete().eq("chat_id", id);
  await say(chatId, data?.length ? `🗑 ${id} adminlikdan olindi.` : `${id} adminlar orasida yo'q.`);
}

/** Remembers everyone who opens the bot; a new person who came by an invite link is counted for the inviter. */
async function registerUser(db: Admin, chatId: number, from: TgUser | undefined, referrer: number | null) {
  try {
    let invitedBy: number | null = null;
    if (referrer !== null) {
      const { data: inviter } = await db.from("telegram_users").select("chat_id").eq("chat_id", referrer).maybeSingle();
      invitedBy = inviter ? referrer : null;
    }
    const { data: added } = await db
      .from("telegram_users")
      .upsert(
        { chat_id: chatId, first_name: (from?.first_name ?? "").slice(0, 100), username: (from?.username ?? "").slice(0, 64), referred_by: invitedBy },
        { onConflict: "chat_id", ignoreDuplicates: true },
      )
      .select("chat_id");
    if (!added?.length || invitedBy === null) return;
    const { count } = await db.from("telegram_users").select("chat_id", { count: "exact", head: true }).eq("referred_by", invitedBy);
    await say(invitedBy, `🎉 Havolangiz orqali yangi do'st qo'shildi! Jami taklif qilganlaringiz: ${count ?? 1} ta.`).catch(() => undefined);
  } catch (e) {
    console.error("bot user save failed", e);
  }
}

let botUsername = "";
async function inviteLink(chatId: number) {
  if (!botUsername) botUsername = (await tg<{ username?: string }>("getMe", {})).username ?? "";
  return `https://t.me/${botUsername}?start=${referralPayload(chatId)}`;
}

async function sendReferral(db: Admin, chatId: number) {
  const link = await inviteLink(chatId);
  const { count } = await db.from("telegram_users").select("chat_id", { count: "exact", head: true }).eq("referred_by", chatId);
  await say(chatId, `👥 <b>Do'stlarni taklif qiling</b>\n\nShaxsiy havolangiz:\n${link}\n\nShu havola orqali kirgan har bir yangi odam sizning hisobingizga yoziladi.\nHozirgacha taklif qilganlaringiz: <b>${count ?? 0}</b> ta.`, {
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: {
      inline_keyboard: [[{ text: "📤 Do'stlarga yuborish", url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Gullar va sovg'alar do'koni 🌸")}` }]],
    },
  });
}

/** The channels this chat still has to join. A channel the bot cannot read (it is not an admin there) never blocks anyone. */
async function missingChannels(setting: string | undefined, chatId: number): Promise<string[]> {
  const channels = parseChannels(setting);
  const checks = await Promise.all(
    channels.map(async (channel) => {
      try {
        const member = await tg<{ status?: string }>("getChatMember", { chat_id: channel, user_id: chatId });
        return isSubscribedStatus(member.status);
      } catch {
        console.error(`subscription check failed for ${channel}: is the bot an admin of the channel?`);
        return true;
      }
    }),
  );
  return channels.filter((_, i) => !checks[i]);
}

async function askToSubscribe(chatId: number, channels: string[], again: boolean) {
  await say(chatId, again ? "Hali obuna bo'lmadingiz. Kanallarga obuna bo'lib, so'ng «Tekshirish» tugmasini bosing." : "Botdan foydalanish uchun avval kanalimizga obuna bo'ling 👇", {
    reply_markup: {
      inline_keyboard: [
        ...channels.map((c) => [{ text: `📢 ${c}`, url: channelLink(c) }]),
        [{ text: "✅ Tekshirish", callback_data: "sub" }],
      ],
    },
  });
}

/** Handles one Telegram update. Every chat gets the shop menu; only linked chats can add products. */
export async function handleTelegramUpdate(db: Admin, update: TgUpdate): Promise<void> {
  // Work the answer does not wait for (button spinner, menu button, user record) runs beside it and is finished before returning.
  const side: Promise<unknown>[] = [];
  try {
    await route(db, update, side);
  } finally {
    await Promise.allSettled(side);
  }
}

async function route(db: Admin, update: TgUpdate, side: Promise<unknown>[]): Promise<void> {
  const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
  if (chatId == null) return;
  if (update.message && update.message.chat.type !== "private") return;
  if (update.callback_query) side.push(tg("answerCallbackQuery", { callback_query_id: update.callback_query.id }).catch(() => undefined));

  const text = (update.message?.text ?? "").trim();
  const start = /^\/start(?:@\w+)?(?:\s+(\S+))?$/.exec(text);
  if (start) {
    // Puts the "Do'kon" button next to the message box of this chat; the greeting still works without it.
    side.push(tg("setChatMenuButton", { chat_id: chatId, menu_button: { type: "web_app", text: "Do'kon", web_app: { url: `${SHOP_URL}/` } } }).catch(() => undefined));
    if (start[1] && !start[1].startsWith("r_")) {
      if (start[1].startsWith("o_")) await linkCustomerOrder(db, chatId, start[1].slice(2));
      else await linkAdmin(db, chatId, start[1].toUpperCase());
      return;
    }
  }

  side.push(registerUser(db, chatId, update.message?.from ?? update.callback_query?.from, start?.[1] ? parseReferrer(start[1], chatId) : null));

  const [admin, gate] = await Promise.all([
    db.from("telegram_admins").select("user_id").eq("chat_id", chatId).maybeSingle(),
    db.from("shop_settings").select("required_channels").maybeSingle(),
  ]);
  let linked = admin.data;
  // An ID listed in TELEGRAM_ADMIN_IDS is an admin from its first message, with no code and no web account.
  if (!linked && permanentAdminIds().includes(chatId)) {
    const { error } = await db.from("telegram_admins").upsert({ chat_id: chatId }, { onConflict: "chat_id", ignoreDuplicates: true });
    if (error) throw new Error(`admin by id failed: ${error.message}`);
    linked = { user_id: null };
  }
  // Buyers confirm receipt from their own chat; the order must be attached to it.
  if (update.callback_query?.data?.startsWith("rc:")) {
    await customerConfirm(db, chatId, update.callback_query.data.slice(3));
    return;
  }
  // Required subscription: everyone except admins joins the channels before using the bot.
  if (!linked) {
    const missing = await missingChannels(gate.data?.required_channels, chatId);
    if (missing.length > 0) {
      await askToSubscribe(chatId, missing, update.callback_query?.data === "sub");
      return;
    }
  }
  if (update.callback_query?.data === "sub") {
    await welcome(db, chatId, Boolean(linked));
    return;
  }
  if (update.callback_query?.data === "ref" || /^\/(referal|referral|taklif)\b/i.test(text)) {
    await sendReferral(db, chatId);
    return;
  }
  // The bot is public: the menu and the contacts answer every chat, linked or not.
  if (update.callback_query?.data === "contact" || /^\/(aloqa|contact)\b/i.test(text)) {
    await sendContacts(db, chatId);
    return;
  }
  if (update.callback_query?.data === "loc" || /^\/(manzil|location)\b/i.test(text)) {
    await sendShopLocation(db, chatId);
    return;
  }
  if (/^\/id\b/i.test(text)) {
    await say(chatId, `Sizning Telegram ID raqamingiz: <code>${chatId}</code>`, { parse_mode: "HTML" });
    return;
  }
  if (start || /^\/(menu|katalog|help)\b/i.test(text)) {
    await welcome(db, chatId, Boolean(linked));
    return;
  }
  if (!linked) {
    await welcome(db, chatId, false);
    return;
  }
  // The link stops working the moment the account loses the admin role.
  if (linked.user_id) {
    const { data: role } = await db.from("user_roles").select("id").eq("user_id", linked.user_id).eq("role", "admin").maybeSingle();
    if (!role) {
      await say(chatId, "Hisobingizda admin huquqi yo'q.");
      return;
    }
  }

  const cb = update.callback_query?.data ?? "";
  if (cb.startsWith("o:")) {
    await ownerSetStatus(db, chatId, cb, update.callback_query?.message?.message_id);
    return;
  }
  if (cb === "ol" || /^\/buyurtmalar\b/i.test(text)) {
    await sendActiveOrders(db, chatId);
    return;
  }
  if (cb === "rep" || /^\/hisobot\b/i.test(text)) {
    await sendReport(db, chatId);
    return;
  }
  const adminCmd = /^\/(addadmin|deladmin)(?:@\w+)?(?:\s+(.*))?$/i.exec(text);
  if (adminCmd) {
    if (adminCmd[1]?.toLowerCase() === "addadmin") await addAdminById(db, chatId, adminCmd[2] ?? "");
    else await removeAdminById(db, chatId, adminCmd[2] ?? "");
    return;
  }
  if (/^\/adminlar\b/i.test(text)) {
    await sendAdminList(db, chatId);
    return;
  }
  if (/^\/admin\b/i.test(text)) {
    await sendAdminPanel(db, chatId);
    return;
  }
  if (update.callback_query?.data?.startsWith("c:")) {
    await chooseCategory(db, chatId, update.callback_query.data);
    return;
  }
  const msg = update.message;
  if (!msg) return;

  if (msg.location) {
    await saveShopLocation(db, chatId, msg.location);
    return;
  }
  if (msg.photo?.length || msg.video || msg.document) {
    await saveMedia(db, chatId, msg);
    return;
  }
  if (/^\/(cancel|bekor)\b/i.test(text)) {
    const draft = await openDraft(db, chatId);
    if (draft) {
      const paths = readMedia(draft.media).map((m) => m.path);
      if (paths.length) await db.storage.from(IMAGE_BUCKET).remove(paths);
      await db.from("telegram_drafts").delete().eq("id", draft.id);
    }
    await say(chatId, "Bekor qilindi. Yangi mahsulot uchun rasm yuboring.");
    return;
  }

  const draft = await openDraft(db, chatId);
  if (!draft) {
    await say(chatId, "Mahsulot qo'shish uchun rasm yoki video yuboring.");
    return;
  }
  if (draft.step === "category") {
    await say(chatId, "Avval bo'limni tanlang:", { reply_markup: await categoryKeyboard(db, draft.id) });
    return;
  }
  const price = parsePrice(text);
  if (price == null) {
    await say(chatId, "Narxni faqat raqam bilan yozing. Masalan: 350000\n\nBekor qilish uchun: /cancel");
    return;
  }
  await publish(db, chatId, draft, price);
}
