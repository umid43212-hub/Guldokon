/** Soft colour clouds drifting slowly behind every storefront page. Decoration only. */
export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-b from-background via-background to-secondary" />
      <div className="backdrop-cloud animate-drift-a -left-[30%] -top-[12%] size-[110vw] max-w-[900px] max-h-[900px] bg-[radial-gradient(closest-side,var(--cloud-rose),transparent)]" />
      <div className="backdrop-cloud animate-drift-b -right-[35%] top-[28%] size-[120vw] max-w-[1000px] max-h-[1000px] bg-[radial-gradient(closest-side,var(--cloud-sage),transparent)]" />
      <div className="backdrop-cloud animate-drift-c -bottom-[18%] -left-[20%] size-[100vw] max-w-[820px] max-h-[820px] bg-[radial-gradient(closest-side,var(--cloud-gold),transparent)]" />
    </div>
  );
}
