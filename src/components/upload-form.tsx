import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ImagePlus } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { Magnetic } from "@/components/chrome/magnetic";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { READY, UploadPrint, type FileProgress } from "@/components/upload-print";
import { VisibilityPicker } from "@/components/visibility-picker";
import { useAuth } from "@/hooks/use-auth";
import { useMotionOk } from "@/hooks/use-motion-ok";
import { supabase } from "@/integrations/supabase/client";
import {
  ACCEPT_ATTRIBUTE,
  ARCHIVE_END,
  ARCHIVE_START,
  MAX_FILES_PER_MEMORY,
  extensionOf,
  formatBytes,
  isArchiveDate,
  memoryMediaType,
  plural,
  validateFile,
} from "@/lib/archive";
import { favouritePeopleOptions, saveMemoryAccess } from "@/lib/favourites";
import { prepareFile, releasePreviews, removeFiles, uploadWithProgress, type PreparedFile } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { DEFAULT_VISIBILITY, allowedViewerIds, type Visibility } from "@/lib/visibility";

/** How many files travel at the same time. */
const PARALLEL_UPLOADS = 3;

/** compose: choosing files. uploading: files on their way. attention: some failed, the rest are safe. */
type Phase = "compose" | "uploading" | "attention";

interface StoredFile {
  path: string;
  thumbPath: string | null;
}

function fileExtension(file: PreparedFile): string {
  const ext = extensionOf(file.file.name);
  if (ext) return ext;
  if (file.contentType === "video/quicktime") return "mov";
  return file.contentType.split("/")[1] ?? "bin";
}

function weightOf(file: PreparedFile): number {
  return file.file.size + (file.thumb?.size ?? 0);
}

