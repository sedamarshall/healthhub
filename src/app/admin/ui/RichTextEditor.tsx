"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * A simple word-processor style text box for staff who do not write HTML: Bold, Italic, Underline,
 * Heading, bullet and numbered lists, Clear formatting, Undo/Redo. It edits the text in place
 * (contentEditable) and keeps the result as HTML in a hidden field named `name`, so forms save it
 * exactly as they saved the old HTML textarea. The server still cleans it with sanitizeHtml().
 *
 * Text pasted from Word, Google Docs or a web page is cleaned on the way in to the same small set of
 * tags the server allows, so no fonts, colours or odd spacing come along.
 */

const KEEP = new Set(["P", "BR", "UL", "OL", "LI", "STRONG", "EM", "U", "H2", "H3", "H4", "SUP", "SUB", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "HR"]);
const RENAME: Record<string, string> = { B: "STRONG", I: "EM", H1: "H2", H5: "H4", H6: "H4", DIV: "P", PRE: "P", BLOCKQUOTE: "P" };
const DROP = new Set(["SCRIPT", "STYLE", "META", "LINK", "TITLE", "NOSCRIPT", "IFRAME", "OBJECT", "SVG", "IMG", "VIDEO", "AUDIO", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "TEMPLATE"]);

/** Keeps only allowed tags, without any attributes. Unknown tags (span, font, o:p…) keep their text. */
function cleanNode(src: Node, doc: Document): Node[] {
  if (src.nodeType === Node.TEXT_NODE) return [doc.createTextNode((src.textContent ?? "").replace(/\u00a0/g, " "))];
  if (src.nodeType !== Node.ELEMENT_NODE) return [];
  const el = src as Element;
  const tag = el.tagName.toUpperCase();
  if (DROP.has(tag)) return [];
  const children = Array.from(el.childNodes).flatMap((c) => cleanNode(c, doc));
  const name = RENAME[tag] ?? tag;
  // Word often marks bold/italic with a styled <span> instead of <b>/<i>.
  const style = el.getAttribute("style") ?? "";
  if (!KEEP.has(name)) {
    if (/font-weight:\s*(bold|[6-9]00)/i.test(style)) return [wrap(doc, "STRONG", children)];
    if (/font-style:\s*italic/i.test(style)) return [wrap(doc, "EM", children)];
    return children;
  }
  return [wrap(doc, name, children)];
}
function wrap(doc: Document, tag: string, children: Node[]) {
  const out = doc.createElement(tag);
  children.forEach((c) => out.appendChild(c));
  return out;
}
function cleanHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const out = document.implementation.createHTMLDocument("");
  const box = out.createElement("div");
  Array.from(parsed.body.childNodes).flatMap((n) => cleanNode(n, out)).forEach((n) => box.appendChild(n));
  // Drop empty paragraphs and the extra blank lines Word adds between them.
  box.querySelectorAll("p, li, h2, h3, h4, strong, em, u").forEach((n) => { if (!n.textContent?.trim() && !n.querySelector("br, table, hr")) n.remove(); });
  return box.innerHTML.trim();
}
function textToHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text.replace(/\r\n?/g, "\n").split(/\n{2,}/).map((para) => `<p>${esc(para.trim()).replace(/\n/g, "<br>")}</p>`).filter((p) => p !== "<p></p>").join("");
}
/** What the hidden field holds: "" when the box only has an empty line, so "required" checks on the server still work. */
function valueOf(el: HTMLElement): string {
  if (!el.textContent?.trim() && !el.querySelector("table, hr")) return "";
  // Chrome sometimes puts a list or heading inside a <p>, which is not valid HTML: lift it out.
  const copy = el.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("p").forEach((p) => {
    if (p.querySelector("ul, ol, h2, h3, h4, table")) p.replaceWith(...Array.from(p.childNodes));
  });
  return copy.innerHTML.trim();
}

type Cmd = "bold" | "italic" | "underline" | "insertUnorderedList" | "insertOrderedList";

