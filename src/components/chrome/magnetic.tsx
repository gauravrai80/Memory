import gsap from "gsap";
import { useEffect, useRef, type ReactNode } from "react";

import { useFinePointer, useMotionOk } from "@/hooks/use-motion-ok";

/** Pulls its child a little toward the pointer while hovered. */
export function Magnetic({ children, strength = 0.35 }: { children: ReactNode; strength?: number }) {
  const wrap = useRef<HTMLSpanElement>(null);
  const fine = useFinePointer();
  const motionOk = useMotionOk();
  const enabled = fine && motionOk;

  useEffect(() => {
    const node = wrap.current;
    if (!enabled || !node) return;
    const moveX = gsap.quickTo(node, "x", { duration: 0.5, ease: "elastic.out(1, 0.5)" });
    const moveY = gsap.quickTo(node, "y", { duration: 0.5, ease: "elastic.out(1, 0.5)" });
    const onMove = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      moveX((event.clientX - (box.left + box.width / 2)) * strength);
      moveY((event.clientY - (box.top + box.height / 2)) * strength);
    };
    const onLeave = () => {
      moveX(0);
      moveY(0);
    };
    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerleave", onLeave);
    return () => {
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerleave", onLeave);
    };
  }, [enabled, strength]);

  return (
    <span ref={wrap} className="inline-block">
      {children}
    </span>
  );
}
