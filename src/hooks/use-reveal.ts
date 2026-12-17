import { useEffect, useRef } from "react";

/**
 * Slides an element in the first time it scrolls into view. Elements already on screen when the
 * page opens are left alone, so nothing is ever hidden without a script to show it again.
 * Pair with the `reveal` class.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add("reveal-wait");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.remove("reveal-wait");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.classList.remove("reveal-wait");
    };
  }, []);
  return ref;
}
