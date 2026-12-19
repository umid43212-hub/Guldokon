import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Clock, MapPin, Phone, Send, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { PageError, PageNotFound } from "@/components/page-states";
import { SiteShell } from "@/components/site-shell";
import { phoneLink, telegramLink } from "@/lib/format";
import { mapEmbed, mapLink } from "@/lib/location";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/contact")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Aloqa — Guldokon" },
      { name: "description", content: "Guldokon telefon raqami, Telegram manzili, do'kon manzili va ish vaqti." },
      { property: "og:title", content: "Aloqa — Guldokon" },
      { property: "og:description", content: "Telefon, Telegram, do'kon manzili va ish vaqti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function ContactPage() {
  const { data } = useSuspenseQuery(shopQuery);
  const s = data.settings;
  const mapsUrl = s.location ? mapLink(s.location) : "";
  return (
    <SiteShell>
      <div className="mx-auto max-w-3xl px-3 py-6 md:px-4 md:py-16">
        <p className="animate-rise text-[10px] font-semibold uppercase tracking-[0.3em] text-gold md:text-xs">{s.shopName}</p>
        <h1 className="animate-rise mt-1 text-3xl font-semibold md:text-6xl">Aloqa</h1>
        <p className="animate-rise mt-2 text-sm text-muted-foreground md:text-base">Savolingiz bo'lsa yozing yoki qo'ng'iroq qiling.</p>

        <div className="animate-rise mt-5 grid grid-cols-2 gap-2.5 md:mt-8 md:gap-3" style={{ animationDelay: "80ms" }}>
          {s.phone && (
            <a href={phoneLink(s.phone)} className="press inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
              <Phone className="size-4 shrink-0" aria-hidden="true" />
              Qo'ng'iroq qilish
            </a>
          )}
          {s.telegramUsername && (
            <a
              href={telegramLink(s.telegramUsername)}
              target="_blank"
              rel="noreferrer"
              className="press inline-flex h-12 items-center justify-center gap-2 rounded-full border border-primary/50 px-4 text-sm font-semibold text-primary"
            >
              <Send className="size-4 shrink-0" aria-hidden="true" />
              Telegram
            </a>
          )}
        </div>

        {(s.address || s.location) && (
          <section className="animate-rise mt-5 overflow-hidden rounded-3xl border border-border bg-card md:mt-8" style={{ animationDelay: "160ms" }}>
            {s.location && (
              <iframe
                title="Do'kon xaritada"
                src={mapEmbed(s.location)}
                loading="lazy"
                className="block h-56 w-full border-0 md:h-80"
              />
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 md:p-5">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Do'kon manzili</p>
                <p className="mt-1 break-words font-semibold">{s.address || "Xaritada belgilangan"}</p>
              </div>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="press inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  <MapPin className="size-4" aria-hidden="true" />
                  Yo'l olish
                </a>
              )}
            </div>
          </section>
        )}

        <div className="animate-rise mt-2.5 grid gap-2.5 sm:grid-cols-2 md:mt-4 md:gap-4" style={{ animationDelay: "240ms" }}>
          {s.phone && (
            <Row icon={<Phone className="size-5" aria-hidden="true" />} label="Telefon">
              <a href={phoneLink(s.phone)} className="font-semibold hover:text-primary">
                {s.phone}
              </a>
            </Row>
          )}
          {s.telegramUsername && (
            <Row icon={<Send className="size-5" aria-hidden="true" />} label="Telegram">
              <a href={telegramLink(s.telegramUsername)} target="_blank" rel="noreferrer" className="font-semibold hover:text-primary">
                @{s.telegramUsername.replace(/^@/, "")}
              </a>
            </Row>
          )}
          {s.workingHours && (
            <Row icon={<Clock className="size-5" aria-hidden="true" />} label="Ish vaqti">
              <span className="font-semibold">{s.workingHours}</span>
            </Row>
          )}
          {s.deliveryNote && (
            <Row icon={<Truck className="size-5" aria-hidden="true" />} label="Yetkazib berish">
              <span className="font-semibold">{s.deliveryNote}</span>
            </Row>
          )}
        </div>
      </div>
    </SiteShell>
  );
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 rounded-2xl border border-border bg-card p-4 md:p-5">
      <span className="inline-flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground md:size-11">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</p>
        <p className="mt-0.5 break-words">{children}</p>
      </div>
    </div>
  );
}
