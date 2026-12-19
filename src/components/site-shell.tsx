import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Home, LayoutGrid, MapPin, Phone, Send, ShoppingBag, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { Backdrop } from "@/components/backdrop";
import { useCart } from "@/lib/cart";
import { phoneLink, telegramLink } from "@/lib/format";
import { mapLink } from "@/lib/location";
import { shopQuery } from "@/lib/shop-query";

export function SiteShell({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(shopQuery);
  const { count } = useCart();
  const { settings, categories } = data;

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background">
      <Backdrop />
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-center gap-4 px-4 md:h-16 md:justify-between">
          <Link to="/" className="min-w-0 truncate font-display text-xl font-semibold tracking-tight text-primary md:text-2xl">
            {settings.shopName}
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex" aria-label="Bo'limlar">
            {categories.map((c) => (
              <Link
                key={c.id}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className="text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                {c.name}
              </Link>
            ))}
            <Link to="/contact" className="text-muted-foreground transition-colors hover:text-foreground">
              Aloqa
            </Link>
          </nav>
          <Link
            to="/cart"
            className="relative hidden h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium md:inline-flex"
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            <span>Savat</span>
            {count > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                {count}
              </span>
            )}
          </Link>
        </div>
      </header>

      <main className="animate-page flex-1 pb-4 md:pb-0">{children}</main>

      <footer className="border-t border-border bg-secondary/70 pb-24 md:pb-0">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <p className="font-display text-2xl font-semibold text-primary">{settings.shopName}</p>
            {settings.tagline && <p className="mt-2 text-sm text-muted-foreground">{settings.tagline}</p>}
          </div>
          <ul className="space-y-3 text-sm">
            {settings.phone && (
              <li>
                <a href={phoneLink(settings.phone)} className="inline-flex items-center gap-2 hover:text-primary">
                  <Phone className="size-4 shrink-0" aria-hidden="true" />
                  {settings.phone}
                </a>
              </li>
            )}
            {settings.telegramUsername && (
              <li>
                <a
                  href={telegramLink(settings.telegramUsername)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 hover:text-primary"
                >
                  <Send className="size-4 shrink-0" aria-hidden="true" />@{settings.telegramUsername.replace(/^@/, "")}
                </a>
              </li>
            )}
          </ul>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {settings.address && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {settings.location ? (
                  <a href={mapLink(settings.location)} target="_blank" rel="noreferrer" className="hover:text-primary">
                    {settings.address}
                  </a>
                ) : (
                  settings.address
                )}
              </li>
            )}
            {settings.workingHours && (
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {settings.workingHours}
              </li>
            )}
          </ul>
        </div>
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border/60 bg-background/75 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        aria-label="Asosiy menyu"
      >
        <BottomLink to="/" label="Bosh sahifa" icon={<Home className="size-5" aria-hidden="true" />} exact />
        <BottomLink to="/catalog" label="Katalog" icon={<LayoutGrid className="size-5" aria-hidden="true" />} />
        <BottomLink
          to="/cart"
          label="Savat"
          badge={count}
          icon={<ShoppingBag className="size-5" aria-hidden="true" />}
        />
        <BottomLink to="/contact" label="Aloqa" icon={<Phone className="size-5" aria-hidden="true" />} />
      </nav>
    </div>
  );
}

function BottomLink({
  to,
  label,
  icon,
  badge = 0,
  exact = false,
}: {
  to: "/" | "/catalog" | "/cart" | "/contact";
  label: string;
  icon: ReactNode;
  badge?: number;
  exact?: boolean;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact }}
      className="press group relative flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors"
      activeProps={{ className: "text-primary" }}
    >
      <span className="relative rounded-full px-4 py-1 transition-colors duration-300 group-data-[status=active]:bg-primary/10">
        {icon}
        {badge > 0 && (
          <span key={badge} className="animate-pop absolute right-1 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
            {badge}
          </span>
        )}
      </span>
      {label}
    </Link>
  );
}
