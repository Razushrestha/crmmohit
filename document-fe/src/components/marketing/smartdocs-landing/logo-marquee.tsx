"use client";

import { motion, useReducedMotion } from "framer-motion";

import { easeOut } from "./motion-variants";

const LOGOS = [
  "Clarity Co",
  "Apex Finance",
  "Blue Summit Group",
  "Clearpath Legal",
  "Meridian Partners",
  "Atlas Ventures",
  "Nova Consulting",
] as const;

export function LogoMarquee() {
  const reduceMotion = useReducedMotion() ?? false;
  const track = [...LOGOS, ...LOGOS];

  return (
    <section className="bg-white py-16 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.6, ease: easeOut }}
        className="mx-auto max-w-7xl px-6"
      >
        <p className="mb-6 text-center text-sm uppercase tracking-widest text-gray-500">
          Trusted by 500+ regulated teams worldwide
        </p>

        <div className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute left-0 top-0 z-10 h-full w-24 bg-gradient-to-r from-white to-transparent"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute right-0 top-0 z-10 h-full w-24 bg-gradient-to-l from-white to-transparent"
            aria-hidden
          />

          {reduceMotion ? (
            <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
              {LOGOS.map((name) => (
                <span
                  key={name}
                  className="rounded-lg px-4 py-2 text-base font-medium text-gray-400 transition-all duration-200 hover:scale-105 hover:bg-gray-100/60 hover:text-gray-800"
                >
                  {name}
                </span>
              ))}
            </div>
          ) : (
            <motion.div
              className="flex w-max gap-12 whitespace-nowrap will-change-transform"
              animate={{ x: ["0%", "-50%"] }}
              transition={{
                duration: 30,
                repeat: Infinity,
                ease: "linear",
              }}
            >
              {track.map((name, i) => (
                <span
                  key={`${name}-${i}`}
                  className="shrink-0 rounded-lg px-4 py-2 text-base font-medium text-gray-400 transition-all duration-200 hover:scale-105 hover:bg-gray-100/60 hover:text-gray-800"
                >
                  {name}
                </span>
              ))}
            </motion.div>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-gray-500">
          4.9/5 average rating • 10,000+ documents processed weekly • Used in 12+ countries
        </p>
      </motion.div>
    </section>
  );
}
