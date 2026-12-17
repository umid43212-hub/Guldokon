import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { z } from "zod";
import { SiteShell } from "@/components/site-shell";
import { supabase } from "@/integrations/supabase/client";
import { orderBotLink, pingOrderEvent } from "@/lib/bot-api";
import { formatPrice } from "@/lib/format";
import { canConfirmReceipt } from "@/lib/order-rules";

export const Route = createFileRoute("/order/$token")({
  head: () => ({
    meta: [
      { title: "Buyurtma holati — Guldokon" },
      { name: "description", content: "Buyurtmangiz holati va qabul qilganingizni tasdiqlash." },
      { property: "og:title", content: "Buyurtma holati — Guldokon" },
      { property: "og:description", content: "Buyurtmangiz holati va qabul qilganingizni tasdiqlash." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

const orderSchema = z.object({
  number: z.coerce.number(),
  status: z.string(),
  total: z.coerce.number(),
  created_at: z.string(),
  received_at: z.string().nullable(),
  items: z.array(z.object({ name: z.string(), price: z.coerce.number(), quantity: z.coerce.number() })),
});

const STEPS = [
  { value: "new", label: "Qabul qilindi" },
  { value: "confirmed", label: "Tasdiqlandi" },
  { value: "delivering", label: "Yo'lda" },
  { value: "done", label: "Yetkazildi" },
  { value: "received", label: "Siz oldingiz" },
] as const;

function OrderPage() {
  const { token } = Route.useParams();
  const queryClient = useQueryClient();
  const key = ["order", token];

  const order = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_status", { _token: token });
      if (error) throw error;
      return data == null ? null : orderSchema.parse(data);
    },
    refetchInterval: 30_000,
  });

  const confirm = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("confirm_order_received", { _token: token });
      if (error) throw error;
      if (data === true) await pingOrderEvent(token);
      return data === true;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const status = order.data?.status;
  const current = STEPS.findIndex((s) => s.value === status);

  return (
    <SiteShell>
      <div className="mx-auto max-w-xl px-4 py-10 md:py-14">
        {order.isPending && <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>}
        {order.isError && (
          <p role="alert" className="py-16 text-center text-destructive">
            Buyurtmani yuklab bo'lmadi. Sahifani yangilang.
          </p>
        )}
        {order.data === null && (
          <div className="py-16 text-center">
            <h1 className="text-4xl font-semibold">Buyurtma topilmadi</h1>
            <p className="mt-3 text-muted-foreground">Havola noto'g'ri yoki buyurtma o'chirilgan.</p>
            <Link to="/catalog" className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground">
              Katalogga o'tish
            </Link>
          </div>
        )}
        {order.data && (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">Buyurtma holati</p>
            <h1 className="mt-2 text-3xl font-semibold md:text-5xl">Buyurtma {order.data.number}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {new Date(order.data.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}
            </p>

            {order.data.status === "cancelled" ? (
              <p className="mt-8 rounded-2xl border border-destructive/40 bg-destructive/5 p-5 font-semibold text-destructive">
                Buyurtma bekor qilingan.
              </p>
            ) : (
              <ol className="mt-8 space-y-3" aria-label="Buyurtma bosqichlari">
                {STEPS.map((step, i) => {
                  const reached = i <= current;
                  return (
                    <li key={step.value} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                      <span
                        className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                          reached ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"
                        }`}
                      >
                        {reached ? <Check className="size-4" aria-hidden="true" /> : i + 1}
                      </span>
                      <span className={reached ? "font-semibold" : "text-muted-foreground"}>
                        {step.label}
                        {i === current && <span className="sr-only"> (hozirgi holat)</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {canConfirmReceipt(order.data.status) && (
              <div className="mt-8 rounded-2xl border border-border bg-card p-5">
                <p className="font-semibold">Mahsulotni oldingizmi?</p>
                <p className="mt-1 text-sm text-muted-foreground">Qo'lingizga tekkach, shu yerda tasdiqlang.</p>
                <button
                  type="button"
                  onClick={() => confirm.mutate()}
                  disabled={confirm.isPending}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {confirm.isPending ? "Yuborilmoqda..." : "Oldim, tasdiqlayman"}
                </button>
                {(confirm.isError || confirm.data === false) && (
                  <p role="alert" className="mt-3 text-sm text-destructive">
                    Tasdiqlab bo'lmadi. Sahifani yangilab, qaytadan urinib ko'ring.
                  </p>
                )}
              </div>
            )}
            {order.data.status === "received" && (
              <p className="mt-8 rounded-2xl border border-primary/30 bg-primary/5 p-5 font-semibold text-primary">
                Qabul qilganingiz tasdiqlandi. Rahmat!
              </p>
            )}

            <ul className="mt-8 space-y-2 border-t border-border pt-5 text-sm">
              {order.data.items.map((item, i) => (
                <li key={`${item.name}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <span className="min-w-0 truncate">
                    {item.name} × {item.quantity}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex justify-between border-t border-border pt-4 font-semibold">
              <span>Jami</span>
              <span className="text-primary">{formatPrice(order.data.total)}</span>
            </p>

            {order.data.status !== "received" && order.data.status !== "cancelled" && (
              <a
                href={orderBotLink(token)}
                target="_blank"
                rel="noreferrer"
                className="mt-8 inline-flex h-12 w-full items-center justify-center rounded-full border border-border text-sm font-semibold"
              >
                Telegramda kuzatish
              </a>
            )}
          </>
        )}
      </div>
    </SiteShell>
  );
}
