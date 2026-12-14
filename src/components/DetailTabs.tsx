"use client";

import { useEffect, useRef, useState } from "react";

/** Pill tabs + bordered panel with grey title bar (reference product-details tabs). */
export function DetailTabs({ tabs, panels }: { tabs: string[]; panels: React.ReactNode[] }) {
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  // Deep links like #reviews open the matching tab, then scroll to it (the panel was hidden, so the browser couldn't).
  useEffect(() => {
    const sync = () => {
      const i = tabs.findIndex((t) => `#${t.toLowerCase().replace(/\s+/g, "-")}` === window.location.hash);
      if (i < 0) return;
      setActive(i);
      requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    // Clicking the same "#reviews" link again doesn't change the hash, so catch the click too.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href^="#"]');
      if (a && a.getAttribute("href") === window.location.hash) setTimeout(sync);
    };
    sync();
    window.addEventListener("hashchange", sync);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener("hashchange", sync); document.removeEventListener("click", onClick); };
  }, [tabs]);

  return (
    <div ref={box} className="scroll-mt-24">
      <ul className="mb-6 grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-well p-1 sm:inline-grid sm:gap-2" role="tablist">
        {tabs.map((t, i) => (
          <li key={t}>
            <button
              role="tab"
              aria-selected={active === i}
              onClick={() => setActive(i)}
              className={`h-10 w-full whitespace-nowrap rounded-full px-2 text-[13px] font-semibold transition-colors min-[380px]:text-sm sm:px-5 ${active === i ? "bg-white text-brand-700 shadow-[0_2px_8px_rgba(48,12,80,0.10)]" : "text-muted hover:text-ink"}`}
            >
              {t}
            </button>
          </li>
        ))}
      </ul>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" hidden={active !== i} id={tabs[i].toLowerCase().replace(/\s+/g, "-")} className="scroll-mt-24 rounded-3xl border border-line">
          <h5 className="rounded-t-3xl bg-well px-4 py-3.5 font-heading text-lg font-bold text-ink sm:px-6 sm:py-4 sm:text-xl">{tabs[i]}</h5>
          <div className="p-4 sm:p-6">{p}</div>
        </div>
      ))}
    </div>
  );
}
