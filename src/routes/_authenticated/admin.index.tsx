import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { notifyOrderStatus } from "@/lib/bot-api";
import { formatPrice, ORDER_STATUSES, phoneLink, telegramLink } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: OrdersPage,
});

function OrdersPage() {
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(id, product_name, unit_price, quantity)")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
      // The buyer hears about it in Telegram when their chat is attached to the order.
      return notifyOrderStatus(id);
    },
    onSuccess: (told) => {
      toast.success(told ? "Holat yangilandi, xaridorga Telegramda xabar berildi" : "Holat yangilandi");
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    },
    onError: () => toast.error("Holatni o'zgartirib bo'lmadi"),
  });

  if (orders.isPending) return <p className="py-16 text-center text-muted-foreground">Yuklanmoqda...</p>;
  if (orders.isError) {
    return (
      <p role="alert" className="py-16 text-center text-destructive">
        Buyurtmalarni yuklab bo'lmadi.
      </p>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-semibold">Buyurtmalar</h1>
      {orders.data.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">Hozircha buyurtma yo'q.</p>
      ) : (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {orders.data.map((o) => (
            <li key={o.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="font-display text-2xl font-semibold">Buyurtma {o.number}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(o.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}
                  </p>
                </div>
                <select
                  aria-label={`Buyurtma ${o.number} holati`}
                  value={o.status}
                  onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value })}
                  className="h-9 shrink-0 rounded-full border border-input bg-background px-3 text-sm font-medium"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-4 space-y-1.5 text-sm">
                <p className="font-semibold">{o.customer_name}</p>
                <a href={phoneLink(o.phone)} className="flex items-center gap-2 text-primary">
                  <Phone className="size-4 shrink-0" aria-hidden="true" />
                  {o.phone}
                </a>
                {o.telegram_username && (
                  <a
                    href={telegramLink(o.telegram_username)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-primary"
                  >
                    <Send className="size-4 shrink-0" aria-hidden="true" />
                    {o.telegram_username}
                  </a>
                )}
                {o.delivery_address && <p className="text-muted-foreground">Manzil: {o.delivery_address}</p>}
                {o.note && <p className="text-muted-foreground">Izoh: {o.note}</p>}
                {o.received_at && (
                  <p className="font-medium text-primary">
                    Xaridor olganini tasdiqladi:{" "}
                    {new Date(o.received_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}
                  </p>
                )}
                {!o.customer_chat_id && o.status !== "received" && o.status !== "cancelled" && (
                  <p className="text-xs text-muted-foreground">Xaridor botga ulanmagan: holat xabarlari unga bormaydi.</p>
                )}
              </div>
              <ul className="mt-4 space-y-1 border-t border-border pt-3 text-sm">
                {o.order_items.map((i) => (
                  <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <span className="min-w-0 truncate">
                      {i.product_name} × {i.quantity}
                    </span>
                    <span className="shrink-0 text-muted-foreground">{formatPrice(i.unit_price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex justify-between border-t border-border pt-3 font-semibold">
                <span>Jami</span>
                <span className="text-primary">{formatPrice(o.total)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
