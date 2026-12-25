import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { EmptyNote } from "@/components/gallery";
import { PersonAvatar } from "@/components/person-avatar";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { plural } from "@/lib/archive";
import {
  contributorsOptions,
  favouritesOptions,
  statsOptions,
  type GalleryItem,
} from "@/lib/archive-data";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/recap")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(statsOptions()),
      context.queryClient.ensureQueryData(contributorsOptions()),
      context.queryClient.ensureQueryData(favouritesOptions()),
    ]);
  },
  head: () =>
    pageHead(
      "Our 2026 Recap",
      "The year in review: how many memories we kept, who added the most, and the pictures we kept coming back to.",
    ),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
  component: Recap,
});

const COLLAGE_SPANS = [
  "col-span-2 row-span-2 -rotate-1",
  "rotate-2",
  "-rotate-2",
  "row-span-2 rotate-1",
  "-rotate-1",
  "col-span-2 rotate-1",
  "rotate-2",
  "-rotate-2",
  "rotate-1",
];

function thumbOf(item: GalleryItem): string | null {
  return item.thumbUrl ?? (item.kind === "photo" ? item.url : null);
}

function Recap() {
  const { data: stats } = useSuspenseQuery(statsOptions());
  const { data: people } = useSuspenseQuery(contributorsOptions());
  const { data: favourites } = useSuspenseQuery(favouritesOptions());

  const top = people.filter((person) => person.memories > 0).slice(0, 5);

  return (
    <div>
      {/* Cover */}
      <header className="relative mx-auto max-w-7xl overflow-hidden px-5 pt-32 pb-10 sm:px-8 md:pt-36">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <p className="eyebrow text-primary">The annual · Year-end issue</p>
          <span />
        </div>
        <h1 className="mt-6 font-display text-[22vw] leading-[0.82] tracking-tighter text-ink md:text-[13rem]">
          20<em className="text-primary">26</em>
        </h1>
        <p className="mt-6 max-w-2xl font-display text-3xl leading-tight text-balance italic md:text-5xl">
          The year we'd happily do all over again.
        </p>
        <div className="rule-double mt-10" />
      </header>

      {/* Totals */}
      <section aria-label="Totals" className="mx-auto max-w-7xl px-5 sm:px-8">
        <dl className="grid grid-cols-1 divide-y divide-ink/15 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            { label: "Memories kept", value: stats.memories, note: "moments someone decided were worth saving" },
            { label: "Photographs", value: stats.photos, note: "posed, candid and gloriously blurry" },
            { label: "Videos", value: stats.videos, note: "best watched with the sound on" },
          ].map((total) => (
            <div key={total.label} className="py-8 sm:px-8 sm:first:pl-0">
              <dt className="eyebrow text-muted-foreground">{total.label}</dt>
              <dd className="mt-3 font-display text-7xl leading-none tabular-nums md:text-8xl">
                {total.value}
              </dd>
              <p className="mt-3 font-hand text-xl text-brown">{total.note}</p>
            </div>
          ))}
        </dl>
      </section>

      {stats.memories === 0 ? (
        <section className="mx-auto mt-16 max-w-7xl px-5 sm:px-8">
          <EmptyNote title="The recap writes itself as the year fills in.">
            Add a few memories and this page turns into your year-end issue.
          </EmptyNote>
        </section>
      ) : (
        <>
          {/* People and months */}
          <section className="mx-auto mt-20 max-w-3xl px-5 sm:px-8 md:ml-[14%]">
            <div>
              <p className="eyebrow text-primary">Most active</p>
              <h2 className="mt-4 font-display text-4xl md:text-5xl">
                The ones who <em>never missed a moment.</em>
              </h2>
              <ol className="mt-8">
                {top.map((person, index) => (
                  <li key={person.id} className="border-t border-ink/20">
                    <Link
                      to="/people/$id"
                      params={{ id: person.id }}
                      className="group grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-4 py-4"
                    >
                      <span className="font-display text-3xl text-primary italic tabular-nums">
                        {index + 1}
                      </span>
                      <PersonAvatar name={person.name} url={person.avatarUrl} className="size-11" />
                      <span className="truncate font-display text-2xl group-hover:italic">
                        {person.name}
                      </span>
                      <span className="eyebrow text-muted-foreground">
                        {plural(person.photos + person.videos, "item")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>

          </section>

          {/* Curated collage */}
          {favourites.length > 0 ? (
            <section className="mt-24 border-y border-ink/15 bg-secondary/50 py-16 md:py-24">
              <div className="mx-auto max-w-7xl px-5 sm:px-8">
                <p className="eyebrow text-primary">The contact sheet</p>
                <h2 className="mt-4 max-w-2xl font-display text-4xl md:text-5xl">
                  The pictures we <em>kept coming back to.</em>
                </h2>
                <div className="mt-12 grid auto-rows-[9rem] grid-cols-2 gap-4 sm:auto-rows-[12rem] md:grid-cols-4 md:gap-6">
                  {favourites.map((item, index) => {
                    const src = thumbOf(item);
                    return src ? (
                      <figure
                        key={item.mediaId}
                        className={cn(
                          "print pb-2 transition-transform duration-500 hover:rotate-0",
                          COLLAGE_SPANS[index % COLLAGE_SPANS.length],
                        )}
                      >
                        <img src={src} alt={item.title ?? item.caption ?? `Photo by ${item.contributorName}`} loading="lazy" className="size-full object-cover" />
                      </figure>
                    ) : null;
                  })}
                </div>
              </div>
            </section>
          ) : null}

        </>
      )}

      <section className="mx-auto mt-10 max-w-3xl px-5 text-center sm:px-8">
        <p className="font-display text-3xl leading-snug text-balance italic md:text-4xl">
          Here's to the people who made a desk job feel like this.
        </p>
        <p className="mt-4 font-hand text-2xl text-brown">— all of us, 2026</p>
      </section>
    </div>
  );
}
