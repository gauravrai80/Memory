import { Link, createFileRoute } from "@tanstack/react-router";

import { JoinGate } from "@/components/join-gate";
import { Colophon, PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UploadForm } from "@/components/upload-form";
import { useAuth } from "@/hooks/use-auth";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/add")({
  head: () =>
    pageHead(
      "Add a Memory",
      "Upload photos and videos from 2026, add a caption and a date, and pin them to the team archive.",
    ),
  component: AddPage,
});

function AddPage() {
  const { ready, user, isMember, loadingMembership } = useAuth();

  let body;
  if (!ready || loadingMembership) {
    body = (
      <div className="grid gap-8 lg:grid-cols-2" role="status" aria-label="Loading">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    );
  } else if (!user) {
    body = (
      <div className="mx-auto max-w-md border border-ink/20 bg-card p-7 text-center sm:p-9">
        <p className="eyebrow text-primary">Before you add</p>
        <h2 className="mt-3 font-display text-3xl leading-tight">Sign in so we know it's you.</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Anyone with the link can look around. Adding memories is for the team, so you'll need an
          account and the invitation code.
        </p>
        <Button asChild className="mt-6 h-11 w-full">
          <Link to="/auth" search={{ next: "/add" }}>
            Sign in or join
          </Link>
        </Button>
      </div>
    );
  } else if (!isMember) {
    body = <JoinGate />;
  } else {
    body = <UploadForm />;
  }

  return (
    <div className="min-h-dvh overflow-x-clip">
      <PageTitle
        index="06"
        label="Pin yours to the collection"
        lines={["Add a", <em key="m" className="text-primary">memory.</em>]}
        note="One photo or thirty, with a video or two thrown in. Captions are optional; the good ones usually write themselves."
      />
      <section className="mx-auto max-w-[110rem] px-5 sm:px-10">{body}</section>
      <Colophon />
    </div>
  );
}
