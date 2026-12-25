import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-5 pt-40 pb-24 text-center" role="alert">
      <p className="eyebrow text-primary">A page got stuck together</p>
      <h1 className="mt-4 font-display text-4xl italic">This page didn't load.</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-5 pt-40 pb-24 text-center">
      <p className="eyebrow text-primary">Page missing</p>
      <h1 className="mt-4 font-display text-4xl italic">This page isn't in the archive.</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        It may have been removed, or the link is slightly off.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Back to the cover</Link>
      </Button>
    </div>
  );
}

export function RoutePending() {
  return (
    <div className="mx-auto max-w-7xl px-5 pt-40 pb-16 sm:px-8" role="status" aria-label="Loading">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-6 h-16 w-3/4 max-w-xl" />
      <Skeleton className="mt-4 h-5 w-1/2 max-w-md" />
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
        <Skeleton className="hidden h-64 lg:block" />
      </div>
    </div>
  );
}
