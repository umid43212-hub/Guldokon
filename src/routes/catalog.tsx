import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { SiteShell } from "@/components/site-shell";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/catalog")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQuery),
  head: () => ({
    meta: [
      { title: "Katalog — Guldokon" },
      { name: "description", content: "Guldokon katalogi: gullar, shokolad va ayiq kostyumlari." },
      { property: "og:title", content: "Katalog — Guldokon" },
      { property: "og:description", content: "Gullar, shokolad va ayiq kostyumlari." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CatalogPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function CatalogPage() {
  const { data } = useSuspenseQuery(shopQuery);
  return (
    <SiteShell>
      <div className="mx-auto max-w-6xl px-3 py-4 md:px-4 md:py-14">
        <h1 className="text-3xl font-semibold md:text-6xl">Katalog</h1>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground md:mt-3 md:text-base">Barcha bo'limlar va mahsulotlar bir sahifada.</p>
        <div className="mt-6 space-y-9 md:mt-10 md:space-y-14">
          {data.categories.map((c) => {
            const items = data.products.filter((p) => p.categoryId === c.id);
            return (
              <section key={c.id}>
                <Reveal className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 md:mb-5">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-semibold md:text-4xl">{c.name}</h2>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground md:mt-1 md:line-clamp-none md:text-sm">{c.description}</p>
                  </div>
                  <Link
                    to="/category/$slug"
                    params={{ slug: c.slug }}
                    className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Ochish
                  </Link>
                </Reveal>
                <ProductGrid products={items} />
              </section>
            );
          })}
        </div>
      </div>
    </SiteShell>
  );
}
