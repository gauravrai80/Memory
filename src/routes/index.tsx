import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ClientOnly, Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { Magnetic } from "@/components/chrome/magnetic";
import { Lightbox } from "@/components/lightbox";
import { formatMemoryDate, plural } from "@/lib/archive";
import { NO_FILTERS, galleryOptions, statsOptions, type GalleryItem } from "@/lib/archive-data";
import { pageHead } from "@/lib/head";
import { SAMPLE_PRINTS, type ScenePrint } from "@/lib/samples";
import { seeded } from "@/lib/seed";

const HomeScene = lazy(() => import("@/components/scene/home-scene"));

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Some moments deserve to stay forever",
      "A collection of people, places, laughter and everything in between — our office's 2026, kept as a floating world of photographs.",
    ),
  component: Home,
});

type Mode = "checking" | "scene" | "still";

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function canRender3d(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if ((navigator.hardwareConcurrency || 4) <= 2) return false;
  const canvas = document.createElement("canvas");
  return (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) !== null;
}

function labelOf(item: GalleryItem): string {
  const about = item.title ?? item.caption ?? `From ${item.contributorName}`;
  return `${about} — ${formatMemoryDate(item.memoryDate, "short")}`;
}

/** The same photographs as a still, layered collage: for reduced motion and devices without 3D. */
function StillCollage({ prints, onOpen }: { prints: ScenePrint[]; onOpen: (print: ScenePrint) => void }) {
  const placed = useMemo(() => {
    const rnd = seeded(41);
    return prints.slice(0, 9).map((print, index) => {
      const angle = index * 2.39996;
      return {
        print,
        left: 50 + Math.cos(angle) * (24 + rnd() * 20),
        top: 50 + Math.sin(angle) * (22 + rnd() * 20),
        width: 15 + rnd() * 9,
        rotate: (rnd() - 0.5) * 22,
      };
    });
  }, [prints]);
  return (
    <div className="absolute inset-0 overflow-hidden">
      {placed.map(({ print, left, top, width, rotate }) => (
        <button
          key={print.id}
          type="button"
          onClick={() => onOpen(print)}
          aria-label={print.label}
          className="absolute cursor-pointer bg-paper p-1.5 pb-5 opacity-80 shadow-print transition-opacity hover:opacity-100 focus-visible:opacity-100"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: `max(${width}vw, 7rem)`,
            transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
          }}
        >
          <img src={print.src} alt="" className="w-full object-cover" style={{ aspectRatio: print.aspect }} />
        </button>
      ))}
      <div className="absolute inset-0 flex items-center px-6 sm:px-16">
        <div className="pointer-events-none max-w-3xl bg-ink/70 p-5 sm:p-8">
          <p className="eyebrow text-paper/70">The 2026 Archive</p>
          <p className="mt-4 font-display text-5xl leading-[0.98] sm:text-7xl">
            Some moments deserve to stay <em className="text-primary">forever.</em>
          </p>
        </div>
      </div>
    </div>
  );
}

