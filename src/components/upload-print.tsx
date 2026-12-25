import { motion } from "framer-motion";
import { Film, Play, RotateCw, X } from "lucide-react";
import { memo } from "react";

import { extensionOf, formatBytes } from "@/lib/archive";
import { stable } from "@/lib/seed";
import type { PreparedFile } from "@/lib/upload";
import { cn } from "@/lib/utils";

export type FileStatus = "ready" | "uploading" | "done" | "failed";

export interface FileProgress {
  status: FileStatus;
  /** 0-100 for this file and its small preview together. */
  percent: number;
  error: string | null;
}

export const READY: FileProgress = { status: "ready", percent: 0, error: null };

interface Props {
  file: PreparedFile;
  progress: FileProgress;
  note: string;
  locked: boolean;
  motionOk: boolean;
  onNote: (key: string, note: string) => void;
  onRemove: (key: string) => void;
  onRetry: (key: string) => void;
}

/** One chosen file, as a print on the table: preview, name, type, size, its own note and its progress. */
export const UploadPrint = memo(function UploadPrint({ file, progress, note, locked, motionOk, onNote, onRemove, onRetry }: Props) {
  const preview = file.thumbUrl ?? (file.kind === "photo" ? file.previewUrl : null);
  const type = (extensionOf(file.file.name) || file.contentType.split("/")[1] || "file").toUpperCase();
  const { status, percent } = progress;

  return (
    <motion.li
      layout={motionOk}
      initial={motionOk ? { opacity: 0, y: -120, rotate: stable(file.key, 3, -30, 30), scale: 1.3 } : false}
      animate={{ opacity: 1, y: 0, rotate: stable(file.key, 1, -6, 6), scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, rotate: 20 }}
      whileHover={motionOk ? { rotate: 0, scale: 1.05 } : {}}
      transition={{ type: "spring", stiffness: 120, damping: 14 }}
      className="relative w-[44%] bg-paper p-1.5 pb-2 shadow-print sm:w-48"
      data-status={status}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-ink">
        {preview ? (
          <img src={preview} alt={file.file.name} decoding="async" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-paper/60">
            <Film className="size-8" aria-hidden="true" />
          </div>
        )}
        {file.kind === "video" ? (
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span className="flex size-11 items-center justify-center rounded-full bg-ink/75 text-paper">
              <Play className="ml-0.5 size-4 fill-current" />
            </span>
          </span>
        ) : null}

        {status === "uploading" ? (
          <div className="absolute inset-0 flex items-end bg-ink/45">
            <p className="w-full px-2 pb-2.5 font-display text-3xl leading-none text-paper tabular-nums">
              {percent}
              <span className="text-base text-primary">%</span>
            </p>
          </div>
        ) : null}
        {status === "done" ? (
          <motion.span
            className="absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground"
            initial={motionOk ? { scale: 0 } : false}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 16 }}
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <motion.path
                d="M5 12.5l4.6 4.6L19 7.4"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.4, delay: 0.1 }}
              />
            </svg>
          </motion.span>
        ) : null}
        {status === "failed" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/80 px-2 text-center text-paper">
            <p className="text-xs leading-snug">{progress.error ?? "The upload didn't go through."}</p>
            <button
              type="button"
              onClick={() => onRetry(file.key)}
              disabled={locked}
              aria-label={`Retry ${file.file.name}`}
              className="eyebrow inline-flex cursor-pointer items-center gap-1.5 bg-primary px-3 py-2 text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RotateCw className="size-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : null}
        {status === "uploading" || status === "done" ? (
          <span
            className={cn("absolute bottom-0 left-0 h-1 bg-primary transition-[width] duration-300", status === "done" && "opacity-0")}
            style={{ width: `${percent}%` }}
            role="progressbar"
            aria-label={`Upload progress for ${file.file.name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          />
        ) : null}
      </div>

      <p className="mt-2 truncate px-0.5 font-mono text-[0.68rem] text-ink" title={file.file.name}>
        {file.file.name}
      </p>
      <p className="truncate px-0.5 font-mono text-[0.62rem] text-ink/60">
        {type} {file.kind} · {formatBytes(file.file.size)}
        <span className={cn(status === "failed" && "text-destructive", status === "done" && "text-primary")}>
          {status === "done" ? " · sent" : status === "failed" ? " · failed" : status === "uploading" ? ` · ${percent}%` : ""}
        </span>
      </p>
      <input
        value={note}
        maxLength={300}
        disabled={locked || status !== "ready"}
        onChange={(event) => onNote(file.key, event.target.value)}
        placeholder="a note for this one…"
        aria-label={`Note for ${file.file.name}`}
        className="mt-1 w-full border-0 border-b border-ink/15 bg-transparent px-0.5 pb-0.5 font-hand text-lg leading-tight text-ink outline-hidden placeholder:text-ink/35 focus-visible:border-primary disabled:border-transparent"
      />
      <button
        type="button"
        onClick={() => onRemove(file.key)}
        disabled={locked}
        aria-label={`Remove ${file.file.name}`}
        className="absolute -top-3 -right-3 flex size-9 cursor-pointer items-center justify-center rounded-full bg-ink text-paper transition-colors hover:bg-primary disabled:opacity-0"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </motion.li>
  );
});