export function RichTextEditor({ label, name, defaultValue = "", rows = 8, placeholder = "Start typing…", className = "" }: {
  label: string;
  name: string;
  defaultValue?: string | null;
  rows?: number;
  placeholder?: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [initial] = useState(() => defaultValue ?? "");
  const [value, setValue] = useState(initial);
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [focused, setFocused] = useState(false);

  // Fill the box once. It is never rendered from React state afterwards: re-rendering the editable
  // element's HTML would wipe what the person is typing.
  useLayoutEffect(() => {
    if (box.current) box.current.innerHTML = initial;
  }, [initial]);

  const sync = useCallback(() => {
    if (box.current) setValue(valueOf(box.current));
  }, []);

  // Light up the toolbar buttons that match the text under the cursor.
  useEffect(() => {
    const onSel = () => {
      const sel = document.getSelection();
      if (!box.current || !sel?.anchorNode || !box.current.contains(sel.anchorNode)) return;
      const block = String(document.queryCommandValue("formatBlock") || "").toLowerCase();
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        insertUnorderedList: document.queryCommandState("insertUnorderedList"),
        insertOrderedList: document.queryCommandState("insertOrderedList"),
        heading: block === "h3" || block === "h2",
      });
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);

  const run = (cmd: string, arg?: string) => {
    box.current?.focus();
    document.execCommand(cmd, false, arg);
    sync();
    document.dispatchEvent(new Event("selectionchange"));
  };
  const toggleHeading = () => run("formatBlock", active.heading ? "p" : "h3");
  const clear = () => {
    run("removeFormat");
    run("formatBlock", "p");
  };

  const minHeight = `${Math.max(4, rows) * 1.6 + 1.5}rem`;
  const empty = !value;

  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute left-3.5 top-0 z-10 -translate-y-1/2 bg-white px-1 text-xs text-[#a10fe4]">{label}</span>
      <div className={`overflow-hidden rounded-2xl border bg-white transition-colors ${focused ? "border-[#a10fe4]" : "border-[rgba(145,158,171,0.2)]"}`}>
        <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap items-center gap-1 border-b border-[rgba(145,158,171,0.2)] bg-[#f9fafb] px-2 pb-1.5 pt-3">
          <Btn label="Bold (Ctrl+B)" on={active.bold} onClick={() => run("bold")}><b className="text-[15px]">B</b></Btn>
          <Btn label="Italic (Ctrl+I)" on={active.italic} onClick={() => run("italic")}><i className="font-serif text-[16px]">I</i></Btn>
          <Btn label="Underline (Ctrl+U)" on={active.underline} onClick={() => run("underline")}><u className="text-[15px]">U</u></Btn>
          <Sep />
          <Btn label="Heading" on={active.heading} onClick={toggleHeading} wide><span className="text-[13px] font-semibold">Heading</span></Btn>
          <Sep />
          <Btn label="Bullet list" on={active.insertUnorderedList} onClick={() => run("insertUnorderedList" satisfies Cmd)}>
            <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden><circle cx="4" cy="5.5" r="1.4" /><circle cx="4" cy="10" r="1.4" /><circle cx="4" cy="14.5" r="1.4" /><rect x="7.5" y="4.75" width="10" height="1.5" rx=".75" /><rect x="7.5" y="9.25" width="10" height="1.5" rx=".75" /><rect x="7.5" y="13.75" width="10" height="1.5" rx=".75" /></svg>
          </Btn>
          <Btn label="Numbered list" on={active.insertOrderedList} onClick={() => run("insertOrderedList" satisfies Cmd)}>
            <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden><text x="1.5" y="7.5" fontSize="5.5" fontWeight="700">1</text><text x="1.5" y="12" fontSize="5.5" fontWeight="700">2</text><text x="1.5" y="16.5" fontSize="5.5" fontWeight="700">3</text><rect x="7.5" y="4.75" width="10" height="1.5" rx=".75" /><rect x="7.5" y="9.25" width="10" height="1.5" rx=".75" /><rect x="7.5" y="13.75" width="10" height="1.5" rx=".75" /></svg>
          </Btn>
          <Sep />
          <Btn label="Clear formatting" onClick={clear}>
            <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M5 4.5h10M10 4.5 7.5 15.5M4 16.5l12-12" /></svg>
          </Btn>
          <span className="ml-auto flex gap-1">
            <Btn label="Undo (Ctrl+Z)" onClick={() => run("undo")}>
              <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7.5 5 4 8.5 7.5 12" /><path d="M4 8.5h8a4 4 0 0 1 0 8H9" /></svg>
            </Btn>
            <Btn label="Redo (Ctrl+Y)" onClick={() => run("redo")}>
              <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12.5 5 16 8.5 12.5 12" /><path d="M16 8.5H8a4 4 0 0 0 0 8h3" /></svg>
            </Btn>
          </span>
        </div>
        <div className="relative">
          {empty && <div className="pointer-events-none absolute left-4 top-3.5 text-sm text-[#919eab]">{placeholder}</div>}
          <div
            ref={box}
            role="textbox"
            aria-multiline="true"
            aria-label={label}
            contentEditable
            suppressContentEditableWarning
            className="prose-hh max-h-[70vh] overflow-y-auto px-4 py-3 !text-sm text-[#212529] outline-none [&_h2]:text-lg [&_h3]:text-base [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
            style={{ minHeight }}
            onFocus={() => {
              setFocused(true);
              // New lines become <p> paragraphs (Chrome would otherwise make <div>s).
              document.execCommand("defaultParagraphSeparator", false, "p");
              // An empty box starts with an empty paragraph, so the first line is a <p> like the rest.
              const el = box.current;
              if (el && !el.textContent?.trim() && !el.querySelector("p, ul, ol, h2, h3, h4, table")) {
                el.innerHTML = "<p><br></p>";
                const r = document.createRange();
                r.setStart(el.firstChild!, 0);
                r.collapse(true);
                document.getSelection()?.removeAllRanges();
                document.getSelection()?.addRange(r);
              }
            }}
            onBlur={() => setFocused(false)}
            onInput={sync}
            onPaste={(e) => {
              e.preventDefault();
              const html = e.clipboardData.getData("text/html");
              const text = e.clipboardData.getData("text/plain");
              const clean = html ? cleanHtml(html) : textToHtml(text);
              if (clean) document.execCommand("insertHTML", false, clean);
              sync();
            }}
            onDrop={(e) => e.preventDefault()}
          />
        </div>
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

function Btn({ label, on, onClick, wide, children }: { label: string; on?: boolean; onClick: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on ?? undefined}
      // Keep the text selection in the editor when a button is clicked.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 items-center justify-center rounded-lg text-[#454f5b] transition-colors dark:text-[#d6d0e0] hover:bg-[rgba(161,15,228,0.08)] hover:text-[#a10fe4] ${wide ? "px-2.5" : "w-8"} ${on ? "bg-[rgba(161,15,228,0.12)] !text-[#a10fe4]" : ""}`}
    >
      {children}
    </button>
  );
}
function Sep() {
  return <span className="mx-1 h-5 w-px bg-[rgba(145,158,171,0.3)]" aria-hidden />;
}
