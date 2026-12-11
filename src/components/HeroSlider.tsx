"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "./Icons";

/** `photo` = full-width lifestyle background (dark overlay keeps the text readable); otherwise `image` shows in a white circle. */
export type Slide = { tag: string; badge: string; title: string; text: string; href: string; cta: string; image?: string; photo?: string; alt: string };

export function HeroSlider({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Only advance while the page is on screen (no work in background tabs).
    const t = setInterval(() => { if (document.visibilityState === "visible") setI((x) => (x + 1) % slides.length); }, 6000);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-brand-900">
      {slides.map((s, n) => (
        <div
          key={n}
          className={`grid min-h-[420px] items-center gap-6 px-6 pb-20 pt-10 transition-opacity duration-700 sm:px-12 md:grid-cols-2 lg:min-h-[480px] lg:px-24 ${s.photo ? "items-end md:items-center" : ""} ${n === i ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
          aria-hidden={n !== i}
        >
          {s.photo && (
            <>
              {/* Phones: the photo fills the slide. Wider screens: it fills the right 65%, so faces stay clear of the text. */}
              <div className="absolute inset-0 overflow-hidden md:left-[35%]">
                <Image src={s.photo} alt={s.alt} fill priority={n === 0} quality={90} sizes="(max-width: 768px) 100vw, 840px" className={`object-cover object-[60%_25%] ${n === i ? "animate-[heroZoom_7s_ease-out_both]" : ""}`} />
              </div>
              {/* Phones: dark overlay, strongest where the text sits. Wider screens: brand purple on the left fading into the photo. */}
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/25 md:bg-gradient-to-r md:from-brand-900 md:from-35% md:via-brand-900/60 md:via-50% md:to-transparent md:to-70%" />
            </>
          )}
          <div className={`relative text-white ${n === i ? "hero-in" : ""}`}>
            <p className="flex items-center gap-2 font-heading text-[15px] font-bold sm:text-lg">
              {s.tag} <span className="rounded-full bg-accent px-2 py-0.5 font-sans text-[11px] font-medium text-ink sm:text-xs">{s.badge}</span>
            </p>
            <h2 className={`mt-2 max-w-[290px] text-balance font-heading text-[22px] font-bold leading-[1.2] sm:mt-4 sm:max-w-lg sm:text-pretty sm:text-5xl sm:leading-[1.2] ${s.photo ? "drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]" : ""}`}>{s.title}</h2>
            <p className={`mt-2 max-w-md text-sm text-white/90 sm:mt-4 sm:text-base ${s.photo ? "hidden sm:block" : ""}`}>{s.text}</p>
            <Link href={s.href} tabIndex={n === i ? 0 : -1} className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-600 py-1 pl-4 pr-1 text-sm font-semibold text-white hover:bg-brand-500 sm:mt-8 sm:gap-3 sm:py-1.5 sm:pl-5 sm:pr-1.5 sm:text-base">
              {s.cta}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-ink sm:h-8 sm:w-8"><ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" /></span>
            </Link>
          </div>
          {s.image && !s.photo && (
            <div className="relative mx-auto hidden aspect-square w-full max-w-[380px] md:block">
              <div className="keep-white absolute inset-0 rounded-full bg-white" />
              <Image src={s.image} alt={s.alt} fill priority={n === 0} sizes="380px" className="object-contain p-14" />
            </div>
          )}
        </div>
      ))}
      {/* bottom notch with dots */}
      <div className="absolute bottom-0 left-1/2 flex h-7 w-[112px] -translate-x-1/2 items-center justify-center gap-1.5 rounded-t-[28px] bg-white sm:h-[42px] sm:w-[200px] sm:gap-2.5 sm:rounded-t-[42px]">
        {slides.map((_, n) => (
          <button key={n} onClick={() => setI(n)} aria-label={`Show slide ${n + 1}`} className={`h-1.5 rounded-full transition-all sm:h-2.5 ${n === i ? "w-6 bg-brand-600 sm:w-11" : "w-1.5 bg-line sm:w-2.5"}`} />
        ))}
      </div>
    </div>
  );
}
