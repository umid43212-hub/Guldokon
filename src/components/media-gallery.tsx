import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { MediaDTO } from "@/lib/shop.server";

/** Swipeable photos and videos of one product. */
export function MediaGallery({ media, name }: { media: MediaDTO[]; name: string }) {
  const [emblaRef, embla] = useEmblaCarousel({ loop: false });
  const [index, setIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!embla) return;
    const selected = embla.selectedScrollSnap();
    setIndex(selected);
    // A video left behind stops playing.
    embla.slideNodes().forEach((node, i) => {
      if (i !== selected) node.querySelector("video")?.pause();
    });
  }, [embla]);

  useEffect(() => {
    if (!embla) return;
    embla.on("select", onSelect);
    return () => {
      embla.off("select", onSelect);
    };
  }, [embla, onSelect]);

  if (media.length === 0) {
    return <div className="aspect-[4/5] w-full rounded-3xl bg-muted" />;
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl bg-muted shadow-soft">
        <div ref={emblaRef} className="overflow-hidden">
          <div className="flex">
            {media.map((m, i) => (
              <div key={m.url} className="min-w-0 shrink-0 grow-0 basis-full">
                {m.kind === "video" ? (
                  <video
                    src={m.url}
                    controls
                    playsInline
                    preload={i === 0 ? "metadata" : "none"}
                    aria-label={`${name} — video ${i + 1}`}
                    className="aspect-square w-full bg-foreground object-contain md:aspect-[4/5]"
                  />
                ) : (
                  <img
                    src={m.url}
                    alt={`${name} — ${i + 1}-surat`}
                    width={1024}
                    height={1280}
                    {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
                    className="aspect-square w-full object-cover md:aspect-[4/5]"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
        {media.length > 1 && (
          <>
            <span className="absolute right-3 top-3 rounded-full bg-foreground/70 px-3 py-1 text-xs font-semibold text-background">
              {index + 1} / {media.length}
            </span>
            <button
              type="button"
              aria-label="Oldingi"
              onClick={() => embla?.scrollPrev()}
              disabled={index === 0}
              className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow-soft disabled:opacity-40 md:inline-flex"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Keyingi"
              onClick={() => embla?.scrollNext()}
              disabled={index === media.length - 1}
              className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow-soft disabled:opacity-40 md:inline-flex"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {media.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {media.map((m, i) => (
            <button
              key={m.url}
              type="button"
              aria-label={`${i + 1}-${m.kind === "video" ? "video" : "surat"}`}
              aria-current={i === index}
              onClick={() => embla?.scrollTo(i)}
              className={`relative size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-muted ${
                i === index ? "border-primary" : "border-transparent opacity-70"
              }`}
            >
              {m.kind === "video" ? (
                <span className="flex size-full items-center justify-center bg-foreground text-[10px] font-semibold uppercase tracking-wider text-background">
                  Video
                </span>
              ) : (
                <img src={m.url} alt="" loading="lazy" width={64} height={64} className="size-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
