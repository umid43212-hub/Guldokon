import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, Sparkles, Truck } from "lucide-react";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { SiteShell } from "@/components/site-shell";
import { useReveal } from "@/hooks/use-reveal";
import { shopQuery } from "@/lib/shop-query";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Guldokon — gullar, shokolad va bayram kostyumlari" },
      {
        name: "description",
        content:
          "Mualliflik guldastalari, qo'lda tayyorlangan shokolad, kiyiladigan ayiq kostyumlari. Onlayn buyurtma bering.",
      },
      { property: "og:title", content: "Guldokon — gullar, shokolad va bayram kostyumlari" },
      {
        property: "og:description",
        content: "Mualliflik guldastalari, shokolad to'plamlari va bayram kostyumlari bir joyda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function Index() {
  const { data } = useSuspenseQuery(shopQuery);
  const { settings, categories, products } = data;
  // Products of a hidden section stay off the home page.
  const visible = products.filter((p) => categories.some((c) => c.id === p.categoryId));
  const featured = visible.filter((p) => p.isFeatured).slice(0, 8);
  const shown = featured.length > 0 ? featured : visible.slice(0, 8);
  const first = categories[0];

  return (
    <SiteShell>
      <section className="px-3 pt-3 md:px-0 md:pt-0">
        <div className="relative isolate overflow-hidden rounded-3xl md:rounded-none">
          <img
            src="/hero.jpg"
            alt=""
            fetchPriority="high"
            width={1536}
            height={1024}
            className="animate-ken-burns absolute inset-0 -z-20 size-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-primary via-primary/55 to-primary/5 md:bg-linear-to-r md:from-primary/95 md:via-primary/60 md:to-transparent" />
          <div className="mx-auto flex min-h-60 max-w-6xl flex-col justify-end p-5 md:min-h-[640px] md:justify-center md:px-4 md:pb-16">
            <p className="animate-rise text-[10px] font-semibold uppercase tracking-[0.3em] text-gold md:text-xs">{settings.shopName}</p>
            <h1
              className="animate-rise mt-2 max-w-xl text-3xl font-semibold leading-[1.05] text-primary-foreground md:mt-4 md:text-7xl"
              style={{ animationDelay: "80ms" }}
            >
              Har bir sovg'a — alohida hikoya
            </h1>
            <p
              className="animate-rise mt-2 max-w-md text-[13px] leading-snug text-primary-foreground/85 md:mt-5 md:text-lg"
              style={{ animationDelay: "160ms" }}
            >
              Yangi gullar, qo'lda tayyorlangan shokolad va bayramingizni unutilmas qiladigan kostyumlar.
            </p>
            <div className="animate-rise mt-4 flex flex-wrap gap-2 md:mt-8 md:gap-3" style={{ animationDelay: "240ms" }}>
              <Link
                to="/catalog"
                className="press shine inline-flex h-10 items-center gap-2 rounded-full bg-background px-5 text-sm font-semibold text-foreground hover:bg-background/90 md:h-12 md:px-7"
              >
                Katalogni ko'rish
                <ArrowRight className="animate-float size-4 rotate-0" aria-hidden="true" />
              </Link>
              {first && (
                <Link
                  to="/category/$slug"
                  params={{ slug: first.slug }}
                  className="press hidden h-12 items-center rounded-full border border-primary-foreground/50 px-7 text-sm font-semibold text-primary-foreground hover:bg-primary-foreground/10 md:inline-flex"
                >
                  {first.name}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-3 pt-6 md:px-4 md:py-20">
        <div className="mb-3 md:mb-8">
          <p className="hidden text-xs font-semibold uppercase tracking-[0.25em] text-gold md:block">Bo'limlar</p>
          <h2 className="text-2xl font-semibold md:mt-2 md:text-5xl">Nimani qidiryapsiz</h2>
        </div>
        <div className="no-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0">
          {categories.map((c, i) => (
            <Link
              key={c.id}
              to="/category/$slug"
              params={{ slug: c.slug }}
              style={{ animationDelay: `${200 + i * 70}ms` }}
              className="animate-rise press group relative isolate w-[31%] min-w-28 shrink-0 snap-start overflow-hidden rounded-2xl bg-muted shadow-soft md:w-auto"
            >
              {c.imageUrl && (
                <img
                  src={c.imageUrl}
                  alt=""
                  loading="lazy"
                  width={800}
                  height={1100}
                  className="animate-breathe aspect-[4/5] w-full object-cover md:aspect-[3/4]"
                  style={{ animationDelay: `${i * -2300}ms` }}
                />
              )}
              {!c.imageUrl && <div className="aspect-[4/5] w-full md:aspect-[3/4]" />}
              <div className="absolute inset-0 bg-linear-to-t from-primary/85 via-primary/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-2.5 md:p-4">
                <h3 className="text-base font-semibold leading-tight text-primary-foreground md:text-2xl">{c.name}</h3>
                <p className="mt-1 hidden text-xs text-primary-foreground/80 md:line-clamp-2 md:block">{c.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-6xl px-3 pt-7 md:px-4 md:py-20">
          <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 md:mb-8">
            <div className="min-w-0">
              <p className="hidden text-xs font-semibold uppercase tracking-[0.25em] text-gold md:block">Tanlov</p>
              <h2 className="truncate text-2xl font-semibold md:mt-2 md:text-5xl">Eng ko'p tanlanganlar</h2>
            </div>
            <Link to="/catalog" className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline">
              Hammasi
            </Link>
          </div>
          <ProductGrid products={shown} />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-2.5 px-3 py-7 md:grid-cols-3 md:gap-4 md:px-4 md:py-20">
        <Feature
          icon={<Sparkles className="size-5" aria-hidden="true" />}
          title="Qo'lda tayyorlanadi"
          text="Har bir guldasta va to'plam buyurtmangizdan keyin yig'iladi."
        />
        <Feature
          icon={<Truck className="size-5" aria-hidden="true" />}
          title="Yetkazib berish"
          text={settings.deliveryNote || "Buyurtmangizni manzilingizga yetkazamiz."}
        />
        <Feature
          icon={<Clock className="size-5" aria-hidden="true" />}
          title="Ish vaqti"
          text={settings.workingHours || "Biz bilan bog'laning."}
        />
      </section>
    </SiteShell>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className="reveal grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-card p-3.5 md:block md:p-6">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground md:size-11">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold leading-tight md:mt-4 md:text-2xl">{title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground md:mt-2 md:text-sm">{text}</p>
      </div>
    </div>
  );
}
