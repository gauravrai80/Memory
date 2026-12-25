import { motion } from "framer-motion";
import type { ReactNode } from "react";

interface Props {
  index: string;
  label: string;
  /** Each entry is one line of the oversized headline. */
  lines: ReactNode[];
  note?: ReactNode;
  aside?: ReactNode;
}

/** An oversized, off-centre opening: each line rises from behind a mask, the note sits off to one side. */
export function PageTitle({ index, label, lines, note, aside }: Props) {
  return (
    <header className="relative mx-auto max-w-[110rem] px-5 pt-32 pb-10 sm:px-10 md:pt-40 md:pb-16">
      <p className="eyebrow flex items-center gap-4 text-primary">
        <span>{index}</span>
        <span className="h-px w-12 bg-current" aria-hidden="true" />
        <span>{label}</span>
      </p>
      <h1 className="mt-6 font-display text-[17vw] leading-[0.86] tracking-tighter md:text-[11.5vw] 2xl:text-[12rem]">
        {lines.map((line, i) => (
          <span key={i} className="-mb-[0.14em] block overflow-hidden pb-[0.26em]" style={{ paddingLeft: `${i * 9}%` }}>
            <motion.span
              className="block motion-reduce:transform-none!"
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              transition={{ duration: 1, delay: 0.45 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              {line}
            </motion.span>
          </span>
        ))}
      </h1>
      <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        {note ? (
          <p className="max-w-sm text-base leading-relaxed text-muted-foreground md:ml-[18%] md:text-lg">{note}</p>
        ) : (
          <span />
        )}
        {aside}
      </div>
    </header>
  );
}

/** A quiet sign-off at the foot of a page, in place of a footer. */
export function Colophon() {
  return (
    <p className="eyebrow mx-auto max-w-[110rem] px-5 pt-24 pb-10 text-muted-foreground sm:px-10">
      The 2026 Archive · Vol. 01 · kept by all of us
    </p>
  );
}
