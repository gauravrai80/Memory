import { motion } from "framer-motion";
import { Fragment } from "react";

import { TileTools } from "@/components/gallery-selection";
import { aspectOf, describe, thumbOf, type LayoutProps } from "@/components/galleries/shared";
import { useMotionOk } from "@/hooks/use-motion-ok";
import { formatMemoryDate } from "@/lib/archive";
import type { GalleryItem } from "@/lib/archive-data";

/** A magazine spread repeated with variation: one oversized plate, then smaller ones set off-grid. */
const PLATES = [
  { wide: "1 / span 8", narrow: "1 / span 6", drop: 0, big: true },
  { wide: "10 / span 3", narrow: "3 / span 4", drop: 16, big: false },
  { wide: "2 / span 4", narrow: "1 / span 4", drop: 0, big: false },
  { wide: "7 / span 6", narrow: "2 / span 5", drop: -8, big: true },
  { wide: "1 / span 3", narrow: "1 / span 3", drop: 4, big: false },
  { wide: "5 / span 4", narrow: "4 / span 3", drop: 12, big: false },
  { wide: "10 / span 3", narrow: "1 / span 5", drop: -4, big: false },
];

const INTERLUDES = ["unposed.", "kept.", "in between.", "again, again."];

function Plate({ item, index, onOpen, motionOk }: { item: GalleryItem; index: number; onOpen: () => void; motionOk: boolean }) {
  const plate = PLATES[index % PLATES.length] ?? PLATES[0];
  const src = thumbOf(item);
  const text = item.title ?? item.caption;
  const columns: Record<string, string | undefined> = { "--wide": plate?.wide, "--narrow": plate?.narrow };

  return (
    <div
      className="group relative [grid-column:var(--narrow)] md:[grid-column:var(--wide)]"
      style={{ marginTop: `${plate?.drop ?? 0}vw`, ...columns }}
    >
    <button
      type="button"
      onClick={onOpen}
      aria-label={describe(item)}
      data-cursor
      className="block w-full cursor-pointer text-left outline-hidden"
    >
      <figure>
        <motion.div
          className="relative overflow-hidden bg-secondary group-has-[button:focus-visible]:ring-2 group-has-[button:focus-visible]:ring-primary"
          style={{ aspectRatio: aspectOf(item) }}
          initial={motionOk ? { clipPath: "inset(100% 0% 0% 0%)" } : false}
          whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
          viewport={{ once: true, margin: "0px 0px -10% 0px" }}
          transition={{ duration: 1.2, ease: [0.76, 0, 0.24, 1] }}
        >
          {src ? (
            <motion.img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-[filter] duration-700 group-hover:saturate-125"
              initial={motionOk ? { scale: 1.3 } : false}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              whileHover={motionOk ? { scale: 1.06 } : {}}
              transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : null}
        </motion.div>
        <figcaption className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-4">
          <span className="eyebrow pt-1 text-primary">N° {String(index + 1).padStart(3, "0")}</span>
          <span className="min-w-0">
            {text ? (
              <span
                className={
                  plate?.big
                    ? "line-clamp-2 block font-display text-3xl leading-[1.05] tracking-tight md:text-5xl"
                    : "line-clamp-2 block font-display text-xl leading-tight italic md:text-2xl"
                }
              >
                {text}
              </span>
            ) : null}
            <span className="eyebrow mt-2 block truncate text-muted-foreground">
              {item.contributorName} · {formatMemoryDate(item.memoryDate)}
            </span>
          </span>
        </figcaption>
      </figure>
    </button>
    <TileTools item={item} className="top-3 right-3" />
    </div>
  );
}

/** Photographs as editorial spreads: flat, sharp and oversized, with a loud word between sets. */
export function PhotoSpreads({ items, onOpen }: LayoutProps) {
  const motionOk = useMotionOk();
  return (
    <div className="grid grid-cols-6 items-start gap-x-4 gap-y-16 md:grid-cols-12 md:gap-x-10 md:gap-y-[9vw]">
      {items.map((item, index) => (
        <Fragment key={item.mediaId}>
          {index > 0 && index % PLATES.length === 0 ? (
            <p
              aria-hidden="true"
              className="outlined col-span-full py-4 font-display text-[19vw] leading-none tracking-tighter whitespace-nowrap italic md:text-[15vw]"
              style={{ paddingLeft: `${((index / PLATES.length) % 3) * 12}%` }}
            >
              {INTERLUDES[(index / PLATES.length - 1) % INTERLUDES.length]}
            </p>
          ) : null}
          <Plate item={item} index={index} motionOk={motionOk} onOpen={() => onOpen(item.mediaId)} />
        </Fragment>
      ))}
    </div>
  );
}
