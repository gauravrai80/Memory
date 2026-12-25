import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { CollageWall } from "@/components/galleries/collage-wall";
import { PhotoSpreads } from "@/components/galleries/photo-spreads";
import { VideoReel } from "@/components/galleries/video-reel";
import { SelectionBar, SelectionControls, SelectionProvider, useGallerySelection } from "@/components/gallery-selection";
import { Lightbox } from "@/components/lightbox";
import { Button } from "@/components/ui/button";
import { galleryOptions, type GalleryFilters } from "@/lib/archive-data";
import { cn } from "@/lib/utils";

interface Props {
  filters: GalleryFilters;
  /** A floating collage, flat editorial spreads, or a programme of screenings. */
  layout?: "collage" | "spreads" | "reel";
  empty?: ReactNode;
}

const LAYOUTS = { collage: CollageWall, spreads: PhotoSpreads, reel: VideoReel };

function Developing() {
  return (
    <div role="status" aria-label="Loading memories" className="py-24 text-center">
      <p className="font-display text-4xl italic">developing…</p>
      <div className="mx-auto mt-10 flex max-w-2xl items-end justify-center gap-5" aria-hidden="true">
        {["h-40 -rotate-3", "h-56 rotate-2", "h-32 -rotate-1", "h-48 rotate-3"].map((shape, i) => (
          <span
            key={shape}
            className={cn("w-1/5 animate-drift border border-foreground/15 bg-foreground/5", shape)}
            style={{ animationDelay: `${i * 0.6}s` }}
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl border border-dashed border-foreground/30 px-6 py-14 text-center">
      <p className="font-hand text-2xl text-brown">a blank page, for now</p>
      <h2 className="mt-2 font-display text-3xl italic">{title}</h2>
      <div className="mt-4 text-sm leading-relaxed text-muted-foreground">
        {children ?? "Be the first to pin something here."}
      </div>
      <Button asChild className="mt-6">
        <Link to="/add">Add a Memory</Link>
      </Button>
    </div>
  );
}

export function Gallery({ filters, layout = "collage", empty }: Props) {
  const query = useInfiniteQuery(galleryOptions(filters));
  const [openId, setOpenId] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const selection = useGallerySelection();

  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const canLoadMore = query.hasNextPage;
  const { fetchNextPage, isFetchingNextPage } = query;

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !canLoadMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [canLoadMore, fetchNextPage, isFetchingNextPage]);

  if (query.isPending) return <Developing />;

  if (query.isError) {
    return (
      <div className="mx-auto max-w-md border border-foreground/20 px-6 py-10 text-center" role="alert">
        <h2 className="font-display text-2xl italic">The album wouldn't open.</h2>
        <p className="mt-2 text-sm text-muted-foreground">{query.error.message}</p>
        <Button className="mt-5" variant="outline" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <>
        {empty ?? <EmptyNote title="Nothing here yet." />}
        <SelectionBar selection={selection} />
      </>
    );
  }

  const openIndex = openId ? items.findIndex((item) => item.mediaId === openId) : -1;
  const Layout = LAYOUTS[layout];

  return (
    <div>
      <SelectionControls selection={selection} items={items} />
      <SelectionProvider value={selection.value}>
        <Layout
          items={items}
          onOpen={(mediaId) => {
            const picked = selection.active ? items.find((item) => item.mediaId === mediaId) : undefined;
            if (picked) selection.value.toggle(picked);
            else setOpenId(mediaId);
          }}
        />
      </SelectionProvider>
      <SelectionBar selection={selection} />

      {canLoadMore ? (
        <div ref={sentinel} className="mt-16 flex justify-center">
          <Button variant="outline" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Developing more…" : "Load more memories"}
          </Button>
        </div>
      ) : null}

      {openIndex >= 0 ? (
        <Lightbox
          items={items}
          index={openIndex}
          onIndexChange={(next) => {
            const target = items[next];
            if (target) setOpenId(target.mediaId);
            if (canLoadMore && next >= items.length - 3 && !isFetchingNextPage) void fetchNextPage();
          }}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </div>
  );
}
