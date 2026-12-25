import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { VisibilityPicker } from "@/components/visibility-picker";
import { useAuth } from "@/hooks/use-auth";
import {
  favouritePeopleOptions,
  memoryAccessOptions,
  saveMemoryAccess,
  type MemoryAccess,
} from "@/lib/favourites";
import { allowedViewerIds, viewerSummary, type Visibility } from "@/lib/visibility";

const smallButton =
  "eyebrow inline-flex cursor-pointer items-center gap-1.5 border border-foreground/30 px-3 py-2 text-foreground transition-colors hover:border-foreground disabled:cursor-not-allowed disabled:opacity-50";

function AccessEditor({ memoryId, ownerId, access }: { memoryId: string; ownerId: string; access: MemoryAccess }) {
  const queryClient = useQueryClient();
  const favourites = useQuery(favouritePeopleOptions(ownerId));
  const [editing, setEditing] = useState(false);
  const [visibility, setVisibility] = useState<Visibility>(access.visibility);
  const [selected, setSelected] = useState<string[]>(access.viewerIds);
  const people = favourites.data ?? [];

  const save = useMutation({
    mutationFn: () =>
      saveMemoryAccess(
        memoryId,
        visibility,
        allowedViewerIds(
          selected,
          people.map((person) => person.id),
          ownerId,
        ),
      ),
    onSuccess: async () => {
      setEditing(false);
      toast.success("Updated who can see this memory.");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <section aria-label="Who can see this memory" className="room mt-6 border border-foreground/15 bg-transparent p-4 text-foreground">
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <VisibilityPicker
            visibility={visibility}
            selected={selected}
            favourites={people}
            loading={favourites.isPending}
            disabled={save.isPending}
            onVisibilityChange={setVisibility}
            onSelectedChange={setSelected}
          />
          <div className="mt-5 flex gap-2">
            <button
              type="submit"
              disabled={save.isPending || favourites.isPending}
              className={`${smallButton} border-primary bg-primary`}
            >
              {save.isPending ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className={smallButton}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="eyebrow text-muted-foreground">Who can see this</p>
          <p className="mt-3 text-sm leading-relaxed">
            {favourites.isPending
              ? "Checking…"
              : viewerSummary(
                  access.visibility,
                  people.filter((person) => access.viewerIds.includes(person.id)).map((person) => person.name),
                )}
          </p>
          <button
            type="button"
            onClick={() => {
              setVisibility(access.visibility);
              setSelected(access.viewerIds);
              setEditing(true);
            }}
            className={`${smallButton} mt-3`}
          >
            <Lock className="size-3.5" aria-hidden="true" />
            Change who can see it
          </button>
        </>
      )}
    </section>
  );
}

/** In the viewer: the owner can change who sees a memory; a chosen viewer is told it is private. */
export function MemoryAccessNote({ memoryId, ownerId }: { memoryId: string; ownerId: string }) {
  const { user } = useAuth();
  const access = useQuery(memoryAccessOptions(memoryId));
  if (!access.data) return null;
  if (user?.id === ownerId) return <AccessEditor memoryId={memoryId} ownerId={ownerId} access={access.data} />;
  if (access.data.visibility !== "private") return null;
  return (
    <p className="eyebrow mt-5 inline-flex items-center gap-2 text-paper/70">
      <Lock className="size-3.5" aria-hidden="true" />
      Shared privately with you
    </p>
  );
}
