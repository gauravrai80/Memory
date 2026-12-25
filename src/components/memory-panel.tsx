import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { Heart, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DownloadButton } from "@/components/download-button";
import { MemoryAccessNote } from "@/components/memory-visibility";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { ARCHIVE_END, ARCHIVE_START, formatBytes, formatMemoryDate, isArchiveDate, plural } from "@/lib/archive";
import {
  commentsOptions,
  likesOptions,
  myCommentIdsOptions,
  type GalleryItem,
  type LikeState,
} from "@/lib/archive-data";
import { removeFiles } from "@/lib/upload";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full border border-paper/25 bg-transparent px-3 py-2.5 text-sm text-paper placeholder:text-paper/45 focus-visible:border-paper focus-visible:outline-hidden";
const smallButton =
  "eyebrow inline-flex cursor-pointer items-center gap-1.5 border border-paper/30 px-3 py-2 text-paper transition-colors hover:border-paper disabled:cursor-not-allowed disabled:opacity-50";

interface Props {
  item: GalleryItem;
  onClose: () => void;
}

function LikeButton({ memoryId }: { memoryId: string }) {
  const { user, isMember } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const options = likesOptions(memoryId, userId);
  const likes = useQuery(options);

  const toggle = useMutation({
    mutationFn: async (liked: boolean) => {
      if (!userId) return;
      const result = liked
        ? await supabase.from("likes").insert({ memory_id: memoryId })
        : await supabase.from("likes").delete().eq("memory_id", memoryId).eq("user_id", userId);
      if (result.error && result.error.code !== "23505") throw new Error("That like didn't save.");
    },
    onMutate: async (liked) => {
      await queryClient.cancelQueries({ queryKey: options.queryKey });
      const previous = queryClient.getQueryData(options.queryKey);
      const next: LikeState = {
        mine: liked,
        count: Math.max(0, (previous?.count ?? 0) + (liked ? 1 : -1)),
      };
      queryClient.setQueryData(options.queryKey, next);
      return { previous };
    },
    onError: (error, _liked, context) => {
      if (context?.previous) queryClient.setQueryData(options.queryKey, context.previous);
      toast.error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["likes", memoryId] }),
  });

  const mine = likes.data?.mine ?? false;
  const count = likes.data?.count ?? 0;

  return (
    <button
      type="button"
      aria-pressed={mine}
      aria-label={mine ? "Unlike this memory" : "Like this memory"}
      disabled={toggle.isPending}
      onClick={() => {
        if (!userId) {
          toast("Sign in to like memories.");
          return;
        }
        if (!isMember) {
          toast("Enter the invitation code on Add a Memory to join in.");
          return;
        }
        toggle.mutate(!mine);
      }}
      className={cn(smallButton, mine && "border-primary bg-primary hover:border-primary")}
    >
      <Heart className={cn("size-3.5", mine && "fill-current")} aria-hidden="true" />
      {plural(count, "like")}
    </button>
  );
}

