import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

import { DownloadButton } from "@/components/download-button";
import { useFinePointer, useMotionOk } from "@/hooks/use-motion-ok";
import { ZIP_NAME, formatBytes, plural } from "@/lib/archive";
import type { GalleryItem } from "@/lib/archive-data";
import { buildZip, saveBlob, type ZipProgress } from "@/lib/downloads";
import { cn } from "@/lib/utils";

interface SelectionValue {
  /** True while tiles pick instead of opening. */
  active: boolean;
  isSelected: (mediaId: string) => boolean;
  toggle: (item: GalleryItem) => void;
}

const SelectionContext = createContext<SelectionValue>({
  active: false,
  isSelected: () => false,
  toggle: () => undefined,
});

export const SelectionProvider = SelectionContext.Provider;

export function useSelection(): SelectionValue {
  return useContext(SelectionContext);
}

type ZipState =
  | { step: "idle" }
  | { step: "packing"; progress: ZipProgress | null }
  | { step: "failed"; message: string }
  | { step: "ready"; blob: Blob; included: number; skipped: number };

/** Everything a gallery needs to pick several items and take them home as one ZIP. */
export function useGallerySelection() {
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<Map<string, GalleryItem>>(() => new Map());
  const [zip, setZip] = useState<ZipState>({ step: "idle" });
  const abort = useRef<AbortController | null>(null);
  const autoSave = useFinePointer();

  const toggle = useCallback((item: GalleryItem) => {
    setZip((current) => (current.step === "packing" ? current : { step: "idle" }));
    setSelected((current) => {
      const next = new Map(current);
      if (!next.delete(item.mediaId)) next.set(item.mediaId, item);
      return next;
    });
  }, []);

  const selectAll = useCallback((items: GalleryItem[]) => {
    setZip((current) => (current.step === "packing" ? current : { step: "idle" }));
    setSelected((current) => {
      const next = new Map(current);
      for (const item of items) next.set(item.mediaId, item);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    abort.current?.abort();
    setSelected(new Map());
    setZip({ step: "idle" });
  }, []);

  const finish = useCallback(() => {
    clear();
    setPicking(false);
  }, [clear]);

  const download = useCallback(async () => {
    const ids = [...selected.keys()];
    if (ids.length === 0) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setZip({ step: "packing", progress: null });
    try {
      const result = await buildZip(ids, (progress) => setZip({ step: "packing", progress }), controller.signal);
      if (controller.signal.aborted) return;
      setZip({ step: "ready", ...result });
      if (autoSave) saveBlob(result.blob, ZIP_NAME);
    } catch (error) {
      if (controller.signal.aborted) return;
      setZip({
        step: "failed",
        message: error instanceof Error && error.message !== "" ? error.message : "The ZIP didn't finish.",
      });
    }
  }, [selected, autoSave]);

  const cancel = useCallback(() => {
    abort.current?.abort();
    setZip({ step: "idle" });
  }, []);

  const active = picking || selected.size > 0;
  const value = useMemo<SelectionValue>(
    () => ({ active, isSelected: (id) => selected.has(id), toggle }),
    [active, selected, toggle],
  );

  return { value, active, count: selected.size, zip, autoSave, setPicking, selectAll, clear, finish, download, cancel };
}

type Selection = ReturnType<typeof useGallerySelection>;

const quiet =
  "eyebrow cursor-pointer underline decoration-foreground/30 underline-offset-[6px] transition-colors hover:text-primary hover:decoration-primary focus-visible:outline-hidden focus-visible:text-primary";

/** The quiet line above a gallery that starts and ends picking. */
export function SelectionControls({ selection, items }: { selection: Selection; items: GalleryItem[] }) {
  return (
    <div className="mb-10 flex flex-wrap items-center gap-x-7 gap-y-3 md:mb-14">
      {selection.active ? (
        <>
          <button type="button" className={quiet} onClick={() => selection.selectAll(items)}>
            Select all visible ({items.length})
          </button>
          {selection.count > 0 ? (
            <button type="button" className={quiet} onClick={selection.clear}>
              Deselect all
            </button>
          ) : null}
          <button type="button" className={cn(quiet, "text-primary")} onClick={selection.finish}>
            Done
          </button>
        </>
      ) : (
        <button type="button" className={cn(quiet, "inline-flex items-center gap-2")} onClick={() => selection.setPicking(true)}>
          <Download className="size-3.5" aria-hidden="true" />
          Select to download
        </button>
      )}
    </div>
  );
}

const barButton =
  "eyebrow inline-flex cursor-pointer items-center gap-2 bg-primary px-4 py-3 text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-paper";
const barQuiet =
  "eyebrow cursor-pointer px-2 py-3 text-paper/70 transition-colors hover:text-paper focus-visible:outline-hidden focus-visible:text-paper";

/** The floating strip: how many are picked, and the one thing to do with them. */
export function SelectionBar({ selection }: { selection: Selection }) {
  const { zip, count } = selection;
  const motionOk = useMotionOk();
  const shown = count > 0 || zip.step !== "idle";

  let percent = 0;
  let status = `${plural(count, "item")} selected`;
  if (zip.step === "packing") {
    const p = zip.progress;
    percent = p && p.totalBytes > 0 ? Math.min(100, Math.round((p.bytes / p.totalBytes) * 100)) : 0;
    status = p ? `Packing ${p.file} of ${p.files} · ${percent}%` : "Checking your selection…";
  } else if (zip.step === "failed") {
    status = zip.message;
  } else if (zip.step === "ready") {
    status = `ZIP ready · ${plural(zip.included, "file")} · ${formatBytes(zip.blob.size)}${
      zip.skipped > 0 ? ` · ${zip.skipped} left out (not shared with you)` : ""
    }`;
  }

  return (
    <AnimatePresence>
      {shown ? (
        <motion.div
          className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-3"
          initial={motionOk ? { y: 90, opacity: 0 } : { opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={motionOk ? { y: 90, opacity: 0 } : { opacity: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 24 }}
        >
          <div
            role="region"
            aria-label="Selected items"
            className="pointer-events-auto relative flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 overflow-hidden border border-paper/20 bg-ink py-1.5 pr-1.5 pl-5 text-paper shadow-[0_18px_50px_-18px_rgba(0,0,0,0.7)]"
          >
            <p className="eyebrow min-w-0 py-2" role="status" aria-live="polite">
              {status}
            </p>
            <span className="hidden h-5 w-px bg-paper/25 sm:block" aria-hidden="true" />
            <div className="flex items-center gap-1">
              {zip.step === "idle" ? (
                <button type="button" className={barButton} onClick={() => void selection.download()}>
                  <Download className="size-3.5" aria-hidden="true" />
                  Download selected
                </button>
              ) : null}
              {zip.step === "packing" ? (
                <button type="button" className={barQuiet} onClick={selection.cancel}>
                  Cancel
                </button>
              ) : null}
              {zip.step === "failed" ? (
                <button type="button" className={barButton} onClick={() => void selection.download()}>
                  Retry
                </button>
              ) : null}
              {zip.step === "ready" ? (
                <button type="button" className={barButton} onClick={() => saveBlob(zip.blob, ZIP_NAME)}>
                  <Download className="size-3.5" aria-hidden="true" />
                  {selection.autoSave ? "Save again" : "Save ZIP"}
                </button>
              ) : null}
              {zip.step === "packing" ? null : (
                <button type="button" aria-label="Clear selection" className={cn(barQuiet, "px-3")} onClick={selection.clear}>
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {zip.step === "packing" ? (
              <span
                className="absolute bottom-0 left-0 h-0.5 bg-primary transition-[width] duration-300"
                style={{ width: `${percent}%` }}
                aria-hidden="true"
              />
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * The two marks on every print and frame: download the original, and pick it for a ZIP.
 * They appear on hover, stay put on touch screens, and stay visible while picking.
 */
export function TileTools({ item, className }: { item: GalleryItem; className?: string }) {
  const { active, isSelected, toggle } = useSelection();
  const selected = isSelected(item.mediaId);
  const what = item.kind === "video" ? "video" : "photo";

  return (
    <div
      className={cn(
        "pointer-events-none absolute z-10 flex items-center gap-2 transition-opacity duration-300",
        !active && !selected &&
          "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      {active ? null : <DownloadButton item={item} look="tile" />}
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={`Select ${what} by ${item.contributorName}`}
        onClick={() => toggle(item)}
        data-cursor
        className={cn(
          "pointer-events-auto flex size-10 cursor-pointer items-center justify-center rounded-full border-2 shadow-print transition-all duration-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary",
          selected
            ? "scale-110 border-primary bg-primary text-primary-foreground"
            : "border-paper bg-ink/55 text-transparent hover:bg-ink/85",
        )}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {selected ? (
            <motion.path
              d="M5 12.5l4.6 4.6L19 7.4"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            />
          ) : null}
        </svg>
      </button>
    </div>
  );
}
