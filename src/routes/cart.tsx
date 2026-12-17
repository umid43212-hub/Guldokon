import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { PageError, PageNotFound } from "@/components/page-states";
import { SiteShell } from "@/components/site-shell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { orderBotLink, pingOrderEvent } from "@/lib/bot-api";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { placeOrder } from "@/lib/shop.functions";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/cart")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Savat — Guldokon" },
      { name: "description", content: "Savatingizdagi mahsulotlar va buyurtma berish." },
      { property: "og:title", content: "Savat — Guldokon" },
      { property: "og:description", content: "Savatingizdagi mahsulotlar va buyurtma berish." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

type TelegramWindow = { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { username?: string; first_name?: string } } } } };

function CartPage() {
  const { items, total, setQty, clear } = useCart();
  const queryClient = useQueryClient();
  const submit = useServerFn(placeOrder);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [telegram, setTelegram] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [placed, setPlaced] = useState<{ number: number; token: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Inside Telegram the customer's name and username are offered as a starting point only.
  useEffect(() => {
    const user = (window as TelegramWindow).Telegram?.WebApp?.initDataUnsafe?.user;
    if (user?.username) setTelegram((v) => v || `@${user.username}`);
    if (user?.first_name) setName((v) => v || (user.first_name ?? ""));
  }, []);

  const mutation = useMutation({
    mutationFn: () =>
      submit({
        data: {
          customerName: name,
          phone,
          telegramUsername: telegram,
          deliveryAddress: address,
          note,
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        },
      }),
    onSuccess: (result) => {
      if (result.ok) {
        setPlaced({ number: result.number, token: result.token });
        // The shop owner hears about the order in Telegram straight away.
        void pingOrderEvent(result.token);
        clear();
        setFormError(null);
      } else {
        setFormError(result.error);
        void queryClient.invalidateQueries({ queryKey: shopQuery.queryKey });
      }
    },
    onError: () => setFormError("Buyurtmani yuborib bo'lmadi. Ma'lumotlarni tekshirib, qaytadan urinib ko'ring."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setFormError("Ismingizni kiriting.");
    if (phone.replace(/\D/g, "").length < 9) return setFormError("Telefon raqamini to'liq kiriting.");
    setFormError(null);
    mutation.mutate();
  }

  if (placed !== null) {
    return (
      <SiteShell>
        <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
          <span className="inline-flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-7" aria-hidden="true" />
          </span>
          <h1 className="mt-6 text-4xl font-semibold">Buyurtma qabul qilindi</h1>
          <p className="mt-3 text-muted-foreground">
            Buyurtma raqami: <span className="font-semibold text-foreground">{placed.number}</span>. Tez orada siz bilan
            bog'lanamiz.
          </p>
          <a
            href={orderBotLink(placed.token)}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex h-12 w-full items-center justify-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground"
          >
            Telegramda kuzatish
          </a>
          <p className="mt-2 text-xs text-muted-foreground">
            Bot buyurtma holatini yozib turadi, mahsulotni olgach o'sha yerda tasdiqlaysiz.
          </p>
          <Link
            to="/order/$token"
            params={{ token: placed.token }}
            className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full border border-border px-8 text-sm font-semibold"
          >
            Buyurtma holati
          </Link>
          <Link to="/catalog" className="mt-5 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Xaridni davom ettirish
          </Link>
        </div>
      </SiteShell>
    );
  }

  return (
    <SiteShell>
      <div className="mx-auto max-w-5xl px-4 py-10 md:py-14">
        <h1 className="text-3xl font-semibold md:text-6xl">Savat</h1>
        {items.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-muted-foreground">Savatingiz bo'sh.</p>
            <Link
              to="/catalog"
              className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground"
            >
              Katalogga o'tish
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl border border-border bg-card p-3"
                >
                  <div className="size-24 overflow-hidden rounded-xl bg-muted">
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt="" width={96} height={96} className="size-full object-cover" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <p className="truncate font-display text-xl font-semibold">{item.name}</p>
                    <p className="text-sm text-muted-foreground">{formatPrice(item.price)}</p>
                    <div className="mt-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                      <div className="inline-flex h-9 items-center rounded-full border border-border">
                        <button
                          type="button"
                          aria-label={`${item.name}: kamaytirish`}
                          onClick={() => setQty(item.productId, item.quantity - 1)}
                          className="inline-flex size-9 items-center justify-center"
                        >
                          <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`${item.name}: ko'paytirish`}
                          onClick={() => setQty(item.productId, item.quantity + 1)}
                          className="inline-flex size-9 items-center justify-center"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="min-w-0 truncate text-right text-sm font-semibold text-primary">
                        {formatPrice(item.price * item.quantity)}
                      </p>
                      <button
                        type="button"
                        aria-label={`${item.name}: o'chirish`}
                        onClick={() => setQty(item.productId, 0)}
                        className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <form onSubmit={onSubmit} className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h2 className="text-3xl font-semibold">Buyurtma berish</h2>
              <div className="space-y-1.5">
                <Label htmlFor="name">Ismingiz</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Telefon raqami</Label>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="+998 90 123 45 67"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={30}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="telegram">Telegram (ixtiyoriy)</Label>
                <Input
                  id="telegram"
                  placeholder="@username"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  maxLength={64}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address">Yetkazish manzili</Label>
                <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="note">Izoh (ixtiyoriy)</Label>
                <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
              </div>
              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm text-muted-foreground">Jami</span>
                <span className="text-xl font-semibold text-primary">{formatPrice(total)}</span>
              </div>
              {formError && (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                disabled={mutation.isPending}
                className="inline-flex h-12 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {mutation.isPending ? "Yuborilmoqda..." : "Buyurtmani yuborish"}
              </button>
            </form>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
