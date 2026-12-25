import { motion } from "framer-motion";
import { Film, Play } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

import { TileTools } from "@/components/gallery-selection";
import { aspectOf, describe, thumbOf, type LayoutProps } from "@/components/galleries/shared";
import { useMotionOk } from "@/hooks/use-motion-ok";
import { formatMemoryDate } from "@/lib/archive";
import type { GalleryItem } from "@/lib/archive-data";
import { stable } from "@/lib/seed";

/** Where each print hangs: columns on a 12-track wall (6 on phones), how far it drops, how deep it floats. */
const PLACES = [
  { wide: "1 / span 5", narrow: "1 / span 4", drop: 0, depth: 60 },
  { wide: "7 / span 3", narrow: "5 / span 2", drop: 7, depth: -140 },
  { wide: "10 / span 3", narrow: "2 / span 3", drop: -2, depth: 130 },
  { wide: "2 / span 3", narrow: "5 / span 2", drop: -5, depth: -60 },
  { wide: "5 / span 4", narrow: "1 / span 3", drop: 3, depth: 170 },
  { wide: "10 / span 2", narrow: "4 / span 3", drop: 10, depth: -200 },
  { wide: "1 / span 3", narrow: "2 / span 4", drop: -3, depth: 20 },
  { wide: "4 / span 5", narrow: "1 / span 2", drop: 5, depth: 100 },
  { wide: "9 / span 4", narrow: "3 / span 4", drop: -6, depth: -100 },
];

function Tile({ item, index, onOpen, motionOk }: { item: GalleryItem; index: number; onOpen: () => void; motionOk: boolean }) {
  const place = PLACES[index % PLACES.length] ?? PLACES[0];
  const tilt = stable(item.mediaId, 1, -5, 5);
  const depth = (place?.depth ?? 0) + stable(item.mediaId, 2, -30, 30);
  const src = thumbOf(item);
  const columns: Record<string, string | undefined> = { "--wide": place?.wide, "--narrow": place?.narrow };
  const style: CSSProperties = {
    marginTop: `${place?.drop ?? 0}vw`,
    zIndex: Math.round(depth) + 300,
    ...columns,
  };

  return (
    <div
      className="pointer-events-none relative [grid-column:var(--narrow)] [transform-style:preserve-3d] focus-within:z-[900]! has-[button:hover]:z-[900]! md:[grid-column:var(--wide)]"
      style={style}
    >
    <motion.div
      className="group pointer-events-auto relative"
      initial={motionOk ? { opacity: 0, z: depth - 420, rotate: tilt * 2.5, y: 80 } : false}
      whileInView={{ opacity: 1, z: depth, rotate: tilt, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      whileHover={motionOk ? { z: depth + 150, rotate: tilt * 0.15, scale: 1.04 } : {}}
      transition={{ type: "spring", stiffness: 70, damping: 16, mass: 0.9 }}
    >
    <button
      type="button"
      onClick={onOpen}
      aria-label={describe(item)}
      data-cursor
      className="relative block w-full cursor-pointer text-left outline-hidden"
    >
      <figure className="bg-paper p-1.5 shadow-print group-has-[button:focus-visible]:ring-2 group-has-[button:focus-visible]:ring-primary sm:p-2">
        <div className="relative overflow-hidden bg-secondary" style={{ aspectRatio: aspectOf(item) }}>
          {src ? (
            <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center bg-ink text-paper/70">
              <Film className="size-8" aria-hidden="true" />
            </div>
          )}
          {item.kind === "video" ? (
            <span className="absolute top-2 left-2 flex size-9 items-center justify-center rounded-full bg-ink/80 text-paper">
              <Play className="ml-0.5 size-3.5 fill-current" aria-hidden="true" />
              <span className="sr-only">Video</span>
            </span>
          ) : null}
        </div>
      </figure>
      <figcaption className="pointer-events-none absolute inset-x-0 top-full pt-3 opacity-0 transition-all duration-500 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:static [@media(hover:none)]:opacity-100">
        <span className="eyebrow block text-primary">
          {formatMemoryDate(item.memoryDate, "short")} · {item.contributorName}
        </span>
        {item.title ?? item.caption ? (
          <span className="mt-1.5 line-clamp-2 block font-display text-lg leading-tight italic sm:text-2xl">
            {item.title ?? item.caption}
          </span>
        ) : null}
      </figcaption>
    </button>
    <TileTools item={item} className="top-3 right-3 sm:top-4 sm:right-4" />
    </motion.div>
    </div>
  );
}

/**
 * An irregular collage hung in a deep room. The vanishing point follows the middle of the screen
 * and leans toward the pointer, so prints at different depths slide past each other.
 */
export function CollageWall({ items, onOpen }: LayoutProps) {
  const room = useRef<HTMLDivElement>(null);
  const motionOk = useMotionOk();

  useEffect(() => {
    const node = room.current;
    if (!node || !motionOk) return;
    let frame = 0;
    let pointerX = 0.5;
    let pointerY = 0;
    let x = 0.5;
    let y = 0;
    const onMove = (event: PointerEvent) => {
      pointerX = event.clientX / window.innerWidth;
      pointerY = event.clientY / window.innerHeight - 0.5;
    };
    const tick = () => {
      x += (pointerX - x) * 0.06;
      y += (pointerY - y) * 0.06;
      const box = node.getBoundingClientRect();
      const centre = window.innerHeight / 2 - box.top + y * 260;
      node.style.perspectiveOrigin = `${(30 + x * 40).toFixed(2)}% ${centre.toFixed(1)}px`;
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [motionOk]);

  return (
    <div ref={room} className="pb-24" style={{ perspective: "1500px" }}>
      <div className="pointer-events-none grid grid-cols-6 items-start gap-x-4 gap-y-14 [transform-style:preserve-3d] md:grid-cols-12 md:gap-x-8 md:gap-y-[7vw]">
        {items.map((item, index) => (
          <Tile key={item.mediaId} item={item} index={index} motionOk={motionOk} onOpen={() => onOpen(item.mediaId)} />
        ))}
      </div>
    </div>
  );
}
