import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, type KeyboardEvent, type TouchEvent } from "react";

import { DownloadButton } from "@/components/download-button";
import { MemoryPanel } from "@/components/memory-panel";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatMemoryDate } from "@/lib/archive";
import type { GalleryItem } from "@/lib/archive-data";

interface Props {
  items: GalleryItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const arrowClass =
  "absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-paper/40 bg-ink/60 text-paper transition-colors hover:bg-primary hover:border-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-paper disabled:pointer-events-none disabled:opacity-0";

/** Full-screen viewer with previous/next, download, likes and comments. */
export function Lightbox({ items, index, onIndexChange, onClose }: Props) {
  const touchStart = useRef<number | null>(null);
  const item = items[index];
  if (!item) return null;

  const hasPrev = index > 0;
  const hasNext = index < items.length - 1;
  const go = (delta: number) => {
    const next = index + delta;
    if (next >= 0 && next < items.length) onIndexChange(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  };

  const onTouchStart = (event: TouchEvent) => {
    touchStart.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    const end = event.changedTouches[0]?.clientX;
    touchStart.current = null;
    if (start === null || end === undefined) return;
    if (end - start > 60) go(-1);
    if (start - end > 60) go(1);
  };

  const label = `${item.kind === "video" ? "Video" : "Photo"} by ${item.contributorName}`;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        onKeyDown={onKeyDown}
        data-lenis-prevent
        className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto border-0 bg-ink p-0 text-paper shadow-none sm:rounded-none lg:flex-row lg:overflow-hidden"
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <DialogDescription className="sr-only">
          {label}, {formatMemoryDate(item.memoryDate)}. Item {index + 1} of {items.length}.
        </DialogDescription>

        <div
          className="relative flex h-[62dvh] shrink-0 items-center justify-center px-3 pt-14 pb-4 sm:px-16 lg:h-dvh lg:min-w-0 lg:flex-1 lg:pb-14"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="absolute top-4 left-4 z-10 flex items-center gap-4">
            <span className="eyebrow text-paper/70">
              {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
            </span>
<DownloadButton key={item.mediaId} item={item} look="viewer" />
          </div>

          <button type="button" aria-label="Previous" disabled={!hasPrev} onClick={() => go(-1)} className={`${arrowClass} left-2 sm:left-4`}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next" disabled={!hasNext} onClick={() => go(1)} className={`${arrowClass} right-2 sm:right-4`}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>

          {item.kind === "video" ? (
            <video
              key={item.mediaId}
              src={item.url}
              {...(item.thumbUrl ? { poster: item.thumbUrl } : {})}
              controls
              autoPlay
              playsInline
              className="size-full object-contain"
            />
          ) : (
            <img
              key={item.mediaId}
              src={item.url}
              alt={item.title ?? item.caption ?? label}
              className="size-full min-h-0 min-w-0 animate-in object-contain duration-500 fade-in"
            />
          )}
        </div>

        <MemoryPanel key={item.memoryId} item={item} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
