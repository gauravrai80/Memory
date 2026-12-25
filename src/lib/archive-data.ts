import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { MONTHS, escapeLike, type MediaKind } from "@/lib/archive";

export const BUCKET = "memories";
export const PAGE_SIZE = 24;
/** Media links are signed for one hour; lists are refreshed long before that. */
const SIGNED_URL_SECONDS = 60 * 60;
const LIST_STALE_MS = 5 * 60_000;

export interface GalleryItem {
  mediaId: string;
  memoryId: string;
  kind: MediaKind;
  storagePath: string;
  url: string;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
  title: string | null;
  caption: string | null;
  /** The note written on this one file, separate from the memory's shared caption. */
  itemCaption: string | null;
  sizeBytes: number | null;
  memoryDate: string;
  month: number;
  contributorId: string;
  contributorName: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
}

export interface GalleryFilters {
  kind: MediaKind | null;
  month: number | null;
  person: string | null;
  q: string;
}

export const NO_FILTERS: GalleryFilters = {
  kind: null,
  month: null,
  person: null,
  q: "",
};

export interface GalleryPage {
  items: GalleryItem[];
  nextOffset: number | null;
}

interface GalleryRow {
  media_id: string | null;
  memory_id: string | null;
  kind: string | null;
  storage_path: string | null;
  thumb_path: string | null;
  width: number | null;
  height: number | null;
  title: string | null;
  caption: string | null;
  memory_date: string | null;
  memory_month: number | null;
  contributor_id: string | null;
  contributor_name: string | null;
  created_at: string | null;
  like_count: number | null;
  comment_count: number | null;
  item_caption?: string | null;
  size_bytes?: number | null;
}

/** Only what a tile shows: the views also carry search text the page never reads. */
const PREVIEW_COLUMNS =
  "media_id, memory_id, kind, storage_path, thumb_path, width, height, title, caption, memory_date, memory_month, contributor_id, contributor_name, created_at, like_count, comment_count";
const GALLERY_COLUMNS = `${PREVIEW_COLUMNS}, item_caption, size_bytes`;

/** Signs a batch of storage paths and returns path -> temporary link. */
export async function signPaths(paths: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => typeof p === "string" && p !== ""))];
  const urls = new Map<string, string>();
  if (unique.length === 0) return urls;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(unique, SIGNED_URL_SECONDS);
  if (error) throw new Error("We couldn't load the photos just now.");
  for (const entry of data) {
    if (entry.path && entry.signedUrl && !entry.error) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}

async function toItems(rows: GalleryRow[]): Promise<GalleryItem[]> {
  const urls = await signPaths(rows.flatMap((r) => [r.storage_path, r.thumb_path]));
  const items: GalleryItem[] = [];
  for (const r of rows) {
    if (!r.media_id || !r.memory_id || !r.storage_path || !r.memory_date || !r.contributor_id) {
      continue;
    }
    const url = urls.get(r.storage_path);
    if (!url) continue;
    items.push({
      mediaId: r.media_id,
      memoryId: r.memory_id,
      kind: r.kind === "video" ? "video" : "photo",
      storagePath: r.storage_path,
      url,
      thumbUrl: r.thumb_path ? (urls.get(r.thumb_path) ?? null) : null,
      width: r.width,
      height: r.height,
      title: r.title,
      caption: r.caption,
      itemCaption: r.item_caption ?? null,
      sizeBytes: r.size_bytes ?? null,
      memoryDate: r.memory_date,
      month: r.memory_month ?? 1,
      contributorId: r.contributor_id,
      contributorName: r.contributor_name ?? "Someone",
      createdAt: r.created_at ?? "",
      likeCount: r.like_count ?? 0,
      commentCount: r.comment_count ?? 0,
    });
  }
  return items;
}

