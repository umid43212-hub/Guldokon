import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { createBotLinkCode, type BotLinkCode } from "@/lib/telegram.functions";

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
] as const;

type Key = (typeof FIELDS)[number]["key"];
type Form = Record<Key, string>;

function SettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);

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
      });
    }
  }, [settings.data, form]);

  const save = useMutation({
    mutationFn: async (values: Form) => {
      const { error } = await supabase
        .from("shop_settings")
        .update({ ...values, telegram_username: values.telegram_username.replace(/^@/, "").trim() })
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

  function onSubmit(e: FormEvent) {
    e.preventDefault();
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
          </div>
        ))}
        <button
          type="submit"
          disabled={save.isPending}
          className="inline-flex h-11 items-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {save.isPending ? "Saqlanmoqda..." : "Saqlash"}
        </button>
      </form>
      <BotLink />
    </div>
  );
}

function BotLink() {
  const queryClient = useQueryClient();
  const createCode = useServerFn(createBotLinkCode);
  const [link, setLink] = useState<Extract<BotLinkCode, { ok: true }> | null>(null);

  const linked = useQuery({
    queryKey: ["admin", "bot-link"],
    queryFn: async () => {
      const { data, error } = await supabase.from("telegram_admins").select("chat_id, linked_at");
      if (error) throw error;
      return data;
    },
    refetchInterval: link ? 4000 : false,
  });
  const isLinked = (linked.data?.length ?? 0) > 0;

  const getCode = useMutation({
    mutationFn: () => createCode(),
    onSuccess: (result) => {
      if (result.ok) setLink(result);
      else toast.error(result.error);
    },
    onError: () => toast.error("Kod olib bo'lmadi"),
  });
  const unlink = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("telegram_admins").delete().gte("chat_id", -9007199254740991);
      if (error) throw error;
    },
    onSuccess: () => {
      setLink(null);
      toast.success("Bot uzildi");
      void queryClient.invalidateQueries({ queryKey: ["admin", "bot-link"] });
    },
    onError: () => toast.error("Uzib bo'lmadi"),
  });

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-2xl font-semibold">Telegram bot</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Botga rasm yoki video yuborsangiz, u bo'lim va narxni so'raydi, nom va tavsifni o'zi yozib, mahsulotni do'konga chiqaradi.
      </p>
      {isLinked ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium text-primary">Bot hisobingizga bog'langan.</p>
          <button
            type="button"
            onClick={() => unlink.mutate()}
            disabled={unlink.isPending}
            className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm disabled:opacity-60"
          >
            Botni uzish
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={() => getCode.mutate()}
            disabled={getCode.isPending}
            className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {getCode.isPending ? "Kod olinmoqda..." : link ? "Yangi kod olish" : "Botni bog'lash kodini olish"}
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
      )}
    </section>
  );
}