function Home() {
  const navigate = useNavigate();
  const stats = useQuery({
    ...statsOptions(),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const gallery = useInfiniteQuery(galleryOptions(NO_FILTERS));
  const [mode, setMode] = useState<Mode>("checking");
  const [compact, setCompact] = useState(false);
  const [progress, setProgress] = useState({ settled: 0, total: 0 });
  const [entering, setEntering] = useState(false);
  const [hovered, setHovered] = useState<ScenePrint | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    setMode(canRender3d() ? "scene" : "still");
    const update = () => setCompact(window.innerWidth / window.innerHeight < 0.95);
    update();
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      document.body.style.cursor = "";
    };
  }, []);

  const items = useMemo(() => gallery.data?.pages[0]?.items ?? [], [gallery.data]);
  const prints = useMemo<ScenePrint[]>(() => {
    const real: ScenePrint[] = [];
    for (const item of items) {
      const src = item.thumbUrl ?? (item.kind === "photo" ? item.url : null);
      if (!src) continue;
      real.push({
        id: item.mediaId,
        src,
        aspect: item.width && item.height ? item.width / item.height : 4 / 5,
        label: labelOf(item),
        real: true,
      });
    }
    const samples = SAMPLE_PRINTS.map((sample) => ({
      ...sample,
      label: "A space waiting for your photograph — add a memory",
      real: false,
    }));
    return [...real.slice(0, 16), ...samples].slice(0, compact ? 12 : 22);
  }, [items, compact]);

  const onProgress = useCallback((settled: number, total: number) => setProgress({ settled, total }), []);
  const onEntered = useCallback(() => {
    void navigate({ to: "/memories" });
  }, [navigate]);
  const onOpen = useCallback(
    (print: ScenePrint) => {
      if (print.real) setOpenId(print.id);
      else void navigate({ to: "/add" });
    },
    [navigate],
  );
  const fallBack = useCallback(() => setMode("still"), []);

  const enter = () => {
    if (mode === "scene") setEntering(true);
    else void navigate({ to: "/memories" });
  };

  const sceneReady = mode === "still" || (mode === "scene" && !gallery.isPending && progress.total > 0 && progress.settled >= progress.total);
  const openIndex = openId ? items.findIndex((item) => item.mediaId === openId) : -1;
  const count = stats.data?.memories ?? 0;

  return (
    <div className="room fixed inset-0 overflow-hidden" data-scene-ready={sceneReady ? "" : undefined}>
      <h1 className="sr-only">The 2026 Archive. Some moments deserve to stay forever.</h1>

      {mode === "scene" && !gallery.isPending ? (
        <ClientOnly fallback={null}>
          <SceneBoundary onError={fallBack}>
            <Suspense fallback={null}>
              <div className="absolute inset-0">
                <HomeScene
                  prints={prints}
                  compact={compact}
                  entering={entering}
                  paused={openIndex >= 0}
                  onEntered={onEntered}
                  onOpen={onOpen}
                  onHover={setHovered}
                  onProgress={onProgress}
                />
              </div>
            </Suspense>
          </SceneBoundary>
        </ClientOnly>
      ) : null}
      {mode === "still" ? <StillCollage prints={prints} onOpen={onOpen} /> : null}

      {/* Soft vignette so the lettering at the edges stays readable */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-ink via-ink/60 to-transparent"
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 grid gap-6 p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="min-w-0">
          <p className="max-w-xs text-sm leading-relaxed text-paper/75 sm:max-w-sm sm:text-base">
            A collection of people, places, laughter and everything in between.
          </p>
          <p className="eyebrow mt-4 flex items-baseline gap-3 text-paper/60" aria-live="polite">
            <span className="font-display text-3xl tracking-normal text-paper normal-case tabular-nums">
              {String(count).padStart(3, "0")}
            </span>
            {plural(count, "memory", "memories").replace(/^\d+ /, "")} kept in 2026
          </p>
        </div>
        <Magnetic strength={0.25}>
          <button
            type="button"
            onClick={enter}
            disabled={entering}
            className="group pointer-events-auto flex cursor-pointer items-center gap-4 outline-hidden"
          >
            <span className="eyebrow border-b border-paper/50 pb-1.5 text-paper transition-colors group-hover:border-primary group-hover:text-primary group-focus-visible:text-primary">
              Enter the archive
            </span>
            <span className="flex size-14 items-center justify-center rounded-full border border-paper/50 text-paper transition-all duration-500 group-hover:rotate-45 group-hover:border-primary group-hover:bg-primary group-focus-visible:bg-primary sm:size-16">
              <ArrowUpRight className="size-5" aria-hidden="true" />
            </span>
          </button>
        </Magnetic>
      </div>

      <AnimatePresence>
        {hovered && !entering ? (
          <motion.p
            key={hovered.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="eyebrow pointer-events-none absolute top-24 left-1/2 max-w-[80vw] -translate-x-1/2 truncate bg-ink/70 px-3 py-2 text-paper"
          >
            {hovered.label}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <Link to="/memories" className="sr-only focus:not-sr-only focus:absolute focus:top-24 focus:left-6 focus:bg-paper focus:px-3 focus:py-2 focus:text-ink">
        Skip the scene and explore memories
      </Link>

      {/* Loading sequence */}
      <AnimatePresence>
        {!sceneReady ? (
          <motion.div
            key="loader"
            role="status"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-ink"
          >
            <p className="font-display text-4xl italic text-paper">developing…</p>
            <p className="eyebrow mt-5 text-paper/60 tabular-nums">
              {String(progress.settled).padStart(2, "0")} / {String(progress.total).padStart(2, "0")} prints
            </p>
            <div className="mt-5 h-px w-48 bg-paper/20">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${progress.total ? (progress.settled / progress.total) * 100 : 4}%` }}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Fade to black as the camera flies in; the next page opens in the same darkness */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-ink"
        initial={{ opacity: 0 }}
        animate={{ opacity: entering ? 1 : 0 }}
        transition={{ duration: entering ? 1.1 : 0.2, delay: entering ? 1.3 : 0 }}
      />

      {openIndex >= 0 ? (
        <Lightbox
          items={items}
          index={openIndex}
          onIndexChange={(next) => {
            const target = items[next];
            if (target) setOpenId(target.mediaId);
          }}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </div>
  );
}
