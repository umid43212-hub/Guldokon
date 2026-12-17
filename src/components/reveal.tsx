import type { ReactNode } from "react";
import { useReveal } from "@/hooks/use-reveal";

/** Wraps a block so it slides in the first time it is scrolled to. */
export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={`reveal ${className}`}>
      {children}
    </div>
  );
}
