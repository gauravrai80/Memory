import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { EmptyNote, Gallery } from "@/components/gallery";
import { Colophon } from "@/components/page-title";
import { PersonAvatar } from "@/components/person-avatar";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { useAuth } from "@/hooks/use-auth";
import { plural } from "@/lib/archive";
import { NO_FILTERS, contributorsOptions, profileOptions } from "@/lib/archive-data";
import { pageHead } from "@/lib/head";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/people/$id")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.id)) throw notFound();
    const [profile] = await Promise.all([
      context.queryClient.ensureQueryData(profileOptions(params.id)),
      context.queryClient.ensureQueryData(contributorsOptions()),
    ]);
    if (!profile) throw notFound();
    return { name: profile.name };
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(
          `${loaderData.name}'s memories`,
          `Everything ${loaderData.name} has added to The 2026 Archive.`,
        )
      : { meta: [{ title: "Person not found · The 2026 Archive" }, { name: "robots", content: "noindex" }] },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
  component: PersonPage,
});

function PersonPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const { data: profile } = useSuspenseQuery(profileOptions(id));
  const { data: people } = useSuspenseQuery(contributorsOptions());
  if (!profile) return <RouteNotFound />;

  const stats = people.find((p) => p.id === id);
  const isMe = user?.id === id;

  return (
    <div className="room min-h-dvh overflow-x-clip">
      <header className="mx-auto max-w-[110rem] px-5 pt-32 pb-12 sm:px-10 md:pt-40">
        <Link to="/people" className="eyebrow text-primary hover:underline">
          ← Our People
        </Link>
        <div className="mt-8 grid gap-8 md:grid-cols-[auto_minmax(0,1fr)] md:items-end">
          <PersonAvatar
            name={profile.name}
            url={profile.avatarUrl}
            className="size-28 border-paper/30 bg-secondary text-5xl text-paper md:size-44 md:text-7xl"
          />
          <div className="min-w-0">
            <p className="eyebrow text-muted-foreground">{isMe ? "That's you" : "Contributor"}</p>
            <h1 className="mt-3 font-display text-[15vw] leading-[0.88] tracking-tighter break-words md:text-[9vw]">
              {profile.name}
            </h1>
            <p className="eyebrow mt-5 text-muted-foreground">
              {plural(stats?.photos ?? 0, "photo")} · {plural(stats?.videos ?? 0, "video")} ·{" "}
              {plural(stats?.memories ?? 0, "memory", "memories")}
            </p>
            {isMe ? (
              <p className="mt-4 max-w-md text-sm text-muted-foreground">
                These are yours. Open any of them to edit its details or remove it from the archive.
              </p>
            ) : null}
          </div>
        </div>
      </header>
      <section className="mx-auto mt-10 max-w-[110rem] px-5 sm:px-10">
        <Gallery
          filters={{ ...NO_FILTERS, person: id }}
          empty={
            <EmptyNote title={isMe ? "You haven't added anything yet." : "Nothing from them yet."}>
              {isMe ? "Your first memory is one upload away." : "Give them a nudge."}
            </EmptyNote>
          }
        />
      </section>
      <Colophon />
    </div>
  );
}
