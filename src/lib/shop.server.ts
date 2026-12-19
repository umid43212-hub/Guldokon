import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { signImagePaths } from "./images";

export type CategoryDTO = {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string | null;
};
export type ProductDTO = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isFeatured: boolean;
  media: MediaDTO[];
};
export type MediaDTO = { url: string; kind: "image" | "video" };
export type SettingsDTO = {
  shopName: string;
  tagline: string;
  phone: string;
  telegramUsername: string;
  address: string;
  workingHours: string;
  deliveryNote: string;
  location: { lat: number; lng: number } | null;
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    // Opaque sb_ keys are not JWTs: send only apikey, not the default Authorization bearer.
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

type Client = ReturnType<typeof publicClient>;
type CategoryRow = Pick<
  Database["public"]["Tables"]["categories"]["Row"],
  "id" | "slug" | "name" | "description" | "image_path"
>;
type ProductRow = Pick<
  Database["public"]["Tables"]["products"]["Row"],
  "id" | "category_id" | "name" | "description" | "price" | "image_path" | "is_featured"
>;

const CATEGORY_COLS = "id, slug, name, description, image_path";
const PRODUCT_COLS = "id, category_id, name, description, price, image_path, is_featured";

type MediaRow = Pick<Database["public"]["Tables"]["product_media"]["Row"], "product_id" | "path" | "kind">;

async function toDtos(client: Client, categories: CategoryRow[], products: ProductRow[], media: MediaRow[]) {
  const urls = await signImagePaths(client, [
    ...categories.map((c) => c.image_path),
    ...products.map((p) => p.image_path),
    ...media.map((m) => m.path),
  ]);
  const mediaByProduct = new Map<string, MediaDTO[]>();
  for (const m of media) {
    const url = urls[m.path];
    if (!url) continue;
    const list = mediaByProduct.get(m.product_id) ?? [];
    list.push({ url, kind: m.kind === "video" ? "video" : "image" });
    mediaByProduct.set(m.product_id, list);
  }
  const pick = (path: string | null) => (path ? (urls[path] ?? null) : null);
  return {
    categories: categories.map(
      (c): CategoryDTO => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        imageUrl: pick(c.image_path),
      }),
    ),
    products: products.map(
      (p): ProductDTO => ({
        id: p.id,
        categoryId: p.category_id,
        name: p.name,
        description: p.description,
        price: p.price,
        imageUrl: pick(p.image_path),
        isFeatured: p.is_featured,
        media: mediaByProduct.get(p.id) ?? [],
      }),
    ),
  };
}

const FALLBACK_SETTINGS: SettingsDTO = {
  shopName: "Guldokon",
  tagline: "",
  phone: "",
  telegramUsername: "",
  address: "",
  workingHours: "",
  deliveryNote: "",
  location: null,
};

async function loadSettings(client: Client): Promise<SettingsDTO> {
  const { data } = await client.from("shop_settings").select("*").maybeSingle();
  if (!data) return FALLBACK_SETTINGS;
  return {
    shopName: data.shop_name,
    tagline: data.tagline,
    phone: data.phone,
    telegramUsername: data.telegram_username,
    address: data.address,
    workingHours: data.working_hours,
    deliveryNote: data.delivery_note,
    location: data.latitude != null && data.longitude != null ? { lat: data.latitude, lng: data.longitude } : null,
  };
}

async function loadCategories(client: Client): Promise<CategoryRow[]> {
  const { data, error } = await client
    .from("categories")
    .select(CATEGORY_COLS)
    .eq("is_active", true)
    .order("sort_order")
    .order("id");
  if (error) throw new Error("Bo'limlarni yuklab bo'lmadi");
  return data;
}

/** Everything the storefront shows: the catalogue is small, so one read serves every page. */
export async function loadShop() {
  const client = publicClient();
  const [settings, categories, productsRes, mediaRes] = await Promise.all([
    loadSettings(client),
    loadCategories(client),
    client
      .from("products")
      .select(PRODUCT_COLS)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(500),
    client.from("product_media").select("product_id, path, kind").order("sort_order").order("id").limit(5000),
  ]);
  if (productsRes.error) throw new Error("Mahsulotlarni yuklab bo'lmadi");
  const shownIds = new Set(productsRes.data.map((p) => p.id));
  const media = (mediaRes.data ?? []).filter((m) => shownIds.has(m.product_id));
  const dtos = await toDtos(client, categories, productsRes.data, media);
  return { settings, ...dtos };
}

export type OrderInput = {
  customerName: string;
  phone: string;
  telegramUsername: string;
  deliveryAddress: string;
  note: string;
  items: { productId: string; quantity: number }[];
};

export async function submitOrder(input: OrderInput): Promise<{ ok: true; number: number; token: string } | { ok: false; error: string }> {
  const client = publicClient();
  const { data, error } = await client.rpc("place_order_v2", {
    _customer_name: input.customerName,
    _phone: input.phone,
    _telegram_username: input.telegramUsername,
    _delivery_address: input.deliveryAddress,
    _note: input.note,
    _items: input.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
  });
  if (error || data == null) {
    console.error("place_order failed", error);
    const message = error?.message ?? "";
    if (message.includes("product_unavailable")) {
      return { ok: false, error: "Savatdagi mahsulotlardan biri hozir sotuvda yo'q. Savatni yangilang." };
    }
    if (message.includes("invalid_phone")) return { ok: false, error: "Telefon raqamini to'liq kiriting." };
    return { ok: false, error: "Buyurtmani yuborib bo'lmadi. Qaytadan urinib ko'ring." };
  }
  const placed = typeof data === "object" && data !== null && !Array.isArray(data) ? data : {};
  const number = Number(placed["number"]);
  const token = typeof placed["token"] === "string" ? placed["token"] : "";
  if (!Number.isFinite(number) || !token) return { ok: false, error: "Buyurtmani yuborib bo'lmadi. Qaytadan urinib ko'ring." };
  return { ok: true, number, token };
}
