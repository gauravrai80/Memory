import { formatMemoryDate } from "@/lib/archive";
import type { GalleryItem } from "@/lib/archive-data";

export interface LayoutProps {
  items: GalleryItem[];
  onOpen: (mediaId: string) => void;
}

export function aspectOf(item: GalleryItem): string {
  if (item.width && item.height) return `${item.width} / ${item.height}`;
  return item.kind === "video" ? "16 / 9" : "4 / 5";
}

export function thumbOf(item: GalleryItem): string | null {
  return item.thumbUrl ?? (item.kind === "photo" ? item.url : null);
}

export function describe(item: GalleryItem): string {
  const what = item.kind === "video" ? "Video" : "Photo";
  const about = item.title ?? item.caption;
  return `${what} by ${item.contributorName}, ${formatMemoryDate(item.memoryDate)}${about ? `: ${about}` : ""}`;
}
