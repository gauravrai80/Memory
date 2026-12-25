import gsap from "gsap";
import { useEffect, useRef } from "react";

import { useFinePointer, useMotionOk } from "@/hooks/use-motion-ok";

/** A small ring that trails the pointer and opens up over anything interactive. */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();
  const motionOk = useMotionOk();
  const enabled = fine && motionOk;

  useEffect(() => {
    const node = ring.current;
    if (!enabled || !node) return;
    const moveX = gsap.quickTo(node, "x", { duration: 0.45, ease: "power3" });
    const moveY = gsap.quickTo(node, "y", { duration: 0.45, ease: "power3" });
    const onMove = (event: PointerEvent) => {
      moveX(event.clientX);
      moveY(event.clientY);
      const target = event.target instanceof Element ? event.target : null;
      const active = target?.closest("a, button, [data-cursor]") != null;
      gsap.to(node, { scale: active ? 2.4 : 1, opacity: 1, duration: 0.3, overwrite: "auto" });
    };
    const onLeave = () => {
      gsap.to(node, { opacity: 0, duration: 0.3 });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div
      ref={ring}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[70] -mt-3 -ml-3 size-6 rounded-full border border-white opacity-0 mix-blend-difference"
    />
  );
}