export async function fetchGalleryPage(filters: GalleryFilters, offset: number): Promise<GalleryPage> {
  let query = supabase.from("gallery_items").select(GALLERY_COLUMNS);
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.month) query = query.eq("memory_month", filters.month);
  if (filters.person) query = query.eq("contributor_id", filters.person);
  const q = filters.q.trim().toLowerCase();
  if (q) query = query.ilike("search_text", `%${escapeLike(q)}%`);
  const { data, error } = await query
    .order("memory_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("position", { ascending: true })
    .order("media_id", { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);
  if (error) throw new Error("We couldn't load the memories just now.");
  return {
    items: await toItems(data),
    nextOffset: data.length === PAGE_SIZE ? offset + data.length : null,
  };
}

export const galleryOptions = (filters: GalleryFilters) =>
  infiniteQueryOptions({
    queryKey: ["gallery", filters],
    queryFn: ({ pageParam }) => fetchGalleryPage(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset,
    staleTime: LIST_STALE_MS,
  });

// ---------------------------------------------------------------- stats

export interface MonthStat {
  month: number;
  memories: number;
  photos: number;
  videos: number;
}

export interface ArchiveStats {
  months: MonthStat[];
  memories: number;
  photos: number;
  videos: number;
}

export const statsOptions = () =>
  queryOptions({
    queryKey: ["stats"],
    queryFn: async (): Promise<ArchiveStats> => {
      const { data, error } = await supabase.from("month_stats").select("month, memories, photos, videos").order("month");
      if (error) throw new Error("We couldn't count the memories just now.");
      const months = MONTHS.map((m) => {
        const row = data.find((r) => r.month === m.number);
        return {
          month: m.number,
          memories: row?.memories ?? 0,
          photos: row?.photos ?? 0,
          videos: row?.videos ?? 0,
        };
      });
      return {
        months,
        memories: months.reduce((sum, m) => sum + m.memories, 0),
        photos: months.reduce((sum, m) => sum + m.photos, 0),
        videos: months.reduce((sum, m) => sum + m.videos, 0),
      };
    },
    staleTime: 30_000,
  });

export interface Contributor {
  id: string;
  name: string;
  avatarUrl: string | null;
  memories: number;
  photos: number;
  videos: number;
}

export const contributorsOptions = () =>
  queryOptions({
    queryKey: ["contributors"],
    queryFn: async (): Promise<Contributor[]> => {
      const { data, error } = await supabase
        .from("contributor_stats")
        .select("id, display_name, avatar_path, memories, photos, videos")
        .order("memories", { ascending: false })
        .order("display_name", { ascending: true });
      if (error) throw new Error("We couldn't load everyone just now.");
      const urls = await signPaths(data.map((r) => r.avatar_path));
      const people: Contributor[] = [];
      for (const r of data) {
        if (!r.id) continue;
        people.push({
          id: r.id,
          name: r.display_name ?? "Someone",
          avatarUrl: r.avatar_path ? (urls.get(r.avatar_path) ?? null) : null,
          memories: r.memories ?? 0,
          photos: r.photos ?? 0,
          videos: r.videos ?? 0,
        });
      }
      return people;
    },
    staleTime: LIST_STALE_MS,
  });

export interface PersonProfile {
  id: string;
  name: string;
  avatarPath: string | null;
  avatarUrl: string | null;
}

export async function fetchProfile(id: string): Promise<PersonProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_path")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("We couldn't load this profile just now.");
  if (!data) return null;
  const urls = await signPaths([data.avatar_path]);
  return {
    id: data.id,
    name: data.display_name,
    avatarPath: data.avatar_path,
    avatarUrl: data.avatar_path ? (urls.get(data.avatar_path) ?? null) : null,
  };
}

export const profileOptions = (id: string) =>
  queryOptions({
    queryKey: ["profile", id],
    queryFn: () => fetchProfile(id),
    staleTime: LIST_STALE_MS,
  });

/** Up to six of the newest items for every contributor, keyed by profile id. */
export const contributorPreviewsOptions = () =>
  queryOptions({
    queryKey: ["previews", "contributors"],
    queryFn: async (): Promise<Record<string, GalleryItem[]>> => {
      const { data, error } = await supabase.from("contributor_previews").select(PREVIEW_COLUMNS).order("rank");
      if (error) throw new Error("We couldn't load everyone's memories just now.");
      const grouped: Record<string, GalleryItem[]> = {};
      for (const item of await toItems(data)) {
        (grouped[item.contributorId] ??= []).push(item);
      }
      return grouped;
    },
    staleTime: LIST_STALE_MS,
  });

/** The most-loved photos, for the recap collage. */
export const favouritesOptions = () =>
  queryOptions({
    queryKey: ["previews", "favourites"],
    queryFn: async (): Promise<GalleryItem[]> => {
      const { data, error } = await supabase
        .from("gallery_items")
        .select(GALLERY_COLUMNS)
        .eq("kind", "photo")
        .order("like_count", { ascending: false })
        .order("memory_date", { ascending: false })
        .order("media_id", { ascending: true })
        .limit(9);
      if (error) throw new Error("We couldn't load the recap just now.");
      return toItems(data);
    },
    staleTime: LIST_STALE_MS,
  });

// ---------------------------------------------------------------- social

export interface CommentItem {
  id: string;
  authorId: string | null;
  name: string;
  body: string;
  anonymous: boolean;
  createdAt: string;
}

export const commentsOptions = (memoryId: string) =>
  queryOptions({
    queryKey: ["comments", memoryId],
    queryFn: async (): Promise<CommentItem[]> => {
      const { data, error } = await supabase
        .from("comments")
        .select("id, author_id, display_name, body, is_anonymous, created_at")
        .eq("memory_id", memoryId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw new Error("We couldn't load the comments just now.");
      return data.map((c) => ({
        id: c.id,
        authorId: c.author_id,
        name: c.display_name,
        body: c.body,
        anonymous: c.is_anonymous,
        createdAt: c.created_at,
      }));
    },
    staleTime: 30_000,
  });

export const myCommentIdsOptions = (memoryId: string, userId: string | null) =>
  queryOptions({
    queryKey: ["comments", memoryId, "mine", userId],
    enabled: userId !== null,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.rpc("my_comment_ids", { _memory_id: memoryId });
      if (error) throw new Error("We couldn't check your comments just now.");
      return data;
    },
    staleTime: 30_000,
  });

export interface LikeState {
  count: number;
  mine: boolean;
}

export const likesOptions = (memoryId: string, userId: string | null) =>
  queryOptions({
    queryKey: ["likes", memoryId, userId],
    queryFn: async (): Promise<LikeState> => {
      const { count, error } = await supabase
        .from("likes")
        .select("memory_id", { count: "exact", head: true })
        .eq("memory_id", memoryId);
      if (error) throw new Error("We couldn't load the likes just now.");
      let mine = false;
      if (userId) {
        const own = await supabase
          .from("likes")
          .select("memory_id")
          .eq("memory_id", memoryId)
          .eq("user_id", userId)
          .maybeSingle();
        mine = own.data !== null;
      }
      return { count: count ?? 0, mine };
    },
    staleTime: 30_000,
  });
