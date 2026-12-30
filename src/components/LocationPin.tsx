"use client";

import { useEffect, useRef, useState } from "react";
import { mapLink } from "@/lib/address";
import { Field } from "./Field";

/** Google Maps browser key. Without one the "Choose on map" button is hidden and the other two options still work. */
const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? "";
const NAIROBI = { lat: -1.2864, lng: 36.8172 };
const POOR = 300; // metres: beyond this the browser is guessing from the network, not GPS

type LatLng = { lat: number; lng: number };
type GMap = { getCenter(): { lat(): number; lng(): number }; setCenter(p: LatLng): void };
type GMaps = {
  Map: new (el: HTMLElement, o: object) => GMap;
  Geocoder: new () => { geocode(q: object): Promise<{ results: { geometry: { location: { lat(): number; lng(): number } } }[] }> };
};
type MapsWindow = Window & { google?: { maps: GMaps }; hhMapsReady?: () => void; gm_authFailure?: () => void };

let loading: Promise<GMaps> | null = null;
function loadMaps(): Promise<GMaps> {
  const w = window as MapsWindow;
  loading ??= new Promise<GMaps>((resolve, reject) => {
    w.hhMapsReady = () => (w.google ? resolve(w.google.maps) : reject());
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&v=weekly&loading=async&region=KE&callback=hhMapsReady`;
    s.async = true;
    s.onerror = () => { loading = null; s.remove(); reject(); };
    document.head.append(s);
  });
  return loading;
}

const pair = (p: LatLng) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
const asPair = (t: string): LatLng | null => {
  const m = t.match(/(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  return m ? { lat: +m[1], lng: +m[2] } : null;
};
const btn = "inline-flex h-11 items-center justify-center rounded-full border border-brand-600 px-5 text-sm font-semibold text-brand-600 transition-colors hover:bg-brand-50 disabled:opacity-60";

/** Exact location, three ways: the phone's GPS, a spot chosen on a Google map, or a pasted Google Maps link / Plus Code. */
export function LocationPin({ initial }: { initial: string }) {
  const [pin, setPin] = useState(initial);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const link = pin.trim() ? mapLink(pin) : null;

  // Stops the shopper at this step instead of failing after "Confirm Order".
  useEffect(() => {
    root.current?.querySelector<HTMLInputElement>('[name="mapPin"]')?.setCustomValidity(pin.trim() && !link ? "Paste a Google Maps link or Plus Code, or leave this empty." : "");
  }, [pin, link]);

  function locate() {
    if (!("geolocation" in navigator)) return setMsg({ text: "This browser can't share its location. Paste a Google Maps link instead.", bad: true });
    setBusy(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        const m = Math.round(coords.accuracy);
        if (m > POOR) return setMsg({ text: `Your device only knows its location to within ${m >= 1000 ? `${Math.round(m / 1000)} km` : `${m} m`}, which isn't close enough. Try on your phone, or paste a Google Maps link.`, bad: true });
        setPin(pair({ lat: coords.latitude, lng: coords.longitude }));
        setMsg({ text: `Location added, accurate to about ${m} m.` });
      },
      (e) => {
        setBusy(false);
        setMsg({ text: e.code === 1 ? "Location access is blocked. Allow it in your browser, or paste a Google Maps link." : "We couldn't get your location. Try again, or paste a Google Maps link.", bad: true });
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }

  return (
    <div ref={root}>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={locate} disabled={busy} className={btn}>{busy ? "Finding you…" : "Use my current location"}</button>
        {KEY && <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={btn}>{open ? "Close map" : "Choose on map"}</button>}
      </div>
      <p className="mt-2 text-sm text-muted">Only use your current location if you are at the delivery address now.</p>
      {open && (
        <MapPicker start={asPair(pin)}
          // Open the map near the area typed above, so nobody has to scroll from Nairobi to Kisumu.
          near={() => { const f = root.current?.closest("form"); return f ? [f.elements.namedItem("area"), f.elements.namedItem("county")].map((x) => (x as HTMLInputElement | null)?.value).filter(Boolean).join(", ") : ""; }}
          onPick={(p) => { setPin(pair(p)); setMsg({ text: "Location added from the map." }); setOpen(false); }}
          onFail={() => { setOpen(false); setMsg({ text: "The map couldn't load. Use your current location or paste a Google Maps link.", bad: true }); }} />
      )}
      <Field className="mt-4" label="Or paste a Google Maps link or Plus Code" name="mapPin" maxLength={1000} value={pin} onChange={(e) => { setPin(e.target.value); setMsg(null); }} />
      <div className="mt-2 text-sm" role="status">
        {msg && <p className={msg.bad ? "text-sale" : "text-ink"}>{msg.text}</p>}
        {link && <p><a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-600 underline">Check it on Google Maps</a> <button type="button" onClick={() => { setPin(""); setMsg(null); }} className="ml-3 text-muted underline">Remove</button></p>}
        {pin.trim() && !link && <p className="text-sale">That doesn&apos;t look like a Google Maps link or Plus Code.</p>}
      </div>
    </div>
  );
}

/** The map moves under a fixed pin in the middle, which is easier on a phone than dragging a marker. */
function MapPicker({ start, near, onPick, onFail }: { start: LatLng | null; near: () => string; onPick: (p: LatLng) => void; onFail: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<GMap | null>(null);
  const cb = useRef({ start, near, onFail });

  useEffect(() => {
    let live = true;
    const { start, near, onFail } = cb.current;
    (window as MapsWindow).gm_authFailure = () => { if (live) onFail(); }; // Google calls this when the key is wrong or blocked
    loadMaps().then(async (g) => {
      if (!live || !el.current) return;
      const m = new g.Map(el.current, { center: start ?? NAIROBI, zoom: start ? 18 : 15, gestureHandling: "greedy", streetViewControl: false, mapTypeControl: true, fullscreenControl: false, clickableIcons: false });
      setMap(m);
      const q = near();
      if (!start && q) {
        // Needs the Geocoding API; if it's off, the map simply stays on Nairobi.
        const r = await new g.Geocoder().geocode({ address: `${q}, Kenya` }).catch(() => null);
        const at = r?.results[0]?.geometry.location;
        if (live && at) m.setCenter({ lat: at.lat(), lng: at.lng() });
      }
    }).catch(() => { if (live) onFail(); });
    return () => { live = false; };
  }, []);

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-line">
      <div className="relative h-[320px] bg-well">
        <div ref={el} className="h-full w-full" />
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-full text-brand-600 drop-shadow" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" /></svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <p className="text-sm text-muted">Move the map until the pin is on your gate or entrance.</p>
        <button type="button" disabled={!map} onClick={() => { const c = map!.getCenter(); onPick({ lat: c.lat(), lng: c.lng() }); }} className="inline-flex h-11 items-center rounded-full bg-brand-600 px-6 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">Use this spot</button>
      </div>
    </div>
  );
}
