import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { oauth } from "@/integrations/oauth/index";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { next?: string } => {
    const next = search["next"];
    return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? { next } : {};
  },
  head: () =>
    pageHead("Sign in", "Sign in or join The 2026 Archive with your invitation code to add memories."),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot" | "sent";

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-[18px]!">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

const providerButton =
  "h-11 w-full gap-2.5 border border-[#747775] bg-white px-3 text-sm font-medium text-[#1F1F1F] hover:bg-white/80 hover:text-[#1F1F1F]";

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const { ready, user } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) router.history.replace(search.next ?? "/");
  }, [ready, user, router, search.next]);

  const signInWithGoogle = async () => {
    setProblem(null);
    const result = await oauth.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) setProblem("That sign-in didn't complete. Please try again.");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setProblem(
            error.code === "email_not_confirmed"
              ? "Please confirm your email first — the link is in your inbox."
              : "That email and password don't match.",
          );
        }
      } else if (mode === "signup") {
        const valid = await supabase.rpc("check_invite_code", { _code: code });
        if (valid.error) {
          setProblem("We couldn't check the invitation code just now. Please try again.");
          return;
        }
        if (!valid.data) {
          setProblem("That invitation code doesn't match. Check with whoever invited you.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim(), invite_code: code.trim() },
          },
        });
        if (error) {
          setProblem(
            error.code === "weak_password"
              ? "Please choose a stronger password."
              : "We couldn't create your account. Please try again.",
          );
        } else if (!data.session) {
          setMode("sent");
        } else {
          toast.success("Welcome to the archive.");
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) setProblem("We couldn't send the reset link. Please try again.");
        else toast.success("If that email has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-5 pt-32 pb-16 sm:px-8 md:grid-cols-2 md:pt-40">
      <div>
        <p className="eyebrow text-primary">Members' entrance</p>
        <h1 className="mt-5 font-display text-5xl leading-[1.02] text-balance md:text-6xl">
          {mode === "signup" ? (
            <>
              Join the <em className="text-primary">archive.</em>
            </>
          ) : (
            <>
              Welcome <em className="text-primary">back.</em>
            </>
          )}
        </h1>
        <p className="mt-5 max-w-sm leading-relaxed text-muted-foreground">
          Looking around needs no account. Adding photos, videos, likes and comments does, along
          with the invitation code the team shared with you.
        </p>
        <p className="mt-8 font-hand text-2xl text-brown">no code? ask the person who sent you the link.</p>
      </div>

      <div className="border border-ink/20 bg-card p-6 sm:p-8">
        {mode === "sent" ? (
          <div role="status">
            <h2 className="font-display text-3xl italic">Check your inbox.</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              We've sent a confirmation link to <strong className="text-ink">{email}</strong>. Open
              it to finish joining, then come back and add your first memory.
            </p>
            <Button variant="outline" className="mt-6" onClick={() => setMode("signin")}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <>
            {mode !== "forgot" ? (
              <div role="tablist" aria-label="Sign in or join" className="mb-6 grid grid-cols-2 border border-ink/20">
                {(["signin", "signup"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={mode === tab}
                    onClick={() => {
                      setMode(tab);
                      setProblem(null);
                    }}
                    className={cn(
                      "eyebrow cursor-pointer py-3 transition-colors",
                      mode === tab ? "bg-ink text-paper" : "text-ink/70 hover:text-ink",
                    )}
                  >
                    {tab === "signin" ? "Sign in" : "Join"}
                  </button>
                ))}
              </div>
            ) : (
              <h2 className="mb-6 font-display text-3xl italic">Reset your password</h2>
            )}

            <form onSubmit={(event) => void submit(event)} className="grid gap-4">
              {mode === "signup" ? (
                <div className="grid gap-2">
                  <Label htmlFor="auth-name">Your name</Label>
                  <Input id="auth-name" value={name} maxLength={60} required autoComplete="name" onChange={(e) => setName(e.target.value)} className="h-11" />
                </div>
              ) : null}
              <div className="grid gap-2">
                <Label htmlFor="auth-email">Email</Label>
                <Input id="auth-email" type="email" value={email} required autoComplete="email" onChange={(e) => setEmail(e.target.value)} className="h-11" />
              </div>
              {mode !== "forgot" ? (
                <div className="grid gap-2">
                  <Label htmlFor="auth-password">Password</Label>
                  <Input
                    id="auth-password"
                    type="password"
                    value={password}
                    required
                    minLength={8}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11"
                  />
                </div>
              ) : null}
              {mode === "signup" ? (
                <div className="grid gap-2">
                  <Label htmlFor="auth-code">Invitation code</Label>
                  <Input id="auth-code" value={code} required autoComplete="off" onChange={(e) => setCode(e.target.value)} className="h-11 font-mono tracking-widest uppercase" />
                </div>
              ) : null}

              {problem ? (
                <p role="alert" className="text-sm text-destructive">
                  {problem}
                </p>
              ) : null}

              <Button type="submit" className="mt-1 h-11" disabled={busy}>
                {busy
                  ? "One moment…"
                  : mode === "signin"
                    ? "Sign in"
                    : mode === "signup"
                      ? "Create my account"
                      : "Send reset link"}
              </Button>
            </form>

            <div className="mt-4 text-center">
              {mode === "signin" ? (
                <button type="button" onClick={() => setMode("forgot")} className="cursor-pointer text-sm text-muted-foreground underline underline-offset-4 hover:text-ink">
                  Forgot your password?
                </button>
              ) : null}
              {mode === "forgot" ? (
                <button type="button" onClick={() => setMode("signin")} className="cursor-pointer text-sm text-muted-foreground underline underline-offset-4 hover:text-ink">
                  Back to sign in
                </button>
              ) : null}
            </div>

            {mode !== "forgot" ? (
              <>
                <div className="my-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
                  <span className="h-px bg-ink/15" />
                  <span className="eyebrow text-muted-foreground">or</span>
                  <span className="h-px bg-ink/15" />
                </div>
                <div className="grid gap-3">
                  <Button type="button" variant="outline" className={providerButton} onClick={() => void signInWithGoogle()}>
                    <GoogleLogo />
                    Continue with Google
                  </Button>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Using Google? You'll be asked for the invitation code the first time you add a
                  memory.
                </p>
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
