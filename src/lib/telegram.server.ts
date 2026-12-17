import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { writeProductCopy } from "./ai.server";
import { IMAGE_BUCKET } from "./images";
import { parsePrice } from "./telegram-price";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const MAX_MEDIA = 10;
const MAX_FILE_BYTES = 20 * 1024 * 1024; // Telegram lets bots download files up to 20 MB.

type Admin = SupabaseClient<Database>;
type DraftMedia = { path: string; kind: "image" | "video" };

type TgFile = { file_id: string; file_size?: number; mime_type?: string };
type TgMessage = {
  message_id: number;
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  photo?: TgFile[];
  video?: TgFile;
  document?: TgFile;
};
export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; data?: string; message?: { chat: { id: number } } };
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
async function shopKeyboard(db: Admin) {
  const { data } = await db.from("categories").select("name, slug").eq("is_active", true).order("sort_order").order("id").limit(12);
  const sections = (data ?? []).map((c) => ({
    text: `${categoryIcon(c.slug)} ${c.name}`,
    web_app: { url: `${SHOP_URL}/category/${encodeURIComponent(c.slug)}` },
  }));
  const rows: Record<string, unknown>[][] = [[{ text: "🌸 Do'konni ochish", web_app: { url: `${SHOP_URL}/` } }]];
  for (let i = 0; i < sections.length; i += 2) rows.push(sections.slice(i, i + 2));
  rows.push([
    { text: "🛒 Savat", web_app: { url: `${SHOP_URL}/cart` } },
    { text: "📞 Aloqa", callback_data: "contact" },
  ]);
  return { inline_keyboard: rows };
}

/** The greeting every customer sees: the shop photo, a short welcome and the menu. */
async function welcome(db: Admin, chatId: number, isOwner: boolean) {
  const { data: shop } = await db.from("shop_settings").select("shop_name, tagline, working_hours, delivery_note").maybeSingle();
  const lines = [
    `🌸 <b>${esc(shop?.shop_name || "Guldokon")}</b>`,
    shop?.tagline ? `<i>${esc(shop.tagline)}</i>` : "",
    "",
    "Assalomu alaykum, xush kelibsiz! Sovg'ani shu yerning o'zida tanlab, buyurtma bering.",
    "",
    shop?.working_hours ? `🕘 ${esc(shop.working_hours)}` : "",
    shop?.delivery_note ? `🚚 ${esc(shop.delivery_note)}` : "",
    isOwner ? "\n➕ Mahsulot qo'shish uchun shu yerga rasm yoki video yuboring." : "",
  ];
  const caption = lines.filter((l, i) => l !== "" || (i > 0 && lines[i - 1] !== "")).join("\n").trim();
  const reply_markup = await shopKeyboard(db);
  try {
    await tg("sendPhoto", { chat_id: chatId, photo: `${SHOP_URL}/hero.jpg`, caption, parse_mode: "HTML", reply_markup });
  } catch {
    // The photo is decoration: the menu must arrive even when Telegram cannot fetch it.
    await say(chatId, caption, { parse_mode: "HTML", reply_markup });
  }
}

async function sendContacts(db: Admin, chatId: number) {
  const { data: shop } = await db.from("shop_settings").select("phone, telegram_username, address, working_hours, delivery_note").maybeSingle();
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
    reply_markup: { inline_keyboard: [[{ text: "🌸 Do'konni ochish", web_app: { url: `${SHOP_URL}/` } }]] },
  });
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
  await say(
    chatId,
    "Bot do'koningizga bog'landi.\n\nMahsulot qo'shish uchun shu yerga rasm yoki video yuboring (10 tagacha). Keyin bo'limni tanlaysiz, narxini yozasiz — nom va tavsifni o'zim yozib, do'konga chiqaraman.",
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

/** Handles one Telegram update. Every chat gets the shop menu; only linked chats can add products. */
export async function handleTelegramUpdate(db: Admin, update: TgUpdate): Promise<void> {
  const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
  if (chatId == null) return;
  if (update.message && update.message.chat.type !== "private") return;

  const text = (update.message?.text ?? "").trim();
  const start = /^\/start(?:@\w+)?(?:\s+(\S+))?$/.exec(text);
  if (start) {
    // Puts the "Do'kon" button next to the message box of this chat; the greeting still works without it.
    await tg("setChatMenuButton", { chat_id: chatId, menu_button: { type: "web_app", text: "Do'kon", web_app: { url: `${SHOP_URL}/` } } }).catch(() => undefined);
    if (start[1]) {
      await linkAdmin(db, chatId, start[1].toUpperCase());
      return;
    }
  }

  const { data: linked } = await db.from("telegram_admins").select("user_id").eq("chat_id", chatId).maybeSingle();
  if (update.callback_query) await tg("answerCallbackQuery", { callback_query_id: update.callback_query.id }).catch(() => undefined);
  // The bot is public: the menu and the contacts answer every chat, linked or not.
  if (update.callback_query?.data === "contact" || /^\/(aloqa|contact)\b/i.test(text)) {
    await sendContacts(db, chatId);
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

  if (update.callback_query?.data?.startsWith("c:")) {
    await chooseCategory(db, chatId, update.callback_query.data);
    return;
  }
  const msg = update.message;
  if (!msg) return;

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
