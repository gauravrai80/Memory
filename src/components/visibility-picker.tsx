import { Link } from "@tanstack/react-router";
import { Check, Globe, Heart, Lock } from "lucide-react";
import { useId } from "react";

import { PersonAvatar } from "@/components/person-avatar";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { FavouritePerson } from "@/lib/favourites";
import { cn } from "@/lib/utils";
import { isVisibility, viewerSummary, type Visibility } from "@/lib/visibility";

const OPTIONS: { value: Visibility; label: string; note: string }[] = [
  { value: "public", label: "Everyone", note: "It appears in the galleries for anyone who visits the archive." },
  {
    value: "private",
    label: "Only selected favourite people",
    note: "Just you, plus the favourite people you tick below.",
  },
];

interface Props {
  visibility: Visibility;
  selected: string[];
  favourites: FavouritePerson[];
  loading: boolean;
  disabled?: boolean;
  onVisibilityChange: (next: Visibility) => void;
  onSelectedChange: (next: string[]) => void;
}

/** "Who can see this memory?": everyone, or a hand-picked few of your favourite people. */
export function VisibilityPicker({
  visibility,
  selected,
  favourites,
  loading,
  disabled = false,
  onVisibilityChange,
  onSelectedChange,
}: Props) {
  const id = useId();
  const chosen = favourites.filter((person) => selected.includes(person.id));
  const SummaryIcon = visibility === "public" ? Globe : Lock;

  const toggle = (personId: string) => {
    onSelectedChange(
      selected.includes(personId) ? selected.filter((other) => other !== personId) : [...selected, personId],
    );
  };

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="eyebrow text-primary">Who can see this memory?</legend>
      <RadioGroup
        value={visibility}
        disabled={disabled}
        aria-label="Who can see this memory?"
        onValueChange={(value) => {
          if (isVisibility(value)) onVisibilityChange(value);
        }}
        className="mt-5 gap-4"
      >
        {OPTIONS.map((option) => (
          <div key={option.value} className="flex items-start gap-3">
            <RadioGroupItem
              id={`${id}-${option.value}`}
              value={option.value}
              aria-describedby={`${id}-${option.value}-note`}
              className="mt-1.5 shrink-0"
            />
            <div className="min-w-0">
              <label htmlFor={`${id}-${option.value}`} className="block cursor-pointer font-display text-xl leading-snug">
                {option.label}
              </label>
              <p id={`${id}-${option.value}-note`} className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {option.note}
              </p>
            </div>
          </div>
        ))}
      </RadioGroup>

      {visibility === "private" ? (
        <div className="mt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Finding your favourite people…</p>
          ) : favourites.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              You haven't chosen any favourite people yet. Tap the heart on someone's portrait in{" "}
              <Link to="/people" className="text-foreground underline underline-offset-4">
                Our People
              </Link>{" "}
              and they will appear here.
            </p>
          ) : (
            <div role="group" aria-label="Favourite people who can see this memory" className="flex flex-wrap gap-2.5">
              {favourites.map((person) => {
                const on = selected.includes(person.id);
                return (
                  <button
                    key={person.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(person.id)}
                    className={cn(
                      "inline-flex max-w-full cursor-pointer items-center gap-2.5 border py-1.5 pr-3 pl-1.5 text-sm outline-hidden transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50",
                      on
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-foreground/30 text-foreground/75 hover:border-foreground",
                    )}
                  >
                    <PersonAvatar name={person.name} url={person.avatarUrl} className="size-8 text-xs" />
                    <Heart aria-hidden="true" className="size-3.5 shrink-0 fill-primary text-primary" />
                    <span className="truncate">{person.name}</span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center border transition-colors",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/40",
                      )}
                    >
                      {on ? <Check className="size-3" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      <p aria-live="polite" className="mt-6 flex items-start gap-2 text-sm leading-relaxed">
        <SummaryIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          {viewerSummary(
            visibility,
            chosen.map((person) => person.name),
          )}
        </span>
      </p>
    </fieldset>
  );
}
