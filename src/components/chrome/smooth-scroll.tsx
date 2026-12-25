import Lenis from "lenis";
import { useEffect } from "react";

import { useMotionOk } from "@/hooks/use-motion-ok";

/** Eased page scrolling. Off for reduced motion; areas marked data-lenis-prevent scroll natively. */
export function SmoothScroll() {
  const motionOk = useMotionOk();
  useEffect(() => {
    if (!motionOk) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.11 });
    return () => lenis.destroy();
  }, [motionOk]);
  return null;
}
