import { initialsOf } from "@/lib/archive";
import { cn } from "@/lib/utils";

interface Props {
  name: string;
  url: string | null;
  className?: string;
}

/** A round portrait, or the person's initials set in the display serif. */
export function PersonAvatar({ name, url, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-ink/20 bg-secondary font-display text-sm italic text-ink",
        className,
      )}
    >
      {url ? (
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initialsOf(name)}</span>
      )}
    </span>
  );
}
