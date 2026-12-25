import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";

import { BrowsePage } from "@/components/browse-page";
import { parseGallerySearch, type GallerySearch } from "@/components/gallery-filters";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/memories")({
  validateSearch: parseGallerySearch,
  head: () => pageHead("Explore Memories", "Every photo and video the team has added to The 2026 Archive, hung as one enormous floating collage."),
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
      index="02"
      label="The whole collage"
      lines={["Every", <em key="accent" className="text-primary">little</em>, "thing."]}
      note="Photos and videos from all of us, hung at different depths. Move around; the wall moves with you."
      layout="collage"
      dark={true}
      
      emptyTitle="The room is still empty."
      emptyBody="Once someone adds a photo or a video, it hangs here for everyone."
    />
  );
}
