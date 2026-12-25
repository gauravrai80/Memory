/** Rules and small helpers shared across the archive. No browser or server APIs here. */

export const ARCHIVE_YEAR = 2026;
export const ARCHIVE_START = `${ARCHIVE_YEAR}-01-01`;
export const ARCHIVE_END = `${ARCHIVE_YEAR}-12-31`;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const VIDEO_TYPES = ["video/mp4", "video/quicktime"];
export const ACCEPT_ATTRIBUTE = ".jpg,.jpeg,.png,.webp,.mp4,.mov,image/jpeg,image/png,image/webp,video/mp4,video/quicktime";

const MB = 1024 * 1024;
export const MAX_IMAGE_BYTES = 25 * MB;
export const MAX_VIDEO_BYTES = 200 * MB;
export const MAX_FILES_PER_MEMORY = 30;
/** Files above this size are sent in resumable chunks instead of one request. */
export const RESUMABLE_FROM_BYTES = 6 * MB;
export const UPLOAD_CHUNK_BYTES = 6 * MB;
/** The most one ZIP download may hold; larger selections are split by the visitor. */
export const MAX_ZIP_BYTES = 1024 * MB;
export const ZIP_NAME = "The-2026-Archive-Memories.zip";

export type MediaKind = "photo" | "video";
export type MemoryMediaType = "photo" | "video" | "mixed";

const EXTENSION_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

/** The upload content type for a file, falling back to its extension when the browser reports none. */
export function contentTypeOf(file: { name: string; type: string }): string | null {
  const type = file.type.toLowerCase();
  if (IMAGE_TYPES.includes(type) || VIDEO_TYPES.includes(type)) return type;
  if (type !== "") return null;
  return EXTENSION_TYPES[extensionOf(file.name)] ?? null;
}

export type FileCheck =
  | { ok: true; kind: MediaKind; contentType: string }
  | { ok: false; reason: string };

/** Only JPG, PNG, WEBP, MP4 and MOV are accepted; photos up to 25 MB, videos up to 200 MB. */
export function validateFile(file: { name: string; type: string; size: number }): FileCheck {
  const contentType = contentTypeOf(file);
  if (!contentType) {
    return { ok: false, reason: `${file.name} isn't a JPG, PNG, WEBP, MP4 or MOV file.` };
  }
  const kind: MediaKind = contentType.startsWith("video/") ? "video" : "photo";
  if (file.size === 0) return { ok: false, reason: `${file.name} is empty.` };
  const limit = kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > limit) {
    return {
      ok: false,
      reason: `${file.name} is too large (${kind === "video" ? "videos" : "photos"} can be up to ${limit / MB} MB).`,
    };
  }
  return { ok: true, kind, contentType };
}

/** A memory's date must be a real day in 2026. */
export function isArchiveDate(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year !== ARCHIVE_YEAR || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function memoryMediaType(kinds: MediaKind[]): MemoryMediaType {
  const hasPhoto = kinds.includes("photo");
  const hasVideo = kinds.includes("video");
  if (hasPhoto && hasVideo) return "mixed";
  return hasVideo ? "video" : "photo";
}

export interface MonthInfo {
  number: number;
  name: string;
  short: string;
}

export const MONTHS: MonthInfo[] = [
  { number: 1, name: "January", short: "Jan" },
  { number: 2, name: "February", short: "Feb" },
  { number: 3, name: "March", short: "Mar" },
  { number: 4, name: "April", short: "Apr" },
  { number: 5, name: "May", short: "May" },
  { number: 6, name: "June", short: "Jun" },
  { number: 7, name: "July", short: "Jul" },
  { number: 8, name: "August", short: "Aug" },
  { number: 9, name: "September", short: "Sep" },
  { number: 10, name: "October", short: "Oct" },
  { number: 11, name: "November", short: "Nov" },
  { number: 12, name: "December", short: "Dec" },
];

export function monthByNumber(number: number): MonthInfo | undefined {
  return MONTHS.find((m) => m.number === number);
}

/** "2026-03-14" -> "14 March 2026" without any time-zone shifting. */
export function formatMemoryDate(iso: string, style: "long" | "short" = "long"): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const month = monthByNumber(Number(match[2]));
  if (!month) return iso;
  const day = Number(match[3]);
  return style === "short" ? `${day} ${month.short}` : `${day} ${month.name} ${match[1]}`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function formatBytes(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Escapes the wildcard characters of a LIKE pattern so a search is taken literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** "Summer Offsite, day 1!" -> "Summer-Offsite-day-1" for use in a file name. */
export function fileSlug(text: string, max = 40): string {
  return text
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9\s_-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, max)
    .replace(/^-+|-+$/g, "");
}

export interface NamedMedia {
  mediaId: string;
  kind: MediaKind;
  storagePath: string;
  memoryDate: string;
  contributorName: string;
  title: string | null;
}

/** The name a downloaded original is saved under; the extension is always the stored file's own. */
export function downloadName(media: NamedMedia): string {
  const ext = extensionOf(media.storagePath) || (media.kind === "video" ? "mp4" : "jpg");
  const parts = [
    "2026-Archive",
    media.memoryDate,
    fileSlug(media.contributorName, 30),
    fileSlug(media.title ?? "", 40),
    media.mediaId.slice(0, 6),
  ].filter((part) => part !== "");
  return `${parts.join("_")}.${ext}`;
}

/** Where each file sits inside a ZIP: photos and videos in their own folders, no two names alike. */
export function zipPaths(media: NamedMedia[]): string[] {
  const used = new Set<string>();
  return media.map((entry) => {
    const folder = entry.kind === "video" ? "Videos" : "Photos";
    const name = downloadName(entry);
    let path = `${folder}/${name}`;
    for (let copy = 2; used.has(path); copy++) {
      const dot = name.lastIndexOf(".");
      path = `${folder}/${name.slice(0, dot)}-${copy}${name.slice(dot)}`;
    }
    used.add(path);
    return path;
  });
}
