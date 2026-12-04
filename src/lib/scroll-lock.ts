/**
 * Stops the page behind an overlay (search window, quick view, side panel, confirm dialog) from
 * scrolling. Counted, so overlays can stack and close in any order: the page scrolls again only
 * once the last one closes. Returns the unlock function.
 */
let locks = 0;
let saved = "";

export function lockScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  if (locks === 0) {
    saved = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  locks++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) document.body.style.overflow = saved;
  };
}
