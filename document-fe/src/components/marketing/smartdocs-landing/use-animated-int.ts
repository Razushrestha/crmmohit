"use client";

import { animate, useInView } from "framer-motion";
import * as React from "react";

export function useAnimatedInt(value: number, options?: { duration?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const [display, setDisplay] = React.useState(0);

  React.useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, {
      duration: options?.duration ?? 1.15,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, value, options?.duration]);

  return { ref, display };
}
