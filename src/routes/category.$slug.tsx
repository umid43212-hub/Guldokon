import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { SiteShell } from "@/components/site-shell";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/category/$slug")({
  loader: async ({ context, params }) => {
    const shop = await context.queryClient.ensureQueryData(shopQuery);
    const category = shop.categories.find((c) => c.slug === params.slug);
    if (!category) throw notFound();
    return { name: category.name, description: category.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Guldokon` : "Guldokon";
    const description = loaderData?.description ?? "Guldokon bo'limi";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: CategoryPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(shopQuery);
  const category = data.categories.find((c) => c.slug === slug);
  if (!category) return <PageNotFound />;
  const items = data.products.filter((p) => p.categoryId === category.id);

  return (
    <SiteShell>
      <div className="mx-auto max-w-6xl px-3 py-4 md:px-4 md:py-14">
        <nav className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 md:mx-0 md:px-0" aria-label="Bo'limlar">
          {data.categories.map((c) => (
            <Link
              key={c.id}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="press shrink-0 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground transition-colors"
              activeProps={{ className: "border-primary bg-primary text-primary-foreground" }}
            >
              {c.name}
            </Link>
          ))}
        </nav>
        <h1 className="mt-4 text-3xl font-semibold md:mt-8 md:text-6xl">{category.name}</h1>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground md:mt-3 md:text-base">{category.description}</p>
        <div className="mt-5 md:mt-8">
          <ProductGrid products={items} />
        </div>
      </div>
    </SiteShell>
  );
}
