import { cn } from "@/lib/utils";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

import { Magnetic } from "@/components/chrome/magnetic";
import { PersonAvatar } from "@/components/person-avatar";
import { ProfileDialog } from "@/components/profile-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";

const NAV = [
  { to: "/", label: "Home", note: "Where the photographs float" },
  { to: "/memories", label: "Explore Memories", note: "The whole collage, suspended" },
  { to: "/photos", label: "Photos", note: "The stills, printed large" },
  { to: "/videos", label: "Videos", note: "The ones with sound on" },
  { to: "/people", label: "Our People", note: "A wall of portraits" },
  { to: "/add", label: "Add a Memory", note: "Pin yours to the collection" },
] as const;

const RING_TEXT = "THE 2026 ARCHIVE · OUR YEAR, KEPT · ";

function RingText({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <path id={id} d="M50,50 m-40,0 a40,40 0 1,1 80,0 a40,40 0 1,1 -80,0" />
      </defs>
      <text className="fill-current font-mono text-[7.4px] tracking-[0.22em] uppercase">
        <textPath href={`#${id}`}>{RING_TEXT}</textPath>
      </text>
    </svg>
  );
}

function AccountLine({ onNavigate }: { onNavigate: () => void }) {
  const { ready, user, profile, isMember, signOut } = useAuth();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  if (!ready) return <span className="eyebrow text-paper/40">…</span>;
  if (!user) {
    return (
      <Link to="/auth" onClick={onNavigate} className="eyebrow text-paper/80 underline underline-offset-4 hover:text-paper">
        Sign in or join
      </Link>
    );
  }
  const name = profile?.name ?? "You";
  const linkClass = "eyebrow cursor-pointer text-paper/70 underline-offset-4 hover:text-paper hover:underline";
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <span className="flex items-center gap-2.5">
        <PersonAvatar name={name} url={profile?.avatarUrl ?? null} className="size-8 border-paper/40 text-xs" />
        <span className="font-display text-lg italic">{name}</span>
      </span>
      <button type="button" className={linkClass} onClick={() => setProfileOpen(true)}>
        Edit profile
      </button>
      <Link to="/people/$id" params={{ id: user.id }} onClick={onNavigate} className={linkClass}>
        My memories
      </Link>
      {!isMember ? (
        <Link to="/add" onClick={onNavigate} className={linkClass}>
          Enter invitation code
        </Link>
      ) : null}
      <button
        type="button"
        className={linkClass}
        onClick={() => {
          onNavigate();
          void signOut().then(() => navigate({ to: "/" }));
        }}
      >
        Sign out
      </button>
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
    </div>
  );
}

/** The site's only navigation: a floating emblem that opens a ring of destinations. */
export function ArchiveNav() {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // The wordmark steps aside once the page moves, so it never sits on top of what's being read.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const close = () => setOpen(false);
  const current = NAV.findIndex((item) => (item.to === "/" ? pathname === "/" : pathname.startsWith(item.to)));
  const shown = hovered ?? (current >= 0 ? current : null);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-start justify-between p-4 text-white mix-blend-difference sm:p-6">
        <Link
          to="/"
          className={cn(
            "block py-2 transition-opacity duration-500 focus-visible:pointer-events-auto focus-visible:opacity-100",
            scrolled ? "opacity-0" : "pointer-events-auto opacity-100",
          )}
          aria-label="The 2026 Archive, home"
        >
          <span className="eyebrow block">The 2026</span>
          <span className="eyebrow block">Archive</span>
        </Link>

        <Dialog open={open} onOpenChange={setOpen}>
          <Magnetic>
            <DialogTrigger
              aria-label="Open navigation"
              className="pointer-events-auto relative flex size-16 cursor-pointer items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-white sm:size-20"
            >
              <RingText id="emblem-ring" className="absolute inset-0 size-full animate-spin-slow" />
              <span className="font-display text-xl italic sm:text-2xl">26</span>
            </DialogTrigger>
          </Magnetic>
          <DialogContent
            data-lenis-prevent
            className="room top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto border-0 p-0 shadow-none duration-500 sm:rounded-none [&>button:last-child]:top-6 [&>button:last-child]:right-6 [&>button:last-child]:size-10 [&>button:last-child]:opacity-100 [&>button:last-child>svg]:size-6"
          >
            <DialogTitle className="sr-only">Navigation</DialogTitle>
            <DialogDescription className="sr-only">Choose where to go in The 2026 Archive.</DialogDescription>

            <div className="flex flex-1 flex-col justify-center px-6 pt-24 pb-8 sm:px-12 lg:flex-row lg:items-center lg:gap-16 lg:pt-10">
              {/* The ring: decorative on large screens, shows where a link leads */}
              <div className="relative mx-auto hidden aspect-square w-[min(34rem,42vw)] shrink-0 lg:block" aria-hidden="true">
                <RingText id="nav-ring" className="absolute inset-0 size-full animate-spin-slow text-paper/35" />
                <div className="absolute inset-[18%] rounded-full border border-paper/15" />
                <motion.div
                  className="absolute inset-0"
                  animate={{ rotate: (shown ?? 0) * 60 }}
                  transition={{ type: "spring", stiffness: 60, damping: 16 }}
                >
                  <span className="absolute top-[7%] left-1/2 size-3 -translate-x-1/2 rounded-full bg-primary" />
                </motion.div>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-8xl italic text-primary">
                    {String((shown ?? 0) + 1).padStart(2, "0")}
                  </span>
                  <span className="eyebrow mt-3 max-w-[12rem] text-paper/60">
                    {NAV[shown ?? 0]?.note}
                  </span>
                </div>
              </div>

              <nav aria-label="Main" className="min-w-0 lg:flex-1">
                <ul>
                  {NAV.map((item, index) => (
                    <motion.li
                      key={item.to}
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.12 + index * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className="border-b border-paper/12"
                      style={{ paddingLeft: `${(index % 3) * 6}%` }}
                    >
                      <Link
                        to={item.to}
                        onClick={close}
                        onPointerEnter={() => setHovered(index)}
                        onPointerLeave={() => setHovered(null)}
                        onFocus={() => setHovered(index)}
                        onBlur={() => setHovered(null)}
                        className="group grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-4 py-3 outline-hidden sm:py-4"
                        activeProps={{ "aria-current": "page" }}
                        activeOptions={{ exact: item.to === "/" }}
                      >
                        <span className="eyebrow text-paper/45">{String(index + 1).padStart(2, "0")}</span>
                        <span className="font-display text-[2.1rem] leading-none tracking-tight transition-all duration-300 group-hover:translate-x-3 group-hover:text-primary group-hover:italic group-focus-visible:translate-x-3 group-focus-visible:text-primary group-focus-visible:italic group-aria-[current=page]:italic sm:text-5xl xl:text-6xl">
                          {item.label}
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </nav>
            </div>

            <div className="grid gap-4 border-t border-paper/12 px-6 py-5 sm:px-12 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <AccountLine onNavigate={close} />
              <Link to="/recap" onClick={close} className="eyebrow text-paper/60 hover:text-paper">
                Our 2026 recap ↗
              </Link>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
