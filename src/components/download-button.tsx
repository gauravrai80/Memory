import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import type { GalleryItem } from "@/lib/archive-data";
import { downloadOriginal } from "@/lib/downloads";
import { cn } from "@/lib/utils";

const LOOKS = {
  /** A small round mark that sits on a print or a video frame. */
  tile: "flex size-10 items-center justify-center rounded-full bg-ink/85 text-paper shadow-print hover:bg-primary",
  /** The labelled control in the full-screen viewer. */
  viewer:
    "eyebrow inline-flex items-center gap-1.5 border border-paper/40 px-3 py-2 text-paper hover:border-primary hover:bg-primary",
  /** Beside the like button in a memory's details. */
  panel:
    "eyebrow inline-flex items-center gap-1.5 border border-paper/30 px-3 py-2 text-paper hover:border-paper",
};

interface Props {
  item: GalleryItem;
  look: keyof typeof LOOKS;
  className?: string;
}

/** Downloads the original photo or video, exactly as it was uploaded. */
export function DownloadButton({ item, look, className }: Props) {
  const [busy, setBusy] = useState(false);
  const what = item.kind === "video" ? "video" : "photo";
  const Icon = busy ? Loader2 : Download;

  const start = async () => {
    setBusy(true);
    try {
      await downloadOriginal(item);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The download didn't start.", {
        action: { label: "Retry", onClick: () => void start() },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void start()}
      aria-label={`Download original ${what} by ${item.contributorName}`}
      data-cursor
      className={cn(
        "pointer-events-auto cursor-pointer transition-colors duration-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-progress",
        LOOKS[look],
        className,
      )}
    >
      <Icon className={cn(look === "tile" ? "size-4" : "size-3.5", busy && "animate-spin")} aria-hidden="true" />
      {look === "tile" ? null : <span>{look === "panel" ? `Download ${what}` : "Download"}</span>}
    </button>
  );
}
