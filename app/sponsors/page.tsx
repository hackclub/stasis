"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import PageBorder from "../components/PageBorder";
import { NoiseOverlay } from "../components/NoiseOverlay";

type Sponsor = {
  name: string;
  src: string;
  href: string;
  /** Tailwind size classes, responsive. Tune per-logo for optical balance. */
  sizeClass: string;
  blurb?: string;
};

const SPONSORS: readonly Sponsor[] = [
  {
    name: "Alpha School",
    src: "/alphaschool-logo.svg",
    href: "https://alpha.school/",
    sizeClass: "h-16 md:h-24 w-auto",
    blurb:
      "Alpha School is an AI-powered private K-12 network where students master core academics in just 2 hours a day using personalized learning paths and spend afternoons on life skills and entrepreneurial passion projects.",
  },
  {
    name: "021",
    src: "/021-logo.svg",
    href: "https://www.021.vc/",
    sizeClass: "h-14 md:h-20 w-auto",
  },
  {
    name: "Arena Hall",
    src: "/arenahall.png",
    href: "https://www.arenahall.com/",
    sizeClass: "w-48 md:w-64 h-auto",
    blurb:
      "Arena Hall, where Stasis is hosted, was founded in Austin, TX to find, convene, and serve purpose-driven individuals building the future. Its members are creating solutions to society's biggest challenges in energy, education, space, and infrastructure.",
  },
] as const;

const SCRAMBLE_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*";

function ScrambleText({
  text,
  active,
  duration = 0.5,
  staggerMax = 0.25,
  delayMax = 0.1,
}: Readonly<{
  text: string;
  active: boolean;
  duration?: number;
  staggerMax?: number;
  delayMax?: number;
}>) {
  const [display, setDisplay] = useState(text);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      setDisplay(text);
      return;
    }

    const chars = text.split("");
    const lockTimes = chars.map((c, i) =>
      /[^\w]/.test(c) || c === " "
        ? 0
        : (Math.random() * delayMax + (i / chars.length) * staggerMax) * 1000,
    );
    const start = performance.now();
    const totalMs = duration * 1000;

    const tick = () => {
      const elapsed = performance.now() - start;
      const next = chars.map((c, i) => {
        if (c === " " || /[^\w]/.test(c)) return c;
        if (elapsed >= lockTimes[i]) return c;
        return SCRAMBLE_CHARSET[Math.floor(Math.random() * SCRAMBLE_CHARSET.length)];
      });
      setDisplay(next.join(""));

      if (elapsed < totalMs) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(text);
      }
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [active, text, duration, staggerMax, delayMax]);

  return <>{display}</>;
}

function SponsorCard({ sponsor }: Readonly<{ sponsor: Sponsor }>) {
  const [hovered, setHovered] = useState(false);
  return (
    <li>
      <a
        href={sponsor.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={sponsor.name}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="group relative block bg-cream-100/60 border border-cream-400 p-8 md:p-12 h-44 md:h-56 overflow-hidden transition-colors hover:bg-cream-100 hover:border-[#d95d39]"
      >
        <div
          className={`flex items-center justify-center h-full w-full transition duration-300 ${sponsor.blurb ? "group-hover:blur-md group-hover:opacity-40" : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- plain <img> so per-sponsor height classes drive sizing dynamically */}
          <img
            src={sponsor.src}
            alt={sponsor.name}
            className={`${sponsor.sizeClass} select-none`}
          />
        </div>
        {sponsor.blurb && (
          <p className="absolute inset-0 flex items-center m-0 px-6 md:px-8 text-sm leading-relaxed text-brown-800 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <ScrambleText text={sponsor.blurb} active={hovered} />
          </p>
        )}
      </a>
    </li>
  );
}

function SponsorsContent() {
  const [footerHeight, setFooterHeight] = useState(0);

  return (
    <div className="bg-[linear-gradient(#DAD2BF99,#DAD2BF99),url(/noise-smooth.png)] font-mono text-brown-800 bg-container overflow-x-hidden">
      <style jsx>{`
        .bg-container::before {
          content: "";
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: linear-gradient(#dad2bf99, #dad2bf99), url(/noise-smooth.png);
          pointer-events: none;
          z-index: -1;
        }
      `}</style>

      <div className="min-h-screen relative md:pt-12 z-0" style={{ paddingBottom: footerHeight }}>
        <div className="mx-auto max-w-4xl pt-14 pb-16 md:pt-24 md:pb-24 px-5 md:px-10 relative">
          <div className="space-y-10 md:space-y-14">
            {/* Logo — centered stasis lockup, no HC/OS mark */}
            <header className="text-center">
              <Link href="/" aria-label="Stasis home" className="inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element -- plain <img> so height-based responsive sizing works without intrinsic-dimension constraints */}
                <img
                  src="/stasis-logo-center.svg"
                  alt="Stasis"
                  className="h-20 md:h-28 w-auto mx-auto select-none"
                />
              </Link>
            </header>

            {/* Title */}
            <section>
              <div className="relative mx-auto max-w-[460px] flex items-center justify-center mb-10 md:mb-12">
                <div className="absolute left-0 top-1/2 h-px w-[14%] bg-[#d95d39]" />
                <div className="absolute right-0 top-1/2 h-px w-[14%] bg-[#d95d39]" />
                <span className="absolute left-[14%] top-1/2 -translate-y-1/2 w-2 h-2 border-l-[3px] border-t-[3px] border-[#d95d39]" />
                <span className="absolute right-[14%] top-1/2 -translate-y-1/2 w-2 h-2 border-r-[3px] border-b-[3px] border-[#d95d39]" />
                <h1 className="text-[24px] uppercase tracking-wider text-[#d95d39] px-4 m-0">
                  Sponsors
                </h1>
              </div>

              {/* Sponsor grid — stacks on mobile, side-by-side on sm+. Append new entries to SPONSORS above. */}
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8 list-none p-0 m-0 [&>li:last-child:nth-child(odd)]:sm:col-start-1 [&>li:last-child:nth-child(odd)]:sm:col-end-3 [&>li:last-child:nth-child(odd)]:sm:mx-auto [&>li:last-child:nth-child(odd)]:sm:w-[calc(50%-0.75rem)]">
                {SPONSORS.map((sponsor) => (
                  <SponsorCard key={sponsor.name} sponsor={sponsor} />
                ))}
              </ul>
            </section>

            {/* Breathing room below the cards */}
            <div className="h-24 md:h-40" aria-hidden="true" />
          </div>
        </div>
      </div>

      <PageBorder onFooterHeightChange={(h) => setFooterHeight(h)} />
      <NoiseOverlay />
    </div>
  );
}

export default function SponsorsPage() {
  return (
    <Suspense>
      <SponsorsContent />
    </Suspense>
  );
}
