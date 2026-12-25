import type { ReactNode } from "react";

import { EmptyNote, Gallery } from "@/components/gallery";
import { GalleryFilters, filtersFromSearch, type GallerySearch } from "@/components/gallery-filters";
import { Colophon, PageTitle } from "@/components/page-title";
import type { MediaKind } from "@/lib/archive";
import { cn } from "@/lib/utils";

interface Props {
  search: GallerySearch;
  onChange: (next: GallerySearch) => void;
  index: string;
  label: string;
  lines: ReactNode[];
  note: string;
  layout: "collage" | "spreads" | "reel";
  dark: boolean;
  lockedKind?: MediaKind;
  emptyTitle: string;
  emptyBody: string;
}

/** Title, sentence filters and one of the three gallery styles. */
export function BrowsePage(props: Props) {
  const filters = filtersFromSearch(props.search, props.lockedKind ?? null);
  const filtered = Object.keys(props.search).length > 0;
  return (
    <div className={cn("min-h-dvh overflow-x-clip", props.dark && "room")}>
      <PageTitle index={props.index} label={props.label} lines={props.lines} note={props.note} />
      <section className="mx-auto max-w-[110rem] px-5 sm:px-10">
        <div className="max-w-5xl md:ml-[9%]">
          <GalleryFilters
            search={props.search}
            onChange={props.onChange}
            {...(props.lockedKind ? { lockedKind: props.lockedKind } : {})}
          />
        </div>
        <div className="mt-16 md:mt-24">
          <Gallery
            filters={filters}
            layout={props.layout}
            empty={
              filtered ? (
                <div className="py-14 md:ml-[9%]">
                  <h2 className="font-display text-4xl italic">Nothing matches that.</h2>
                  <p className="mt-3 text-muted-foreground">Try another name, or fewer words.</p>
                </div>
              ) : (
                <EmptyNote title={props.emptyTitle}>{props.emptyBody}</EmptyNote>
              )
            }
          />
        </div>
      </section>
      <Colophon />
    </div>
  );
}
