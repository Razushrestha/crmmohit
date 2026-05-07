"use client";

import { motion } from "framer-motion";

export function AnimatedGradientBg() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#f8f9fc]">
      {/* Top-left: cool off-white / pale blue */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_0%_0%,rgba(239,246,255,0.95),transparent_55%)]" />
      {/* Center / bottom-right: soft lavender–pink wash */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_70%_at_70%_85%,rgba(237,233,254,0.75),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_40%,rgba(250,245,255,0.5),transparent_60%)]" />
      <motion.div
        className="absolute -top-[20%] right-[-5%] size-[min(92vw,760px)] rounded-full bg-gradient-to-br from-violet-400/30 via-fuchsia-400/20 to-transparent blur-3xl"
        animate={{
          x: [0, 20, 0],
          y: [0, 16, 0],
          scale: [1, 1.05, 1],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-[-18%] left-[-12%] size-[min(88vw,680px)] rounded-full bg-gradient-to-tr from-sky-300/25 via-indigo-200/20 to-fuchsia-200/15 blur-3xl"
        animate={{
          x: [0, -18, 0],
          y: [0, -12, 0],
          scale: [1, 1.04, 1],
        }}
        transition={{
          duration: 24,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
    </div>
  );
}
