import { motion } from "framer-motion";

/** A charcoal sheet that lifts away each time a new page arrives. */
export function PageCurtain({ pathname }: { pathname: string }) {
  return (
    <motion.div
      key={pathname}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] origin-top bg-ink motion-reduce:hidden"
      initial={{ scaleY: 1 }}
      animate={{ scaleY: 0 }}
      transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
    />
  );
}
