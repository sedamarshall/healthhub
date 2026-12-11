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
            <p className="flex items-center gap-2 font-heading text-lg font-bold">
              {s.tag} <span className="rounded-full bg-accent px-2 py-0.5 font-sans text-xs font-medium text-ink">{s.badge}</span>
            </p>
            <h2 className={`mt-4 max-w-lg font-heading font-bold leading-[1.15] sm:text-5xl sm:leading-[1.2] ${s.photo ? "text-[28px] drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]" : "text-[34px]"}`}>{s.title}</h2>
            <p className={`mt-4 max-w-md text-base text-white/90 ${s.photo ? "hidden sm:block" : ""}`}>{s.text}</p>
            <Link href={s.href} tabIndex={n === i ? 0 : -1} className="mt-6 inline-flex items-center gap-3 sm:mt-8 rounded-full bg-brand-600 py-1.5 pl-5 pr-1.5 text-base font-semibold text-white hover:bg-brand-500">
              {s.cta}
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink"><ArrowUpRight className="h-4 w-4" /></span>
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
