import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";

import { BrowsePage } from "@/components/browse-page";
import { parseGallerySearch, type GallerySearch } from "@/components/gallery-filters";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/videos")({
  validateSearch: parseGallerySearch,
  head: () => pageHead("Videos", "The videos of The 2026 Archive: a programme of the moments that needed sound."),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const onChange = useCallback(
    (next: GallerySearch) => {
      void navigate({ to: ".", search: next, replace: true, resetScroll: false });
    },
    [navigate],
  );

  return (
    <BrowsePage
      search={search}
      onChange={onChange}
      index="04"
      label="Moving pictures"
      lines={["Sound", <em key="accent" className="text-primary">on.</em>]}
      note="Speeches, dance-offs and one perfectly timed fall. Hover for a glimpse, press play for the lot."
      layout="reel"
      dark={true}
      lockedKind="video"
      emptyTitle="Nothing on the programme yet."
      emptyBody="Got a clip from the offsite? This is where it screens."
    />
  );
}
