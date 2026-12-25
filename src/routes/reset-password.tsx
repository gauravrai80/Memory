import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      ...pageHead("Choose a new password", "Set a new password for your account on The 2026 Archive.").meta,
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (fromLink && session)) setAllowed(true);
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      setAllowed((value) => value ?? (fromLink && current.session !== null));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setProblem(
        error.code === "weak_password"
          ? "Please choose a stronger password."
          : "We couldn't update your password. The link may have expired.",
      );
      return;
    }
    toast.success("Password updated.");
    await navigate({ to: "/" });
  };

  return (
    <div className="mx-auto max-w-md px-5 pt-32 pb-16 sm:px-8 md:pt-40">
      <p className="eyebrow text-primary">Account</p>
      <h1 className="mt-4 font-display text-5xl leading-tight">
        A new <em className="text-primary">password.</em>
      </h1>
      {allowed === false ? (
        <p className="mt-6 leading-relaxed text-muted-foreground" role="alert">
          This page only works from the reset link in your email. Request a new one from the sign-in
          page if yours has expired.
        </p>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="mt-8 grid gap-4 border border-ink/20 bg-card p-6 sm:p-8">
          <div className="grid gap-2">
            <Label htmlFor="new-password">New password</Label>
            <Input id="new-password" type="password" value={password} required minLength={8} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} className="h-11" />
          </div>
          {problem ? (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          ) : null}
          <Button type="submit" className="h-11" disabled={busy || allowed !== true}>
            {busy ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </div>
  );
}
