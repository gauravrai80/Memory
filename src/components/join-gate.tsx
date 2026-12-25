import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

/** Asks a signed-in person for the shared invitation code, then makes them a member. */
export function JoinGate() {
  const { refresh } = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (code.trim() === "") return;
    setBusy(true);
    setWrong(false);
    const { data, error } = await supabase.rpc("join_archive", { _code: code });
    setBusy(false);
    if (error) {
      toast.error("We couldn't check that code just now. Please try again.");
      return;
    }
    if (!data) {
      setWrong(true);
      return;
    }
    toast.success("You're in. Welcome to the archive.");
    await refresh();
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="mx-auto max-w-md border border-ink/20 bg-card p-7 sm:p-9">
      <p className="eyebrow text-primary">Members only</p>
      <h2 className="mt-3 font-display text-3xl leading-tight">One small thing first.</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Adding memories, likes and comments is for the team. Enter the invitation code that was
        shared with you and you're in for good.
      </p>
      <div className="mt-6 grid gap-2">
        <Label htmlFor="invite-code">Invitation code</Label>
        <Input
          id="invite-code"
          value={code}
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={wrong}
          aria-describedby={wrong ? "invite-code-error" : undefined}
          onChange={(event) => {
            setCode(event.target.value);
            setWrong(false);
          }}
          className="h-11 font-mono tracking-widest uppercase"
        />
        {wrong ? (
          <p id="invite-code-error" role="alert" className="text-sm text-destructive">
            That code doesn't match. Check with whoever invited you.
          </p>
        ) : null}
      </div>
      <Button type="submit" className="mt-6 h-11 w-full" disabled={busy || code.trim() === ""}>
        {busy ? "Checking…" : "Join the archive"}
      </Button>
    </form>
  );
}
