import { supabase } from "@/integrations/supabase/client";
import { MAX_ZIP_BYTES, downloadName, formatBytes, zipPaths, type MediaKind, type NamedMedia } from "@/lib/archive";
import { BUCKET } from "@/lib/archive-data";

/** Links made for a download are short-lived and created at the moment of the click. */
const SINGLE_LINK_SECONDS = 120;
const ZIP_LINK_SECONDS = 60 * 60;
const LOOKUP_CHUNK = 100;
/** Finished parts of a ZIP are handed to the browser in blocks, so it can keep them off the heap. */
const BLOB_BLOCK_BYTES = 32 * 1024 * 1024;

/**
 * Saves one original file. Storage checks that the current person may read it before it issues
 * the link, so a private memory can't be downloaded by someone it isn't shared with.
 */
export async function downloadOriginal(media: NamedMedia): Promise<void> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(media.storagePath, SINGLE_LINK_SECONDS, { download: downloadName(media) });
  if (error || !data.signedUrl) {
    throw new Error("This file isn't available to you, or it has been removed.");
  }
  const link = document.createElement("a");
  link.href = data.signedUrl;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface ZipProgress {
  file: number;
  files: number;
  bytes: number;
  totalBytes: number;
}

export interface ZipResult {
  blob: Blob;
  included: number;
  /** Selected items left out because the current person may not (or no longer) see them. */
  skipped: number;
}

interface ZipSource extends NamedMedia {
  sizeBytes: number;
}

/** Re-reads the selection as the current person; anything they may not see simply isn't returned. */
async function readableSources(mediaIds: string[]): Promise<ZipSource[]> {
  const sources: ZipSource[] = [];
  for (let start = 0; start < mediaIds.length; start += LOOKUP_CHUNK) {
    const { data, error } = await supabase
      .from("gallery_items")
      .select("media_id, kind, storage_path, memory_date, contributor_name, title, size_bytes")
      .in("media_id", mediaIds.slice(start, start + LOOKUP_CHUNK));
    if (error) throw new Error("We couldn't check the selected files just now.");
    for (const row of data) {
      if (!row.media_id || !row.storage_path || !row.memory_date) continue;
      const kind: MediaKind = row.kind === "video" ? "video" : "photo";
      sources.push({
        mediaId: row.media_id,
        kind,
        storagePath: row.storage_path,
        memoryDate: row.memory_date,
        contributorName: row.contributor_name ?? "Someone",
        title: row.title,
        sizeBytes: row.size_bytes ?? 0,
      });
    }
  }
  const order = new Map(mediaIds.map((id, index) => [id, index]));
  return sources.toSorted((a, b) => (order.get(a.mediaId) ?? 0) - (order.get(b.mediaId) ?? 0));
}

async function signedLinks(paths: string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  for (let start = 0; start < paths.length; start += LOOKUP_CHUNK) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(paths.slice(start, start + LOOKUP_CHUNK), ZIP_LINK_SECONDS);
    if (error) throw new Error("We couldn't prepare the selected files just now.");
    for (const entry of data) {
      if (entry.path && entry.signedUrl && !entry.error) links.set(entry.path, entry.signedUrl);
    }
  }
  return links;
}

/**
 * Packs the selected originals into one ZIP, untouched and uncompressed, streaming one file at a
 * time. Only files the current person is allowed to read are included.
 */
export async function buildZip(
  mediaIds: string[],
  onProgress: (progress: ZipProgress) => void,
  signal: AbortSignal,
): Promise<ZipResult> {
  const readable = await readableSources(mediaIds);
  const links = await signedLinks(readable.map((source) => source.storagePath));
  const sources = readable.filter((source) => links.has(source.storagePath));
  if (sources.length === 0) {
    throw new Error("None of the selected files are available to you.");
  }
  const totalBytes = sources.reduce((sum, source) => sum + source.sizeBytes, 0);
  if (totalBytes > MAX_ZIP_BYTES) {
    throw new Error(
      `That selection is ${formatBytes(totalBytes)}. One ZIP can hold up to ${formatBytes(MAX_ZIP_BYTES)}, so pick fewer and download in batches.`,
    );
  }
  const paths = zipPaths(sources);
  let file = 0;
  let bytes = 0;
  const report = () => onProgress({ file, files: sources.length, bytes, totalBytes });

  async function* entries() {
    for (const [index, source] of sources.entries()) {
      file = index + 1;
      report();
      const url = links.get(source.storagePath);
      const response = url ? await fetch(url, { signal }) : null;
      if (!response?.ok || !response.body) {
        throw new Error("One of the files couldn't be fetched.");
      }
      yield {
        name: paths[index] ?? `${source.mediaId}`,
        lastModified: new Date(`${source.memoryDate}T12:00:00Z`),
        input: response,
      };
    }
  }

  const { downloadZip } = await import("client-zip");
  const stream = downloadZip(entries()).body;
  if (!stream) throw new Error("This browser can't build ZIP files.");
  const reader = stream.getReader();
  const blocks: Blob[] = [];
  let pending: BlobPart[] = [];
  let pendingBytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
      pending.push(new Uint8Array(value));
      pendingBytes += value.byteLength;
      bytes += value.byteLength;
      if (pendingBytes >= BLOB_BLOCK_BYTES) {
        blocks.push(new Blob(pending));
        pending = [];
        pendingBytes = 0;
      }
      report();
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  }
  blocks.push(new Blob(pending));
  return {
    blob: new Blob(blocks, { type: "application/zip" }),
    included: sources.length,
    skipped: mediaIds.length - sources.length,
  };
}