export function UploadForm() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const filesRef = useRef<PreparedFile[]>([]);
  /** Files that have fully arrived in storage, kept even when a neighbour fails. */
  const stored = useRef(new Map<string, StoredFile>());
  const memoryId = useRef<string | null>(null);
  const saved = useRef(false);

  const [files, setFiles] = useState<PreparedFile[]>([]);
  const [progress, setProgress] = useState<Record<string, FileProgress>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>("compose");
  const [reading, setReading] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [visibility, setVisibility] = useState<Visibility>(DEFAULT_VISIBILITY);
  const [viewers, setViewers] = useState<string[]>([]);
  const favourites = useQuery(favouritePeopleOptions(user?.id ?? null));
  const [stage, setStage] = useState("");
  const [kept, setKept] = useState<{ preview: string | null; count: number } | null>(null);
  const motionOk = useMotionOk();
  const uploading = phase === "uploading";

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  useEffect(() => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (isArchiveDate(today)) setDate(today);
  }, []);

  useEffect(() => {
    if (profile?.name) setName((current) => (current === "" ? profile.name : current));
  }, [profile?.name]);

  useEffect(() => {
    const arrived = stored.current;
    return () => {
      for (const file of filesRef.current) releasePreviews(file);
      // Leaving before the memory is saved: don't leave stray files behind.
      if (!saved.current && arrived.size > 0) {
        const paths = [...arrived.values()].flatMap((f) => (f.thumbPath ? [f.path, f.thumbPath] : [f.path]));
        void removeFiles(paths).catch(() => undefined);
      }
    };
  }, []);

  const addFiles = async (list: File[]) => {
    const room = MAX_FILES_PER_MEMORY - filesRef.current.length;
    const problems: string[] = [];
    if (list.length > room) {
      problems.push(`A memory can hold up to ${MAX_FILES_PER_MEMORY} files, so some were left out.`);
    }
    const accepted: { file: File; kind: "photo" | "video"; contentType: string }[] = [];
    for (const file of list.slice(0, Math.max(0, room))) {
      const check = validateFile(file);
      if (check.ok) accepted.push({ file, kind: check.kind, contentType: check.contentType });
      else problems.push(check.reason);
    }
    for (const problem of problems.slice(0, 3)) toast.error(problem);
    if (problems.length > 3) toast.error(`${problems.length - 3} more files couldn't be added.`);

    setReading((n) => n + accepted.length);
    for (const entry of accepted) {
      const prepared = await prepareFile(entry.file, entry.kind, entry.contentType);
      setFiles((current) => [...current, prepared]);
      setReading((n) => n - 1);
    }
  };

  const removeFile = useCallback((key: string) => {
    const arrived = stored.current.get(key);
    if (arrived) {
      stored.current.delete(key);
      void removeFiles(arrived.thumbPath ? [arrived.path, arrived.thumbPath] : [arrived.path]).catch(() => undefined);
    }
    setFiles((current) => {
      const target = current.find((f) => f.key === key);
      if (target) releasePreviews(target);
      return current.filter((f) => f.key !== key);
    });
  }, []);

  const setNote = useCallback((key: string, note: string) => {
    setNotes((current) => ({ ...current, [key]: note }));
  }, []);

  const mark = (key: string, next: FileProgress) => {
    setProgress((current) => {
      const before = current[key];
      if (before && before.status === next.status && before.percent === next.percent) return current;
      return { ...current, [key]: next };
    });
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!uploading) void addFiles([...event.dataTransfer.files]);
  };

  /** Sends one file and its small preview. Never throws: the outcome is written on the print. */
  const sendOne = async (file: PreparedFile, userId: string, memory: string) => {
    const total = weightOf(file);
    const report = (bytes: number) =>
      mark(file.key, { status: "uploading", percent: Math.min(99, Math.floor((bytes / total) * 100)), error: null });
    report(0);
    try {
      const base = `${userId}/${memory}/${file.key}`;
      let thumbPath: string | null = null;
      let offset = 0;
      if (file.thumb) {
        thumbPath = `${base}-thumb.jpg`;
        await uploadWithProgress(thumbPath, file.thumb, "image/jpeg", report);
        offset = file.thumb.size;
      }
      const path = `${base}.${fileExtension(file)}`;
      await uploadWithProgress(path, file.file, file.contentType, (bytes) => report(offset + bytes));
      stored.current.set(file.key, { path, thumbPath });
      mark(file.key, { status: "done", percent: 100, error: null });
    } catch (error) {
      mark(file.key, {
        status: "failed",
        percent: 0,
        error: error instanceof Error ? error.message : "The upload didn't go through.",
      });
    }
  };

  /** Writes the memory once its files are in storage. Uploaded files survive a failure here. */
  const pin = async (userId: string, memory: string) => {
    const ready = filesRef.current.filter((file) => stored.current.has(file.key));
    if (ready.length === 0) {
      setPhase("attention");
      toast.error("None of the files made it. Retry them, or choose others.");
      return;
    }
    setStage("Pinning it to the archive");
    const viewerIds =
      visibility === "private"
        ? allowedViewerIds(
            viewers,
            (favourites.data ?? []).map((person) => person.id),
            userId,
          )
        : [];
    let memoryCreated = false;
    try {
      const rows = ready.map((file, index) => {
        const place = stored.current.get(file.key);
        return {
          memory_id: memory,
          kind: file.kind,
          storage_path: place?.path ?? "",
          thumb_path: place?.thumbPath ?? null,
          width: file.width,
          height: file.height,
          size_bytes: file.file.size,
          mime_type: file.contentType,
          position: index,
          caption: notes[file.key]?.trim() || null,
          original_name: file.file.name.slice(0, 255),
        };
      });
      const created = await supabase.from("memories").insert({
        id: memory,
        contributor_name: name.trim(),
        title: title.trim() || null,
        caption: caption.trim() || null,
        memory_date: date,
        media_type: memoryMediaType(ready.map((f) => f.kind)),
        storage_path: rows[0]?.storage_path ?? null,
        visibility,
      });
      if (created.error) throw new Error("save");
      memoryCreated = true;
      const media = await supabase.from("memory_media").insert(rows);
      if (media.error) throw new Error("save");
      if (viewerIds.length > 0) await saveMemoryAccess(memory, "private", viewerIds);
      saved.current = true;

      await queryClient.invalidateQueries();
      const where = visibility === "public" ? "in the archive" : "saved privately";
      toast.success(ready.length === 1 ? `Your memory is ${where}.` : `${ready.length} files ${where}.`);
      const first = ready.find((f) => f.kind === "photo") ?? ready[0];
      setKept({ preview: first?.thumbUrl ?? (first?.kind === "photo" ? first.previewUrl : null), count: ready.length });
      await new Promise((resolve) => window.setTimeout(resolve, motionOk ? 2300 : 900));
      await navigate({ to: "/memories" });
    } catch {
      if (memoryCreated) await supabase.from("memories").delete().eq("id", memory);
      setPhase("attention");
      toast.error("We couldn't save this memory. Your uploaded files are safe — try again.");
    }
  };

  /** Uploads the given files a few at a time, then pins the memory if nothing is left failing. */
  const run = async (keys: string[], thenPin: boolean) => {
    if (!user) return;
    const memory = (memoryId.current ??= crypto.randomUUID());
    setPhase("uploading");
    setStage("Uploading");
    const queue = filesRef.current.filter((file) => keys.includes(file.key) && !stored.current.has(file.key));
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        await sendOne(next, user.id, memory);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, worker));

    const failed = filesRef.current.filter((file) => !stored.current.has(file.key));
    if (failed.length > 0 && !thenPin) {
      setPhase("attention");
      toast.error(
        `${plural(failed.length, "file")} didn't upload. The ${plural(stored.current.size, "other")} ${stored.current.size === 1 ? "is" : "are"} safe — retry, or save without ${failed.length === 1 ? "it" : "them"}.`,
      );
      return;
    }
    await pin(user.id, memory);
  };

  const valid = (): boolean => {
    if (files.length === 0) {
      toast.error("Choose at least one photo or video first.");
      return false;
    }
    if (name.trim() === "") {
      toast.error("Add the name this memory should be posted under.");
      return false;
    }
    if (!isArchiveDate(date)) {
      toast.error("Pick the day it happened, somewhere in 2026.");
      return false;
    }
    return true;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (uploading || !valid()) return;
    void run(files.map((file) => file.key), false);
  };

  const retry = (key: string) => {
    if (uploading || !valid()) return;
    void run([key], false);
  };
  const retryRef = useRef(retry);
  useEffect(() => {
    retryRef.current = retry;
  });
  const onRetry = useCallback((key: string) => retryRef.current(key), []);

  /** Saves what did upload and leaves the failed files out. */
  const saveWithoutFailed = () => {
    if (uploading || !valid() || !user) return;
    for (const file of filesRef.current) {
      if (!stored.current.has(file.key)) removeFile(file.key);
    }
    void run([], true);
  };

  const totalBytes = files.reduce((sum, f) => sum + weightOf(f), 0);
  const sentBytes = files.reduce((sum, f) => sum + (weightOf(f) * (progress[f.key]?.percent ?? 0)) / 100, 0);
  const doneCount = files.filter((f) => progress[f.key]?.status === "done").length;
  const failedCount = files.filter((f) => progress[f.key]?.status === "failed").length;
  const waitingCount = files.length - doneCount;
  const photoCount = files.filter((f) => f.kind === "photo").length;
  const videoCount = files.length - photoCount;
  const percent = totalBytes > 0 ? Math.min(100, Math.round((sentBytes / totalBytes) * 100)) : 0;
  const line =
    "w-full border-0 border-b border-foreground/35 bg-transparent pb-2 outline-hidden transition-colors placeholder:text-foreground/35 focus-visible:border-primary";

  return (
    <form onSubmit={submit} className="relative">
      {/* The table: drop prints anywhere on it */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative min-h-[26rem] border border-dashed border-foreground/35 bg-secondary/50 px-5 py-10 transition-colors duration-500 sm:px-10 md:min-h-[32rem]",
          dragging && "border-primary bg-primary/10",
        )}
      >
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          aria-label="Choose photos and videos"
          disabled={uploading}
          onChange={(event) => {
            void addFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />

        {files.length === 0 && reading === 0 ? (
          <div className="flex min-h-[21rem] flex-col items-start justify-center md:min-h-[27rem] md:pl-[9%]">
            <motion.div
              aria-hidden="true"
              className="mb-8 h-28 w-24 border-[6px] border-b-[22px] border-paper bg-brown/40 shadow-print"
              animate={motionOk ? { y: [0, -14, 0], rotate: [-6, -2, -6] } : {}}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            />
            <p className="font-display text-5xl leading-[0.95] tracking-tight md:text-7xl">
              Drop your prints <em className="text-primary">on the table.</em>
            </p>
            <p className="eyebrow mt-6 text-muted-foreground">
              JPG · PNG · WEBP · MP4 · MOV — as many as {MAX_FILES_PER_MEMORY} at once, photos to 25 MB, videos to 200 MB
            </p>
          </div>
        ) : (
          <div>
            <p className="font-display text-3xl leading-none tracking-tight md:text-4xl" aria-live="polite">
              {plural(files.length, "file")} <em className="text-primary">selected</em>
            </p>
            <p className="eyebrow mt-3 text-muted-foreground">
              {[
                photoCount > 0 ? plural(photoCount, "photo") : "",
                videoCount > 0 ? plural(videoCount, "video") : "",
                formatBytes(files.reduce((sum, f) => sum + f.file.size, 0)),
                reading > 0 ? `reading ${reading} more…` : "",
              ]
                .filter((part) => part !== "")
                .join(" · ")}
            </p>
            <ul className="mt-8 flex flex-wrap items-start gap-x-6 gap-y-10 sm:gap-x-10" aria-label="Selected files">
              <AnimatePresence>
                {files.map((file) => (
                  <UploadPrint
                    key={file.key}
                    file={file}
                    progress={progress[file.key] ?? READY}
                    note={notes[file.key] ?? ""}
                    locked={uploading}
                    motionOk={motionOk}
                    onNote={setNote}
                    onRemove={removeFile}
                    onRetry={onRetry}
                  />
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}

        <div className="mt-8 md:absolute md:right-10 md:bottom-10 md:mt-0">
          <Magnetic strength={0.2}>
            <button
              type="button"
              disabled={uploading}
              onClick={() => input.current?.click()}
              className="eyebrow flex cursor-pointer items-center gap-3 bg-ink px-6 py-4 text-paper transition-colors hover:bg-primary disabled:opacity-50"
            >
              <ImagePlus className="size-4" aria-hidden="true" />
              {files.length > 0 ? "Add more" : "Choose from your device"}
            </button>
          </Magnetic>
        </div>
      </div>

      {/* The label you write on the back */}
      <div className="mt-14 grid gap-12 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-7 md:col-start-2">
          <p className="eyebrow text-primary">Written on the back</p>
          <div className="mt-6 grid gap-8">
            <label className="block">
              <span className="sr-only">Title</span>
              <input
                id="memory-title"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give it a title (optional)"
                aria-label="Title"
                className={cn(line, "font-display text-3xl tracking-tight md:text-5xl")}
              />
            </label>
            <label className="block">
              <span className="sr-only">Caption</span>
              <textarea
                id="memory-caption"
                value={caption}
                maxLength={2000}
                rows={2}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What was happening? Who said what? (optional)"
                aria-label="Caption"
                className={cn(line, "resize-none font-display text-xl italic md:text-2xl")}
              />
            </label>
            <p className="font-display text-2xl leading-[1.9] md:text-3xl">
              <span className="text-muted-foreground">Posted by </span>
              <input
                id="memory-name"
                value={name}
                maxLength={60}
                required
                onChange={(e) => setName(e.target.value)}
                aria-label="Posted by"
                className={cn(line, "inline-block w-[11ch] max-w-full pb-0.5 italic text-primary")}
              />
              <span className="text-muted-foreground"> on </span>
              <input
                id="memory-date"
                type="date"
                value={date}
                min={ARCHIVE_START}
                max={ARCHIVE_END}
                required
                onChange={(e) => setDate(e.target.value)}
                aria-label="When it happened"
                className={cn(line, "inline-block w-auto pb-0.5 font-mono text-lg text-primary md:text-xl")}
              />
              <span className="text-muted-foreground">.</span>
            </p>
          </div>

          <div className="mt-12 border-t border-foreground/15 pt-8">
            <VisibilityPicker
              visibility={visibility}
              selected={viewers}
              favourites={favourites.data ?? []}
              loading={favourites.isPending}
              disabled={uploading}
              onVisibilityChange={setVisibility}
              onSelectedChange={setViewers}
            />
          </div>
        </div>

        <div className="md:col-span-3 md:col-start-10 md:self-end">
          {uploading ? (
            <div role="status" aria-live="polite">
              <p className="font-display text-8xl leading-none tabular-nums">
                {percent}
                <span className="text-3xl text-primary">%</span>
              </p>
              <Progress value={percent} className="mt-4 h-px" aria-label="Overall upload progress" />
              <p className="eyebrow mt-3 truncate text-muted-foreground">
                {stage} · {doneCount} of {files.length} done
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {formatBytes(sentBytes)} of {formatBytes(totalBytes)} · keep this page open
              </p>
            </div>
          ) : phase === "attention" ? (
            <div role="alert">
              <p className="font-display text-3xl leading-tight">
                {failedCount > 0 ? (
                  <>
                    {plural(failedCount, "file")} <em className="text-primary">didn't make it.</em>
                  </>
                ) : (
                  <>
                    Ready to <em className="text-primary">pin.</em>
                  </>
                )}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {plural(doneCount, "file")} uploaded and safe. Nothing is in the archive until you save.
              </p>
              {waitingCount > 0 ? (
                <Button
                  type="button"
                  className="mt-5 h-auto w-full py-4"
                  onClick={() => {
                    if (valid()) {
                      void run(
                        files.filter((f) => progress[f.key]?.status !== "done").map((f) => f.key),
                        false,
                      );
                    }
                  }}
                >
                  {failedCount === waitingCount ? "Retry failed" : "Upload the remaining"} {plural(waitingCount, "file")}
                </Button>
              ) : null}
              {doneCount > 0 ? (
                <Button
                  type="button"
                  variant={waitingCount > 0 ? "outline" : "default"}
                  className="mt-3 h-auto w-full py-4"
                  onClick={saveWithoutFailed}
                >
                  {waitingCount > 0 ? `Save the ${doneCount} that uploaded` : "Save this memory"}
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <Button type="submit" className="h-auto w-full py-5 text-base" disabled={reading > 0 || files.length === 0}>
                {visibility === "public" ? "Publish to the archive" : "Save privately"}
              </Button>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                {visibility === "public"
                  ? "Everyone with the archive link can see what you post."
                  : "Nobody sees this except you and the people you chose."}{" "}
                You can change who sees it, edit it or remove it later.
              </p>
            </>
          )}
        </div>
      </div>

      {/* The print flies off to join the others */}
      <AnimatePresence>
        {kept ? (
          <motion.div
            role="status"
            className="room fixed inset-0 z-[46] flex flex-col items-center justify-center overflow-hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            {kept.preview ? (
              <motion.img
                src={kept.preview}
                alt=""
                className="w-40 border-[6px] border-b-[22px] border-paper object-cover shadow-print sm:w-52"
                initial={{ y: 260, rotate: -14, scale: 1.25 }}
                animate={motionOk ? { y: [260, 0, -40, -900], rotate: [-14, 3, 3, 24], scale: [1.25, 1, 1, 0.5] } : { y: 0, rotate: 3, scale: 1 }}
                transition={{ duration: 2.2, times: [0, 0.35, 0.6, 1], ease: "easeInOut" }}
              />
            ) : null}
            <motion.p
              className="mt-10 font-display text-7xl italic sm:text-9xl"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.8 }}
            >
              Kept<span className="text-primary">.</span>
            </motion.p>
            <p className="eyebrow mt-5 text-muted-foreground">
              {plural(kept.count, "file")} pinned to the collection
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </form>
  );
}
