/** Who may see a memory. No browser or server APIs here. */

export type Visibility = "public" | "private";

/** New memories stay private until the uploader explicitly chooses Everyone. */
export const DEFAULT_VISIBILITY: Visibility = "private";

export function isVisibility(value: unknown): value is Visibility {
  return value === "public" || value === "private";
}

/** Only people the uploader marked as favourites can be chosen: never the uploader, never twice. */
export function allowedViewerIds(selected: string[], favouriteIds: string[], ownerId: string): string[] {
  const favourites = new Set(favouriteIds);
  return [...new Set(selected)].filter((id) => id !== ownerId && favourites.has(id));
}

function joinNames(names: string[]): string {
  const last = names.at(-1);
  if (last === undefined) return "";
  if (names.length === 1) return last;
  return `${names.slice(0, -1).join(", ")} and ${last}`;
}

/** One plain sentence saying who will be able to see the memory. The uploader always can. */
export function viewerSummary(visibility: Visibility, viewerNames: string[]): string {
  if (visibility === "public") return "Everyone visiting the archive can see this memory.";
  if (viewerNames.length === 0) return "Only you can see this memory.";
  return `Only you${viewerNames.length === 1 ? " and " : ", "}${joinNames(viewerNames)} can see this memory.`;
}
