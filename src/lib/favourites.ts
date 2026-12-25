import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { signPaths } from "@/lib/archive-data";
import { isVisibility, type Visibility } from "@/lib/visibility";

export interface FavouritePerson {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/** The people this person marked as favourites, oldest first. Nobody else can read the list. */
export const favouritePeopleOptions = (userId: string | null) =>
  queryOptions({
    queryKey: ["favourites", userId],
    enabled: userId !== null,
    queryFn: async (): Promise<FavouritePerson[]> => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("favourite_people")
        .select("favourite_id")
        .eq("user_id", userId)
        .order("created_at", { ascending: true })
        .order("favourite_id", { ascending: true });
      if (error) throw new Error("We couldn't load your favourite people just now.");
      const ids = data.map((row) => row.favourite_id);
      if (ids.length === 0) return [];
      const profiles = await supabase.from("profiles").select("id, display_name, avatar_path").in("id", ids);
      if (profiles.error) throw new Error("We couldn't load your favourite people just now.");
      const urls = await signPaths(profiles.data.map((p) => p.avatar_path));
      const people: FavouritePerson[] = [];
      for (const id of ids) {
        const profile = profiles.data.find((p) => p.id === id);
        if (!profile) continue;
        people.push({
          id,
          name: profile.display_name,
          avatarUrl: profile.avatar_path ? (urls.get(profile.avatar_path) ?? null) : null,
        });
      }
      return people;
    },
    staleTime: 60_000,
  });

/** Adds or removes one favourite. Removing someone also stops sharing private memories with them. */
export async function setFavourite(userId: string, personId: string, favourite: boolean): Promise<void> {
  if (favourite) {
    const { error } = await supabase.from("favourite_people").insert({ favourite_id: personId });
    // 23505: already a favourite, which is what was asked for.
    if (error && error.code !== "23505") throw new Error("We couldn't save your favourite just now.");
    return;
  }
  const { error } = await supabase
    .from("favourite_people")
    .delete()
    .eq("user_id", userId)
    .eq("favourite_id", personId);
  if (error) throw new Error("We couldn't remove your favourite just now.");
}

export interface MemoryAccess {
  visibility: Visibility;
  /** Everyone it is shared with for the owner; just yourself for a chosen viewer. */
  viewerIds: string[];
}

export const memoryAccessOptions = (memoryId: string) =>
  queryOptions({
    queryKey: ["memory-access", memoryId],
    queryFn: async (): Promise<MemoryAccess | null> => {
      const [memory, viewers] = await Promise.all([
        supabase.from("memories").select("visibility").eq("id", memoryId).maybeSingle(),
        supabase.from("memory_viewers").select("viewer_id").eq("memory_id", memoryId),
      ]);
      if (memory.error) throw new Error("We couldn't check who can see this memory.");
      if (!memory.data) return null;
      return {
        visibility: isVisibility(memory.data.visibility) ? memory.data.visibility : "private",
        viewerIds: (viewers.data ?? []).map((row) => row.viewer_id),
      };
    },
    staleTime: 30_000,
  });

/** Sets who can see one of your own memories. The database refuses anyone who isn't a favourite. */
export async function saveMemoryAccess(
  memoryId: string,
  visibility: Visibility,
  viewerIds: string[],
): Promise<void> {
  const { error } = await supabase.rpc("set_memory_access", {
    _memory_id: memoryId,
    _visibility: visibility,
    _viewer_ids: visibility === "private" ? viewerIds : [],
  });
  if (error) throw new Error("We couldn't save who can see this memory.");
}