function Comments({ memoryId }: { memoryId: string }) {
  const { user, isMember } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const comments = useQuery(commentsOptions(memoryId));
  const mine = useQuery(myCommentIdsOptions(memoryId, userId));
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["comments", memoryId] });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("add_comment", {
        _memory_id: memoryId,
        _body: body.trim(),
        _anonymous: anonymous,
      });
      if (error) throw new Error("Your comment didn't post. Please try again.");
    },
    onSuccess: () => {
      setBody("");
      return refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("delete_comment", { _comment_id: id });
      if (error || !data) throw new Error("That comment couldn't be removed.");
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (body.trim() !== "") add.mutate();
  };

  const list = comments.data ?? [];
  const mineIds = mine.data ?? [];

  return (
    <section aria-label="Comments" className="mt-8 border-t border-paper/15 pt-6">
      <h3 className="eyebrow text-paper/60">
        {comments.isPending ? "Comments" : plural(list.length, "comment")}
      </h3>

      {comments.isError ? (
        <p className="mt-4 text-sm text-paper/70" role="alert">
          The comments wouldn't load.
        </p>
      ) : null}

      <ul className="mt-4 space-y-5">
        {list.map((comment) => (
          <li key={comment.id}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
              <p className={cn("truncate font-display text-base", comment.anonymous && "italic text-paper/75")}>
                {comment.name}
              </p>
              <time className="eyebrow text-paper/45" dateTime={comment.createdAt}>
                {format(new Date(comment.createdAt), "d MMM · HH:mm")}
              </time>
            </div>
            <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-paper/85">{comment.body}</p>
            {mineIds.includes(comment.id) ? (
              <button
                type="button"
                onClick={() => remove.mutate(comment.id)}
                disabled={remove.isPending}
                className="eyebrow mt-2 cursor-pointer text-paper/55 underline-offset-4 hover:text-paper hover:underline"
              >
                Delete my comment
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {!comments.isPending && list.length === 0 ? (
        <p className="font-hand text-xl text-paper/60">No notes in the margin yet…</p>
      ) : null}

      {userId && isMember ? (
        <form onSubmit={submit} className="mt-6">
          <label htmlFor={`comment-${memoryId}`} className="sr-only">
            Write a comment
          </label>
          <textarea
            id={`comment-${memoryId}`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Say something about this one…"
            className={fieldClass}
          />
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <label className="flex min-w-0 items-center gap-2.5 text-sm text-paper/80">
              <Switch
                checked={anonymous}
                onCheckedChange={setAnonymous}
                className="shrink-0 data-[state=unchecked]:bg-paper/25"
              />
              <span className="truncate">Post anonymously</span>
            </label>
            <button
              type="submit"
              disabled={add.isPending || body.trim() === ""}
              className="eyebrow cursor-pointer bg-primary px-4 py-2.5 text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {add.isPending ? "Posting…" : "Post"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-6 text-sm text-paper/65">
          {userId ? (
            <>
              <Link to="/add" className="text-paper underline underline-offset-4">
                Enter the invitation code
              </Link>{" "}
              to leave a comment.
            </>
          ) : (
            <>
              <Link to="/auth" className="text-paper underline underline-offset-4">
                Sign in
              </Link>{" "}
              to like and comment.
            </>
          )}
        </p>
      )}
    </section>
  );
}

function OwnerTools({ item, onClose }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [title, setTitle] = useState(item.title ?? "");
  const [caption, setCaption] = useState(item.caption ?? "");
  const [date, setDate] = useState(item.memoryDate);

  const save = useMutation({
    mutationFn: async () => {
      if (!isArchiveDate(date)) throw new Error("Pick a date in 2026.");
      const { error } = await supabase
        .from("memories")
        .update({
          title: title.trim() || null,
          caption: caption.trim() || null,
          memory_date: date,
        })
        .eq("id", item.memoryId);
      if (error) throw new Error("Your changes didn't save.");
    },
    onSuccess: async () => {
      setEditing(false);
      toast.success("Memory updated.");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const media = await supabase
        .from("memory_media")
        .select("storage_path, thumb_path")
        .eq("memory_id", item.memoryId);
      if (media.error) throw new Error("This memory couldn't be removed.");
      const { error } = await supabase.from("memories").delete().eq("id", item.memoryId);
      if (error) throw new Error("This memory couldn't be removed.");
      const paths = media.data.flatMap((m) => (m.thumb_path ? [m.storage_path, m.thumb_path] : [m.storage_path]));
      await removeFiles(paths);
    },
    onSuccess: async () => {
      toast.success("Memory removed from the archive.");
      onClose();
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <section aria-label="Manage your memory" className="mt-6 border border-paper/15 p-4">
      <p className="eyebrow text-paper/55">Yours to manage</p>
      {editing ? (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="grid gap-1.5 text-xs text-paper/70">
            Title
            <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
          </label>
          <label className="grid gap-1.5 text-xs text-paper/70">
            Caption
            <textarea value={caption} maxLength={2000} rows={3} onChange={(e) => setCaption(e.target.value)} className={fieldClass} />
          </label>
          <label className="grid gap-1.5 text-xs text-paper/70">
            Date
            <input
              type="date"
              value={date}
              min={ARCHIVE_START}
              max={ARCHIVE_END}
              required
              onChange={(e) => setDate(e.target.value)}
              className={cn(fieldClass, "[color-scheme:dark]")}
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={save.isPending} className={cn(smallButton, "border-primary bg-primary")}>
              {save.isPending ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className={smallButton}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing(true)} className={smallButton}>
            <Pencil className="size-3.5" aria-hidden="true" />
            Edit details
          </button>
          <button type="button" onClick={() => setConfirming(true)} className={smallButton}>
            <Trash2 className="size-3.5" aria-hidden="true" />
            Delete
          </button>
        </div>
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-normal">
              Remove this memory?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Every photo and video you posted with it, along with its likes and comments, will be
              removed from the archive for everyone. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => remove.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {remove.isPending ? "Removing…" : "Remove memory"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/** Everything beside the picture in the viewer: the story, likes, comments and owner tools. */
export function MemoryPanel({ item, onClose }: Props) {
  const { user } = useAuth();
  const isOwner = user?.id === item.contributorId;

  return (
    <aside className="w-full shrink-0 border-t border-paper/15 px-5 pt-7 pb-12 sm:px-8 lg:h-dvh lg:w-[25rem] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:pt-16">
      <p className="eyebrow text-paper/60">{formatMemoryDate(item.memoryDate)}</p>
      {item.title ? (
        <h2 className="mt-3 font-display text-3xl leading-tight text-balance">{item.title}</h2>
      ) : null}
      {item.caption ? (
        <p className="mt-4 font-display text-lg leading-relaxed whitespace-pre-wrap text-paper/90 italic">
          {item.caption}
        </p>
      ) : null}
      {item.itemCaption ? (
        <p className="mt-4 font-hand text-2xl leading-snug text-paper/85">{item.itemCaption}</p>
      ) : null}
      <p className="mt-5 text-sm text-paper/70">
        Shared by{" "}
        <Link
          to="/people/$id"
          params={{ id: item.contributorId }}
          onClick={onClose}
          className="text-paper underline decoration-paper/40 underline-offset-4 hover:decoration-paper"
        >
          {item.contributorName}
        </Link>
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <LikeButton memoryId={item.memoryId} />
        <DownloadButton key={item.mediaId} item={item} look="panel" />
      </div>
      <p className="eyebrow mt-3 text-paper/45">
        Original {item.kind === "video" ? "video" : "photo"}
        {item.sizeBytes ? ` · ${formatBytes(item.sizeBytes)}` : ""}
      </p>

      <MemoryAccessNote memoryId={item.memoryId} ownerId={item.contributorId} />
      {isOwner ? <OwnerTools item={item} onClose={onClose} /> : null}
      <Comments memoryId={item.memoryId} />
    </aside>
  );
}
