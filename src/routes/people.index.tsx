import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";

import { FavouriteHeart } from "@/components/favourite-heart";
import { EmptyNote } from "@/components/gallery";
import { Colophon, PageTitle } from "@/components/page-title";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { useMotionOk } from "@/hooks/use-motion-ok";
import { initialsOf, plural } from "@/lib/archive";
import { contributorPreviewsOptions, contributorsOptions, type Contributor, type GalleryItem } from "@/lib/archive-data";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/people/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(contributorsOptions()),
      context.queryClient.ensureQueryData(contributorPreviewsOptions()),
    ]);
  },
  head: () =>
    pageHead(
      "Our People",
      "A wall of portraits: everyone who added to The 2026 Archive, and the memories each of them shared.",
    ),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
  component: People,
});

/** Where each portrait hangs on a 12-track wall (6 on phones), and how tall it is cut. */
const HANGS = [
  { wide: "1 / span 5", narrow: "1 / span 5", drop: 0, shape: "aspect-[3/4]" },
  { wide: "8 / span 4", narrow: "2 / span 5", drop: 14, shape: "aspect-[4/5]" },
  { wide: "3 / span 4", narrow: "1 / span 4", drop: -4, shape: "aspect-square" },
  { wide: "8 / span 5", narrow: "2 / span 5", drop: 6, shape: "aspect-[3/4]" },
  { wide: "1 / span 4", narrow: "1 / span 5", drop: -8, shape: "aspect-[4/5]" },
  { wide: "6 / span 4", narrow: "3 / span 4", drop: 10, shape: "aspect-[5/6]" },
];
const TONES = ["bg-primary text-primary-foreground", "bg-olive text-paper", "bg-brown text-paper", "bg-ink text-paper"];

function Portrait({ person, index, previews }: { person: Contributor; index: number; previews: GalleryItem[] }) {
  const motionOk = useMotionOk();
  const hang = HANGS[index % HANGS.length] ?? HANGS[0];
  const photos = previews
    .map((item) => item.thumbUrl ?? (item.kind === "photo" ? item.url : null))
    .filter((src): src is string => src !== null);
  const face = person.avatarUrl ?? photos[0] ?? null;
  const extras = (person.avatarUrl ? photos : photos.slice(1)).slice(0, 2);
  const columns: Record<string, string | undefined> = { "--wide": hang?.wide, "--narrow": hang?.narrow };

  return (
    <motion.li
      className="relative [grid-column:var(--narrow)] md:[grid-column:var(--wide)]"
      style={{ marginTop: `${hang?.drop ?? 0}vw`, ...columns }}
      initial={motionOk ? { opacity: 0, y: 100 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
    >
      <Link
        to="/people/$id"
        params={{ id: person.id }}
        data-cursor
        className="group relative block outline-hidden"
        aria-label={`${person.name}: ${plural(person.photos, "photo")}, ${plural(person.videos, "video")}`}
      >
        <div
          className={cn(
            "relative overflow-hidden group-focus-visible:ring-2 group-focus-visible:ring-primary",
            hang?.shape,
            TONES[index % TONES.length],
          )}
        >
          {face ? (
            <img
              src={face}
              alt=""
              loading="lazy"
              className="size-full object-cover grayscale transition-all duration-[1400ms] ease-out group-hover:scale-110 group-hover:grayscale-0 group-focus-visible:grayscale-0"
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center font-display text-[9rem] italic opacity-90 transition-transform duration-[1400ms] group-hover:scale-110 md:text-[14vw]">
              {initialsOf(person.name)}
            </span>
          )}
          <span className="eyebrow absolute top-3 left-3 bg-background px-2 py-1 text-foreground">
            N° {String(index + 1).padStart(2, "0")}
          </span>
        </div>

        {/* Two of their pictures slide out from behind the portrait */}
        {extras.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            loading="lazy"
            className={cn(
              "pointer-events-none absolute w-1/3 border-4 border-paper object-cover opacity-0 shadow-print transition-all duration-700 ease-out group-hover:opacity-100 group-focus-visible:opacity-100",
              i === 0
                ? "top-[12%] -right-[8%] aspect-[4/5] rotate-0 group-hover:translate-x-4 group-hover:rotate-6"
                : "bottom-[22%] -left-[8%] aspect-square group-hover:-translate-x-4 group-hover:-rotate-6",
            )}
          />
        ))}

        <h2 className="mt-4 font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[0.98] tracking-tight break-words text-foreground transition-all duration-500 group-hover:text-primary group-hover:italic">
          <span>{person.name}</span>
        </h2>
        <p className="eyebrow mt-3 text-muted-foreground">
          {plural(person.photos, "photo")} · {plural(person.videos, "video")} · see the collection ↗
        </p>
      </Link>
      {/* Outside the link, so tapping the heart never opens the collection */}
      <FavouriteHeart
        person={{ id: person.id, name: person.name, avatarUrl: person.avatarUrl }}
        className="absolute top-3 right-3 z-10"
      />
    </motion.li>
  );
}

function People() {
  const { data: people } = useSuspenseQuery(contributorsOptions());
  const { data: previews } = useSuspenseQuery(contributorPreviewsOptions());

  return (
    <div className="min-h-dvh overflow-x-clip">
      <PageTitle
        index="05"
        label="A wall of portraits"
        lines={["Our", <em key="p" className="text-primary">people.</em>]}
        note="The ones behind the camera, in front of it, and occasionally photobombing it."
        aside={<p className="eyebrow text-muted-foreground">{plural(people.length, "person", "people")} so far</p>}
      />
      <section className="mx-auto max-w-[110rem] px-5 sm:px-10">
        {people.length === 0 ? (
          <EmptyNote title="The wall is bare.">
            The first person to join gets the first portrait.
          </EmptyNote>
        ) : (
          <ol className="grid grid-cols-6 items-start gap-x-4 gap-y-20 md:grid-cols-12 md:gap-x-10 md:gap-y-[8vw]">
            {people.map((person, index) => (
              <Portrait key={person.id} person={person} index={index} previews={previews[person.id] ?? []} />
            ))}
          </ol>
        )}
      </section>
      <Colophon />
    </div>
  );
}
