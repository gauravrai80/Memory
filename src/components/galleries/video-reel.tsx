import { motion } from "framer-motion";
import { Film } from "lucide-react";
import { useState } from "react";

import { TileTools } from "@/components/gallery-selection";
import { describe, thumbOf, type LayoutProps } from "@/components/galleries/shared";
import { useFinePointer, useMotionOk } from "@/hooks/use-motion-ok";
import { formatMemoryDate } from "@/lib/archive";
import type { GalleryItem } from "@/lib/archive-data";
import { cn } from "@/lib/utils";

function PlayMark() {
  return (
    <span className="relative flex size-24 items-center justify-center text-paper sm:size-32">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full animate-spin-slow" aria-hidden="true">
        <defs>
          <path id="play-ring" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
        </defs>
        <text className="fill-current font-mono text-[8px] tracking-[0.3em] uppercase">
          <textPath href="#play-ring">Press play · sound on · press play · sound on ·</textPath>
        </text>
      </svg>
      <span className="flex size-12 items-center justify-center rounded-full bg-primary transition-transform duration-500 group-hover:scale-125 sm:size-14">
        <svg viewBox="0 0 12 14" className="ml-1 w-3.5 fill-current" aria-hidden="true">
          <path d="M0 0l12 7-12 7z" />
        </svg>
      </span>
    </span>
  );
}

function Screening({ item, index, onOpen }: { item: GalleryItem; index: number; onOpen: () => void }) {
  const [preview, setPreview] = useState(false);
  const canPreview = useFinePointer();
  const motionOk = useMotionOk();
  const src = thumbOf(item);
  const flipped = index % 2 === 1;
  const text = item.title ?? item.caption;

  return (
    <motion.li
      className={cn("grid items-end gap-6 md:grid-cols-12 md:gap-10", index > 0 && "mt-24 md:mt-[11vw]")}
      initial={motionOk ? { opacity: 0, y: 90 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        className={cn(
          "group relative md:col-span-8",
          flipped ? "md:order-2 md:col-start-5" : "md:col-start-1",
        )}
      >
      <button
        type="button"
        onClick={onOpen}
        onPointerEnter={() => setPreview(canPreview && motionOk)}
        onPointerLeave={() => setPreview(false)}
        aria-label={`Play ${describe(item)}`}
        data-cursor
        className="relative block w-full cursor-pointer outline-hidden"
      >
        <span className="relative block aspect-[2.2/1] overflow-hidden bg-black group-has-[button:focus-visible]:ring-2 group-has-[button:focus-visible]:ring-primary">
          {src ? (
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover opacity-80 transition-all duration-[1200ms] ease-out group-hover:scale-105 group-hover:opacity-100"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-paper/50">
              <Film className="size-10" aria-hidden="true" />
            </span>
          )}
          {preview ? (
            <video
              src={item.url}
              muted
              loop
              autoPlay
              playsInline
              className="absolute inset-0 size-full animate-in object-cover duration-700 fade-in"
            />
          ) : null}
          <span className="absolute inset-0 flex items-center justify-center">
            <PlayMark />
          </span>
          <span className="eyebrow absolute bottom-3 left-4 text-paper/80">
            REC ● {formatMemoryDate(item.memoryDate, "short")}
          </span>
        </span>
      </button>
      <TileTools item={item} className="top-3 right-3 sm:top-4 sm:right-4" />
      </div>

      <div className={cn("min-w-0 md:col-span-4", flipped ? "md:order-1 md:col-start-1 md:text-right" : "")}>
        <p className="outlined font-display text-8xl leading-none italic md:text-[10vw]" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </p>
        <h2 className="mt-4 line-clamp-3 font-display text-3xl leading-[1.05] tracking-tight md:text-4xl">
          {text ?? "Untitled reel"}
        </h2>
        <p className="eyebrow mt-4 text-muted-foreground">
          {item.contributorName} · {formatMemoryDate(item.memoryDate)}
        </p>
      </div>
    </motion.li>
  );
}

/** Videos as a programme of screenings: wide letterboxed frames, alternating sides, numbered like reels. */
export function VideoReel({ items, onOpen }: LayoutProps) {
  return (
    <ol>
      {items.map((item, index) => (
        <Screening key={item.mediaId} item={item} index={index} onOpen={() => onOpen(item.mediaId)} />
      ))}
    </ol>
  );
}
