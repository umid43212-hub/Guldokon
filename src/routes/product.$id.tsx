import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Minus, Plus, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MediaGallery } from "@/components/media-gallery";
import { PageError, PageNotFound } from "@/components/page-states";
import { ProductGrid } from "@/components/product-card";
import { SiteShell } from "@/components/site-shell";
import { useCart } from "@/lib/cart";
import { formatPrice, telegramLink } from "@/lib/format";
import { shopQuery } from "@/lib/shop-query";

export const Route = createFileRoute("/product/$id")({
  loader: async ({ context, params }) => {
    const shop = await context.queryClient.ensureQueryData(shopQuery);
    const product = shop.products.find((p) => p.id === params.id);
    if (!product) throw notFound();
    return { name: product.name, description: product.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Guldokon` : "Guldokon";
    const description = loaderData?.description ?? "Guldokon mahsuloti";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: ProductPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

// A line that opens with an emoji shows it as its own column, so the text lines up.
function descriptionLines(description: string) {
  return description
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^(\p{Extended_Pictographic}\uFE0F?)\s*(.+)$/u.exec(line);
      return match ? { icon: match[1] ?? "", text: match[2] ?? "" } : { icon: "", text: line };
    });
}

function ProductPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(shopQuery);
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const product = data.products.find((p) => p.id === id);
  if (!product) return <PageNotFound />;
  const category = data.categories.find((c) => c.id === product.categoryId);
  const related = data.products.filter((p) => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 4);

  return (
    <SiteShell>
      <div className="mx-auto max-w-6xl px-3 py-4 md:px-4 md:py-14">
        <div className="grid gap-5 md:grid-cols-2 md:gap-12">
          <MediaGallery
            name={product.name}
            media={
              product.media.length > 0
                ? product.media
                : product.imageUrl
                  ? [{ url: product.imageUrl, kind: "image" }]
                  : []
            }
          />
          <div className="animate-rise flex flex-col" style={{ animationDelay: "120ms" }}>
            {category && (
              <Link
                to="/category/$slug"
                params={{ slug: category.slug }}
                className="text-xs font-semibold uppercase tracking-[0.25em] text-gold"
              >
                {category.name}
              </Link>
            )}
            <h1 className="mt-2 text-3xl font-semibold leading-tight md:text-6xl">{product.name}</h1>
            <p className="mt-4 text-2xl font-semibold text-primary">{formatPrice(product.price)}</p>
            <ul className="mt-5 divide-y divide-border/60 rounded-2xl border border-border/60 bg-card/50 px-4 md:mt-7">
              {descriptionLines(product.description).map((line, i) => (
                <li key={i} className="flex items-start gap-3 py-3 text-sm leading-snug text-foreground/85 md:text-base">
                  {line.icon && (
                    <span aria-hidden="true" className="shrink-0 text-base leading-snug">
                      {line.icon}
                    </span>
                  )}
                  <span className="min-w-0">{line.text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-full border border-border bg-card">
                <button
                  type="button"
                  aria-label="Kamaytirish"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="inline-flex size-12 items-center justify-center"
                >
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <span className="w-8 text-center text-sm font-semibold" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Ko'paytirish"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  className="inline-flex size-12 items-center justify-center"
                >
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  add(
                    { productId: product.id, name: product.name, price: product.price, imageUrl: product.imageUrl },
                    quantity,
                  );
                  toast.success("Savatga qo'shildi");
                }}
                className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Savatga qo'shish
              </button>
            </div>
            {data.settings.telegramUsername && (
              <a
                href={telegramLink(data.settings.telegramUsername)}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <Send className="size-4" aria-hidden="true" />
                Telegram orqali savol berish
              </a>
            )}
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-10 md:mt-16">
            <h2 className="mb-4 text-2xl font-semibold md:text-4xl">Shu bo'limdan</h2>
            <ProductGrid products={related} />
          </section>
        )}
      </div>
    </SiteShell>
  );
}
