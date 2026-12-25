import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MediaKind } from "@/lib/archive";
import { NO_FILTERS, contributorsOptions, type GalleryFilters } from "@/lib/archive-data";
import { cn } from "@/lib/utils";

export interface GallerySearch {
  type?: MediaKind;
  person?: string;
  q?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads gallery filters from the URL, dropping anything that isn't valid. */
export function parseGallerySearch(search: Record<string, unknown>): GallerySearch {
  const result: GallerySearch = {};
  const type = search["type"];
  if (type === "photo" || type === "video") result.type = type;
  const person = search["person"];
  if (typeof person === "string" && UUID.test(person)) result.person = person;
  const q = search["q"];
  if (typeof q === "string" && q.trim() !== "") result.q = q.slice(0, 80);
  if (typeof q === "number") result.q = String(q);
  return result;
}

export function filtersFromSearch(search: GallerySearch, lockedKind: MediaKind | null): GalleryFilters {
  return {
    ...NO_FILTERS,
    kind: lockedKind ?? search.type ?? null,
    person: search.person ?? null,
    q: search.q ?? "",
  };
}

interface Props {
  search: GallerySearch;
  onChange: (next: GallerySearch) => void;
  /** Set on pages that only ever show one kind. */
  lockedKind?: MediaKind;
}

const ALL = "all";
const TYPES: { value: MediaKind | null; label: string }[] = [
  { value: null, label: "everything" },
  { value: "photo", label: "photos" },
  { value: "video", label: "videos" },
];

function withoutKey(search: GallerySearch, key: keyof GallerySearch): GallerySearch {
  const next = { ...search };
  delete next[key];
  return next;
}

/** The filters, written as one sentence you can edit. */
export function GalleryFilters({ search, onChange, lockedKind }: Props) {
  const people = useQuery(contributorsOptions());
  const [text, setText] = useState(search.q ?? "");

  useEffect(() => {
    setText(search.q ?? "");
  }, [search.q]);

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === (search.q ?? "")) return;
    const timer = window.setTimeout(() => {
      onChange(trimmed ? { ...search, q: trimmed } : withoutKey(search, "q"));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [text, search, onChange]);

  const active = Object.keys(search).length > 0;

  return (
    <div className="font-display text-2xl leading-[1.7] sm:text-3xl md:text-4xl md:leading-[1.6]">
      <span className="text-muted-foreground">Show me </span>
      {lockedKind ? (
        <span className="italic">{lockedKind === "photo" ? "photos" : "videos"}</span>
      ) : (
        <span role="group" aria-label="Show">
          {TYPES.map((option, index) => {
            const selected = (search.type ?? null) === option.value;
            return (
              <span key={option.label}>
                {index > 0 ? <span className="text-muted-foreground"> / </span> : null}
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onChange(option.value ? { ...search, type: option.value } : withoutKey(search, "type"))
                  }
                  className={cn(
                    "cursor-pointer underline-offset-8 outline-hidden transition-colors hover:text-primary focus-visible:text-primary",
                    selected ? "text-primary italic underline decoration-1" : "text-foreground/45",
                  )}
                >
                  {option.label}
                </button>
              </span>
            );
          })}
        </span>
      )}
      <span className="text-muted-foreground"> from </span>
      <Select
        value={search.person ?? ALL}
        onValueChange={(value) =>
          onChange(value === ALL ? withoutKey(search, "person") : { ...search, person: value })
        }
      >
        <SelectTrigger
          aria-label="Contributor"
          className="inline-flex h-auto w-auto max-w-full gap-2 rounded-none border-0 border-b border-foreground/40 bg-transparent p-0 pb-0.5 align-baseline font-display text-[length:inherit] italic text-primary shadow-none focus:ring-0 focus-visible:border-primary [&>svg]:size-5 [&>svg]:opacity-70"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>anyone</SelectItem>
          {(people.data ?? [])
            .filter((person) => person.memories > 0 || person.id === search.person)
            .map((person) => (
            <SelectItem key={person.id} value={person.id}>
              {person.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-muted-foreground">, matching </span>
      <span className="relative inline-block align-baseline">
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="a caption, name or date"
          aria-label="Search memories"
          className="w-[13ch] max-w-full border-0 border-b border-foreground/40 bg-transparent pb-0.5 font-display italic text-primary outline-hidden placeholder:text-foreground/35 focus-visible:border-primary sm:w-[16ch]"
        />
      </span>
      <span className="text-muted-foreground">.</span>
      {active ? (
        <button
          type="button"
          onClick={() => onChange({})}
          className="eyebrow ml-4 inline-flex cursor-pointer items-center gap-1.5 align-middle text-muted-foreground hover:text-primary"
        >
          <X className="size-3.5" aria-hidden="true" />
          Start over
        </button>
      ) : null}
    </div>
  );
}
