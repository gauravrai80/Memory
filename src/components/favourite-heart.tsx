import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/hooks/use-auth";
import { useMotionOk } from "@/hooks/use-motion-ok";
import { favouritePeopleOptions, setFavourite, type FavouritePerson } from "@/lib/favourites";
import { cn } from "@/lib/utils";

/** A heart that marks one person as a favourite of the signed-in member. Never shown on your own portrait. */
export function FavouriteHeart({ person, className }: { person: FavouritePerson; className?: string }) {
  const { user, isMember } = useAuth();
  const queryClient = useQueryClient();
  const motionOk = useMotionOk();
  const [justChosen, setJustChosen] = useState(false);
  const userId = user?.id ?? null;
  const options = favouritePeopleOptions(userId);
  const favourites = useQuery(options);
  const isFavourite = favourites.data?.some((f) => f.id === person.id) ?? false;

  const toggle = useMutation({
    mutationFn: async (next: boolean) => {
      if (!userId) throw new Error("Sign in to choose your favourite people.");
      await setFavourite(userId, person.id, next);
    },
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: options.queryKey });
      const previous = queryClient.getQueryData(options.queryKey);
      queryClient.setQueryData(options.queryKey, (current) => {
        const others = (current ?? []).filter((f) => f.id !== person.id);
        return next ? [...others, person] : others;
      });
      return { previous };
    },
    onError: (error, _next, context) => {
      queryClient.setQueryData(options.queryKey, context?.previous);
      toast.error(error.message);
    },
    onSuccess: (_data, next) => {
      toast.success(
        next ? `${person.name} is now one of your favourite people.` : `${person.name} is no longer a favourite.`,
      );
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: options.queryKey });
      await queryClient.invalidateQueries({ queryKey: ["memory-access"] });
    },
  });

  if (userId === person.id) return null;

  const onClick = () => {
    if (!user) {
      toast("Sign in to choose your favourite people.");
      return;
    }
    if (!isMember) {
      toast("Join the archive with the invitation code to choose favourite people.");
      return;
    }
    setJustChosen(!isFavourite);
    toggle.mutate(!isFavourite);
  };

  return (
    <button
      type="button"
      data-cursor
      aria-pressed={isFavourite}
      aria-label={
        isFavourite ? `Remove ${person.name} from your favourite people` : `Add ${person.name} to your favourite people`
      }
      disabled={toggle.isPending}
      onClick={onClick}
      className={cn(
        "flex size-11 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-print outline-hidden transition-all duration-300 hover:scale-110 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary",
        className,
      )}
    >
      <motion.span
        key={isFavourite ? "on" : "off"}
        className="flex"
        initial={motionOk && justChosen && isFavourite ? { scale: 0.3 } : false}
        animate={motionOk && justChosen && isFavourite ? { scale: [0.3, 1.45, 1] } : { scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      >
        <Heart
          aria-hidden="true"
          className={cn("size-5 transition-colors duration-300", isFavourite && "fill-primary text-primary")}
        />
      </motion.span>
    </button>
  );
}
