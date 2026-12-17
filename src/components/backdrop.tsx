/** A faint golden glow at the top of every storefront page; the rest of the page stays plain. Decoration only. */
export function Backdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(120%_100%_at_50%_0%,color-mix(in_oklab,var(--gold)_16%,transparent),transparent_70%)]"
    />
  );
}
