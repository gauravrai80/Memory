import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";

import { BrowsePage } from "@/components/browse-page";
import { parseGallerySearch, type GallerySearch } from "@/components/gallery-filters";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/photos")({
  validateSearch: parseGallerySearch,
  head: () => pageHead("Photos", "The photographs of The 2026 Archive, printed large: candid, posed and everything in between."),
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
      index="03"
      label="Stills"
      lines={["The", <em key="accent" className="text-primary">stills.</em>]}
      note="Printed large, set off-grid. Open any plate to see it at full size and keep a copy."
      layout="spreads"
      dark={false}
      lockedKind="photo"
      emptyTitle="No photographs yet."
      emptyBody="Add the first one — phone pictures very much welcome."
    />
  );
}
