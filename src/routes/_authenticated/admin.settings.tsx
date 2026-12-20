import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { createBotLinkCode, type BotLinkCode } from "@/lib/telegram.functions";
import { parseTelegramId } from "@/lib/telegram-admin-ids";
import { MAX_CHANNELS, parseChannels } from "@/lib/telegram-growth";
import { formatPoint, mapLink, parseLocation } from "@/lib/location";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: SettingsPage,
});

const FIELDS = [
  { key: "shop_name", label: "Do'kon nomi", placeholder: "Guldokon" },
  { key: "tagline", label: "Qisqa shior", placeholder: "Gullar, shokolad va bayram kostyumlari" },
  { key: "phone", label: "Telefon raqami", placeholder: "+998 90 123 45 67" },
  { key: "telegram_username", label: "Telegram username", placeholder: "guldokon" },
  { key: "address", label: "Do'kon manzili", placeholder: "Shahar, ko'cha, uy" },
  { key: "working_hours", label: "Ish vaqti", placeholder: "Har kuni 09:00 – 22:00" },
  { key: "delivery_note", label: "Yetkazib berish haqida", placeholder: "Shahar bo'ylab yetkazib beramiz" },
  { key: "required_channels", label: "Majburiy obuna kanallari", placeholder: "@kanalingiz" },
] as const;

type Key = (typeof FIELDS)[number]["key"];
type Form = Record<Key, string>;

function SettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const [location, setLocation] = useState("");
  const [locating, setLocating] = useState(false);

  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("shop_settings").select("*").single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (settings.data && !form) {
      const d = settings.data;
      setForm({
        shop_name: d.shop_name,
        tagline: d.tagline,
        phone: d.phone,
        telegram_username: d.telegram_username,
        address: d.address,
        working_hours: d.working_hours,
        delivery_note: d.delivery_note,
        required_channels: d.required_channels,
      });
      if (d.latitude != null && d.longitude != null) setLocation(formatPoint({ lat: d.latitude, lng: d.longitude }));
    }
  }, [settings.data, form]);

  const save = useMutation({
    mutationFn: async (values: Form) => {
      const point = parseLocation(location);
      const { error } = await supabase
        .from("shop_settings")
        .update({
          ...values,
          telegram_username: values.telegram_username.replace(/^@/, "").trim(),
          required_channels: parseChannels(values.required_channels).join(", "),
          latitude: point?.lat ?? null,
          longitude: point?.lng ?? null,
        })
        .eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saqlandi");
      void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      void queryClient.invalidateQueries({ queryKey: ["shop"] });
    },
    onError: () => toast.error("Saqlab bo'lmadi"),
  });

  if (settings.isError) {
    return (
      <p role="alert" className="py-16 text-center text-destructive">
        Sozlamalarni yuklab bo'lmadi.
      </p>
    );
  }
  if (!form) return <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>;

  const point = parseLocation(location);

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      toast.error("Bu qurilmada joylashuvni aniqlab bo'lmaydi. Botga lokatsiya yuboring.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation(formatPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setLocating(false);
      },
      () => {
        toast.error("Joylashuvga ruxsat berilmadi. Botga lokatsiya yuboring.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (location.trim() && !parseLocation(location)) {
      toast.error("Joylashuvni o'qib bo'lmadi. Koordinatani 39.7747, 64.4286 ko'rinishida yozing.");
      return;
    }
    if (form && form.required_channels.trim() && parseChannels(form.required_channels).length === 0) {
      toast.error("Kanalni @nomi bilan yozing, masalan @guldokon.");
      return;
    }
    if (form) save.mutate(form);
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-4xl font-semibold">Sozlamalar</h1>
      <p className="mt-2 text-sm text-muted-foreground">Bu ma'lumotlar do'kon sahifalarida xaridorlarga ko'rinadi.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5">
        {FIELDS.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label htmlFor={f.key}>{f.label}</Label>
            <Input
              id={f.key}
              value={form[f.key]}
              placeholder={f.placeholder}
              maxLength={200}
              required={f.key === "shop_name"}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
            {f.key === "required_channels" && (
              <p className="text-xs text-muted-foreground">
                Botdan foydalanish uchun odamlar shu kanallarga obuna bo'lishi shart bo'ladi. Bir nechta bo'lsa vergul bilan yozing (eng ko'pi {MAX_CHANNELS} ta). Bo'sh qoldirsangiz, majburiy obuna o'chadi. Botni har bir kanalga admin qilib qo'shing — aks holda obunani tekshira olmaydi.
              </p>
            )}
          </div>
        ))}
        <div className="space-y-1.5">
          <Label htmlFor="location">Xaritadagi joylashuv</Label>
          <Input
            id="location"
            value={location}
            placeholder="39.7747, 64.4286 yoki xarita havolasi"
            maxLength={500}
            onChange={(e) => setLocation(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <button type="button" disabled={locating} onClick={useMyLocation} className="font-medium text-primary underline-offset-4 hover:underline disabled:opacity-60">
              {locating ? "Aniqlanmoqda..." : "Hozir turgan joyimni qo'yish"}
            </button>
            {point && (
              <a href={mapLink(point)} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                Xaritada tekshirish
              </a>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Eng oson yo'li: Telegram botga do'kon joylashuvini (lokatsiya) yuboring — o'zi saqlanadi. Bo'sh qoldirsangiz, xarita ko'rsatilmaydi.
          </p>
        </div>
        <button
          type="submit"
          disabled={save.isPending}
          className="inline-flex h-11 items-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {save.isPending ? "Saqlanmoqda..." : "Saqlash"}
        </button>
      </form>
      <Referrals />
      <BotLink />
    </div>
  );
}

function Referrals() {
  const stats = useQuery({
    queryKey: ["admin", "referrals"],
    queryFn: async () => {
      const [users, invited, top] = await Promise.all([
        supabase.from("telegram_users").select("chat_id", { count: "exact", head: true }),
        supabase.from("telegram_users").select("chat_id", { count: "exact", head: true }).not("referred_by", "is", null),
        supabase.from("referral_stats").select("chat_id, first_name, username, invited").order("invited", { ascending: false }).order("chat_id").limit(20),
      ]);
      if (users.error || invited.error || top.error) throw new Error("referrals");
      return { users: users.count ?? 0, invited: invited.count ?? 0, top: top.data };
    },
  });
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-2xl font-semibold">Referal</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Botdagi «Do'stlarni taklif qilish» tugmasi har bir odamga shaxsiy havola beradi. Kim nechta odam olib kelgani shu yerda ko'rinadi.
      </p>
      {stats.isError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Ro'yxatni yuklab bo'lmadi.
        </p>
      )}
      {stats.data && (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-secondary p-3">
              <dt className="text-xs text-muted-foreground">Bot foydalanuvchilari</dt>
              <dd className="text-2xl font-semibold text-primary">{stats.data.users}</dd>
            </div>
            <div className="rounded-xl bg-secondary p-3">
              <dt className="text-xs text-muted-foreground">Taklif orqali kelgan</dt>
              <dd className="text-2xl font-semibold text-primary">{stats.data.invited}</dd>
            </div>
          </dl>
          {stats.data.top.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Hali hech kim do'stini taklif qilmagan.</p>
          ) : (
            <ol className="mt-4 divide-y divide-border">
              {stats.data.top.map((r, i) => (
                <li key={r.chat_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
                  <span className="w-5 text-muted-foreground">{i + 1}.</span>
                  <span className="min-w-0 truncate">
                    {r.first_name || "Ismsiz"} {r.username && <span className="text-muted-foreground">@{r.username}</span>}{" "}
                    <span className="text-xs text-muted-foreground">ID {r.chat_id}</span>
                  </span>
                  <span className="font-semibold text-primary">{r.invited} ta</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

function BotLink() {
  const queryClient = useQueryClient();
  const createCode = useServerFn(createBotLinkCode);
  const [link, setLink] = useState<Extract<BotLinkCode, { ok: true }> | null>(null);
  const [newId, setNewId] = useState("");

  const admins = useQuery({
    queryKey: ["admin", "bot-link"],
    queryFn: async () => {
      const { data, error } = await supabase.from("telegram_admins").select("chat_id, linked_at").order("linked_at").order("chat_id");
      if (error) throw error;
      return data;
    },
    refetchInterval: link ? 4000 : false,
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin", "bot-link"] });

  const getCode = useMutation({
    mutationFn: () => createCode(),
    onSuccess: (result) => {
      if (result.ok) setLink(result);
      else toast.error(result.error);
    },
    onError: () => toast.error("Kod olib bo'lmadi"),
  });
  const add = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from("telegram_admins").insert({ chat_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewId("");
      toast.success("Admin qo'shildi");
      refresh();
    },
    onError: (error: { code?: string }) => toast.error(error.code === "23505" ? "Bu ID allaqachon admin" : "Qo'shib bo'lmadi"),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from("telegram_admins").delete().eq("chat_id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Admin olib tashlandi");
      refresh();
    },
    onError: () => toast.error("Olib tashlab bo'lmadi"),
  });

  function onAdd(e: FormEvent) {
    e.preventDefault();
    const id = parseTelegramId(newId);
    if (id === null) toast.error("ID faqat raqamlardan iborat bo'ladi");
    else add.mutate(id);
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-2xl font-semibold">Telegram adminlar</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Shu ro'yxatdagi Telegram hisoblar botga rasm yuborib mahsulot qo'sha oladi, buyurtmalarni oladi va admin panelni ochadi. O'z ID
        raqamini bilish uchun odam botga <span className="font-mono">/id</span> deb yozadi.
      </p>

      {admins.isError ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          Ro'yxatni yuklab bo'lmadi.
        </p>
      ) : (admins.data?.length ?? 0) === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Hozircha hech kim qo'shilmagan.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {admins.data?.map((a) => (
            <li key={a.chat_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
              <span className="truncate font-mono text-sm">{a.chat_id}</span>
              <button
                type="button"
                onClick={() => remove.mutate(a.chat_id)}
                disabled={remove.isPending}
                aria-label={`${a.chat_id} ni olib tashlash`}
                className="inline-flex h-8 shrink-0 items-center rounded-full border border-border px-3 text-xs disabled:opacity-60"
              >
                Olib tashlash
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onAdd} className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="new_admin_id">Telegram ID</Label>
          <Input id="new_admin_id" inputMode="numeric" value={newId} placeholder="123456789" maxLength={15} onChange={(e) => setNewId(e.target.value)} />
        </div>
        <button
          type="submit"
          disabled={add.isPending}
          className="inline-flex h-10 shrink-0 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {add.isPending ? "Qo'shilmoqda..." : "Admin qo'shish"}
        </button>
      </form>

      <div className="mt-6 space-y-3 border-t border-border pt-5">
        <p className="text-sm text-muted-foreground">ID ni bilmasangiz, kod orqali ham bog'lash mumkin:</p>
        <button
          type="button"
          onClick={() => getCode.mutate()}
          disabled={getCode.isPending}
          className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-semibold disabled:opacity-60"
        >
          {getCode.isPending ? "Kod olinmoqda..." : link ? "Yangi kod olish" : "Bog'lash kodini olish"}
        </button>
        {link && (
          <div className="rounded-xl bg-secondary p-4 text-sm">
            <p>
              Kodingiz: <span className="font-mono text-base font-semibold tracking-widest">{link.code}</span> (15 daqiqa amal qiladi)
            </p>
            {link.botUsername && (
              <a
                href={`https://t.me/${link.botUsername}?start=${link.code}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex h-10 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground"
              >
                @{link.botUsername} botini ochish
              </a>
            )}
            <p className="mt-3 text-muted-foreground">
              Tugma ochilmasa, botga shu xabarni yuboring: <span className="font-mono">/start {link.code}</span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
