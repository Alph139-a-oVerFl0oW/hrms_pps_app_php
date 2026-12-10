import { useState, useEffect, useMemo, useRef } from "react";

// ============================================================
// AI Agent tab — find potential clients (CSV upload, the Database tab, or
// optional paid AI web search), let the free Groq AI rate them,
// review them, then email the ones you tick with your template + PDF.
// Nothing happens automatically: every step runs only when a button is clicked.
// Backend: office-api/ai-agent.php
// ============================================================

// Each row gets a stable internal id, so company/name/email can be edited freely.
let nextRowId = 1;
const withRowId = (l) => ({ ...l, _id: nextRowId++ });
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());

const PLACEHOLDERS = ["{{product}}", "{{company}}", "{{name}}", "{{personal_line}}", "{{sender_name}}"];

// Quotation request template (Premier Trade Syndicate's own email), as formatted HTML.
// {{product}} = the item being quoted. Must match quoteBody() in ai-agent.php.
const QUOTE_SUBJECT = "Request for Quotation: {{product}}";
const QUOTE_BODY = `<div><b>Dear&nbsp; Sir ,</b></div><div>We would like to introduce <b>Premier Trade Syndicate</b>, a company that has been working with the Bangladesh Power Development Board (BPDB) for over 30 years, maintaining a fully satisfactory relationship throughout this period for both supply and turnkey projects. We believe this presents a strong opportunity for us to secure the work order.</div><div><br></div><div>We are proud to serve as the <b>exclusive authorized distributor</b> in Bangladesh for:</div><ol style="font-family:Arial,Helvetica,sans-serif"><li><b>MC-Monitoring SA</b> (Switzerland)</li><li><b>Spark Instruments SA</b> (Switzerland)</li></ol><div>In addition, we are the <b>sole authorized agent</b> for:</div><ol style="font-family:Arial,Helvetica,sans-serif"><li><b>Hangzhou Kelin Aier Qiyuan Equipment Co., Ltd</b> – <a href="https://www.china-air-dryer.com" style="color:#1155cc">www.china-air-dryer.com</a> (China)</li><li><b>SHANZIYI</b> (China)</li></ol><div>At present, we are executing <b>four ongoing projects with BPDB</b>, which include:</div><ol style="font-family:Arial,Helvetica,sans-serif"><li>A turnkey project at Ghorashal Power Station.</li><li>Supply of spare parts for Ghorashal Power Station (two contracts).</li><li>Supply of spare parts for Kaptai Thermal Power Station.</li></ol><div>For your reference, we have attached our <b>company profile</b> and <b>recent works references</b>.</div><div><br></div><div>We look forward to the possibility of working together.&nbsp; So Looking for your <span style="background-color:#ffff00">quotation(<span style="font-family:Arial,Helvetica,sans-serif">{{product}}</span>)</span> at the earliest</div><div><br></div><div><br></div><div>With Regards,</div><div><b>AMIR SOHEL (舒雷)</b></div><div>Executive Engineer (Overseas Technical Support)</div><div><span style="color:#4a6ee0">Premier</span> <span style="color:#4cd137">Trade</span> <span style="color:#f1c232">Syndicate</span></div><div>House: 423 (1st Floor), Road: 30,</div><div>Mohakhali DOHS, Dhaka-1206, Bangladesh.</div><div>Office: 880-29836304</div><div>Mobile: <a href="tel:+8801897186294" style="color:#1155cc">+8801897186294</a> (<span style="color:#6ccf3d">Whatsapp</span>) WeChat : <b><span style="color:#00b050;font-size:20px">ASJ685W</span></b></div><div>Email :&nbsp; <a href="mailto:info@premiers.com.bd" style="color:#1155cc">info@premiers.com.bd</a>,<a href="mailto:amir@premiers.com.bd" style="color:#1155cc">amir@premiers.com.bd</a>,</div><div>Website :&nbsp;&nbsp; <a href="https://www.premiers.com.bd" style="color:#1155cc">www.premiers.com.bd</a></div><div>🌳<a href="https://thinkbeforeprinting.org/" style="color:#0000ee;font-family:Arial,Helvetica,sans-serif"><b>Please consider the environment before printing</b></a>🌴</div>`;

// ── Gmail-style editor: real bold / colours / links, what you see is what is sent ──
const isHtmlBody = (t) => /<\/?(p|div|br|b|strong|span|ol|ul|li|a|font|i|u|em)\b[^>]*>/i.test(String(t || ""));
const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Older templates were plain text with **bold** / ==highlight== — turn them into formatted text.
function toHtmlBody(t) {
  if (!t || isHtmlBody(t)) return t || "";
  return escHtml(t)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/==(.+?)==/g, '<span style="background-color:#ffff00">$1</span>')
    .split("\n").map(l => `<div>${l || "<br>"}</div>`).join("");
}
const EMAIL_FONT = { fontFamily: "'Times New Roman', Times, serif", fontSize: 16, lineHeight: 1.5, color: "#000", textAlign: "left" };
const RICH_CSS = `.pts-rich a{color:#1155cc;text-decoration:underline}
.pts-rich ol{list-style:decimal;padding-left:40px;margin:8px 0}
.pts-rich ul{list-style:disc;padding-left:40px;margin:8px 0}
.pts-rich li{margin:2px 0}
.pts-rich b,.pts-rich strong{font-weight:bold}
.pts-rich:focus{outline:none}`;
const TEXT_COLORS = ["#000000", "#666666", "#999999", "#cc0000", "#e69138", "#f1c232", "#4cd137", "#00b050", "#6aa84f",
  "#1155cc", "#4a6ee0", "#3d85c6", "#674ea7", "#a64d79", "#ffffff"];
const HILITE_COLORS = ["#ffff00", "#00ff00", "#00ffff", "#ff9900", "#ff00ff", "#fce5cd", "#fff2cc", "#d9ead3", "#cfe2f3", "#ead1dc", "#f4cccc", "#d9d9d9"];

const FONTS = [
  ["Sans Serif", "Arial, Helvetica, sans-serif"],
  ["Serif", "'Times New Roman', Times, serif"],
  ["Fixed Width", "'Courier New', monospace"],
  ["Wide", "'Arial Black', sans-serif"],
  ["Narrow", "'Arial Narrow', sans-serif"],
  ["Comic Sans MS", "'Comic Sans MS', sans-serif"],
  ["Garamond", "Garamond, serif"],
  ["Georgia", "Georgia, serif"],
  ["Tahoma", "Tahoma, sans-serif"],
  ["Trebuchet MS", "'Trebuchet MS', sans-serif"],
  ["Verdana", "Verdana, sans-serif"],
];
// execCommand fontSize levels: 2 = 13px, 3 = 16px (normal), 5 = 24px, 6 = 32px
const SIZES = [["Small", "2", 13], ["Normal", "3", 16], ["Large", "5", 24], ["Huge", "6", 32]];

function RichEditor({ value, onChange, COLORS, placeholders }) {
  const ref = useRef(null);
  const range = useRef(null);
  const [menu, setMenu] = useState(null); // "color" | "hilite" | "size" | "font" | "ph" | null
  const [cur, setCur] = useState({ size: "Normal", font: "Serif" });
  const [hint, setHint] = useState("");

  // Only push outside changes (template loaded / reset) into the editor, so typing never jumps.
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== (value || "")) el.innerHTML = value || "";
  }, [value]);

  // Close an open menu when clicking anywhere else.
  useEffect(() => {
    if (!menu) return;
    const close = (e) => { if (!e.target.closest || !e.target.closest("[data-rich-menu]")) setMenu(null); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const readCurrent = () => {
    const s = window.getSelection();
    if (!s || !s.rangeCount || !ref.current) return;
    let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentElement;
    if (!n || !ref.current.contains(n)) return;
    const cs = window.getComputedStyle(n);
    const px = parseFloat(cs.fontSize) || 16;
    const size = px <= 14 ? "Small" : px <= 19 ? "Normal" : px <= 27 ? "Large" : "Huge";
    const fam = cs.fontFamily.toLowerCase();
    const f = FONTS.find(([, css]) => fam.startsWith(css.split(",")[0].replace(/'/g, "").toLowerCase()));
    setCur({ size, font: f ? f[0] : "Serif" });
  };
  const saveRange = () => {
    const s = window.getSelection();
    if (s && s.rangeCount && ref.current && ref.current.contains(s.anchorNode)) { range.current = s.getRangeAt(0).cloneRange(); readCurrent(); }
  };
  const restore = () => {
    const el = ref.current; if (!el) return;
    el.focus();
    if (range.current) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(range.current); }
  };
  const hasSelection = () => range.current && !range.current.collapsed;
  const emit = () => { if (ref.current) onChange(ref.current.innerHTML); };
  const exec = (cmd, arg = null, css = false, keepMenu = false) => {
    restore();
    try { document.execCommand("styleWithCSS", false, css); } catch { /* old browsers */ }
    document.execCommand(cmd, false, arg);
    emit(); saveRange(); setHint("");
    if (!keepMenu) setMenu(null);
  };
  // Bold / italic like Gmail: if ALL selected text already has it → remove it, otherwise apply it.
  // The browser's own command is used first; if a browser gets it wrong (seen with edited or pasted text),
  // the result is corrected piece by piece so the button always toggles.
  const textNodesIn = (r) => {
    const out = [], w = document.createTreeWalker(ref.current, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!n.data.trim() || !r.intersectsNode(n)) continue;
      if (n === r.endContainer && r.endOffset === 0) continue;
      if (n === r.startContainer && r.startOffset >= n.data.length) continue;
      out.push(n);
    }
    return out;
  };
  const STYLES = {
    bold:   { has: (n) => { const v = getComputedStyle(n.parentElement).fontWeight; return v === "bold" || parseInt(v, 10) >= 600; },
              on: () => document.createElement("b"), off: () => { const s = document.createElement("span"); s.style.fontWeight = "normal"; return s; } },
    italic: { has: (n) => getComputedStyle(n.parentElement).fontStyle === "italic",
              on: () => document.createElement("i"), off: () => { const s = document.createElement("span"); s.style.fontStyle = "normal"; return s; } },
  };
  const toggleStyle = (cmd) => {
    restore();
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.getRangeAt(0).collapsed) { exec(cmd); return; }   // no selection: affects what you type next
    const st = STYLES[cmd];
    const apply = !textNodesIn(sel.getRangeAt(0)).every(st.has);
    try { document.execCommand("styleWithCSS", false, false); } catch { /* old browsers */ }
    document.execCommand(cmd, false, null);
    const s2 = window.getSelection();
    if (s2 && s2.rangeCount) {
      const r = s2.getRangeAt(0);
      const wrong = textNodesIn(r).filter(n => st.has(n) !== apply);
      if (wrong.length) {
        const sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset;
        let first = null, last = null;
        for (const n0 of wrong) {
          let n = n0;
          if (n === ec && eo < n.data.length) n.splitText(eo);
          if (n === sc && so > 0) n = n.splitText(so);
          const el = apply ? st.on() : st.off();
          n.parentNode.insertBefore(el, n); el.appendChild(n);
          first = first || el; last = el;
        }
        const nr = document.createRange(); nr.setStartBefore(first); nr.setEndAfter(last);
        s2.removeAllRanges(); s2.addRange(nr);
      }
    }
    emit(); saveRange(); setMenu(null); setHint("");
  };
  const needSelection = (fn) => () => {
    if (!hasSelection()) { setHint("Select some text in the email first."); setMenu(null); return; }
    fn();
  };
  const addLink = () => {
    restore();
    const hasText = hasSelection();
    let url = window.prompt("Link to (web address, email or phone number):", "https://");
    if (!url || !url.trim() || url.trim() === "https://") return;
    url = url.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url)) url = "mailto:" + url;
    else if (/^\+?[\d\s-]{6,}$/.test(url)) url = "tel:" + url.replace(/[\s-]/g, "");
    else if (!/^(https?:|mailto:|tel:)/i.test(url)) url = "https://" + url;
    if (hasText) exec("createLink", url);
    else exec("insertHTML", `<a href="${escHtml(url)}">${escHtml(url.replace(/^(mailto:|tel:|https?:\/\/)/i, ""))}</a>&nbsp;`);
  };
  // Remove formatting: bold/italic/colours/highlight/size/font and links, keep the words.
  const clearFormat = needSelection(() => {
    restore();
    try { document.execCommand("styleWithCSS", false, false); } catch { /* */ }
    document.execCommand("removeFormat", false, null);
    document.execCommand("unlink", false, null);
    // removeFormat leaves some styled <span>s behind — strip styles inside the selection too.
    const s = window.getSelection();
    if (s && s.rangeCount && ref.current) {
      const r = s.getRangeAt(0);
      ref.current.querySelectorAll("span[style], font, b, strong, i, em, u").forEach(el => {
        const t = document.createRange(); t.selectNodeContents(el);
        const inside = r.compareBoundaryPoints(Range.START_TO_START, t) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, t) >= 0;
        if (inside) el.replaceWith(...el.childNodes);
      });
    }
    emit(); saveRange(); setMenu(null); setHint("");
  });

  const keep = (e) => e.preventDefault(); // keep the text selection when a toolbar button is pressed
  const tb = (active) => ({
    border: "none", background: active ? "#e8eaed" : "transparent", borderRadius: 4, cursor: "pointer",
    minWidth: 30, height: 30, padding: "0 6px", fontSize: 15, color: "#444", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4,
  });
  const sep = <span style={{ width: 1, height: 20, background: "#dadce0", margin: "0 4px" }} />;
  const toggle = (name) => () => { setMenu(m => (m === name ? null : name)); };
  const menuBox = { position: "absolute", top: 34, left: 0, zIndex: 30, background: "#fff", border: "1px solid #dadce0",
    borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,.18)", padding: "6px 0", minWidth: 170, textAlign: "left" };
  const item = () => ({ display: "flex", alignItems: "center", gap: 10, width: "100%", border: "none", background: "transparent",
    padding: "6px 14px 6px 10px", cursor: "pointer", color: "#202124", textAlign: "left", whiteSpace: "nowrap" });
  const check = (on) => <span style={{ width: 16, fontSize: 14 }}>{on ? "✓" : ""}</span>;
  const caret = <span style={{ fontSize: 9, color: "#666" }}>▼</span>;

  const Palette = ({ colors, cmd, label }) => (
    <div style={{ ...menuBox, padding: 10, width: 196, minWidth: 0 }}>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>{label}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 24px)", gap: 6 }}>
        {colors.map(c => (
          <button key={c} type="button" title={c} onClick={needSelection(() => exec(cmd, c, true))}
            style={{ width: 24, height: 24, borderRadius: 4, border: "1px solid #ccc", background: c, cursor: "pointer", padding: 0 }} />
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12, color: "#555" }}>
        Other: <input type="color" onChange={e => { if (hasSelection()) exec(cmd, e.target.value, true, true); }}
          style={{ width: 34, height: 24, border: "none", padding: 0, cursor: "pointer" }} />
        {cmd === "hiliteColor" && (
          <button type="button" onClick={needSelection(() => exec("hiliteColor", "transparent", true))}
            style={{ marginLeft: "auto", fontSize: 12, border: "1px solid #ccc", borderRadius: 4, background: "#fff", cursor: "pointer", padding: "2px 6px" }}>None</button>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ border: `1px solid ${COLORS.border || "#dadce0"}`, borderRadius: 8, background: "#fff", marginTop: 6 }}>
      <style>{RICH_CSS}</style>
      <div onMouseDown={e => { if (e.target.tagName !== "INPUT") keep(e); }} data-rich-menu
        style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 2, padding: "4px 6px",
        borderBottom: "1px solid #eee", background: "#f8f9fa", borderRadius: "8px 8px 0 0", position: "relative" }}>
        <button type="button" title="Undo (Ctrl/⌘+Z)" style={tb()} onClick={() => exec("undo")}>↶</button>
        <button type="button" title="Redo" style={tb()} onClick={() => exec("redo")}>↷</button>
        {sep}
        <span style={{ position: "relative" }}>
          <button type="button" title="Font" style={{ ...tb(menu === "font"), fontSize: 13, minWidth: 110, justifyContent: "space-between" }} onClick={toggle("font")}>
            {cur.font} {caret}
          </button>
          {menu === "font" && (
            <div style={{ ...menuBox, maxHeight: 340, overflowY: "auto" }}>
              {FONTS.map(([label, css]) => (
                <button key={label} type="button" style={item()} onClick={needSelection(() => exec("fontName", css, true))}>
                  {check(cur.font === label)}<span style={{ fontFamily: css, fontSize: 15 }}>{label}</span>
                </button>
              ))}
            </div>
          )}
        </span>
        <span style={{ position: "relative" }}>
          <button type="button" title="Size" style={{ ...tb(menu === "size"), fontWeight: 700 }} onClick={toggle("size")}>
            <span style={{ fontSize: 12 }}>T</span><span style={{ fontSize: 17, marginLeft: -3 }}>T</span>{caret}
          </button>
          {menu === "size" && (
            <div style={menuBox}>
              {SIZES.map(([label, lvl, px]) => (
                <button key={label} type="button" style={{ ...item(), padding: "4px 18px 4px 10px" }} onClick={needSelection(() => exec("fontSize", lvl, true))}>
                  {check(cur.size === label)}<span style={{ fontSize: px, lineHeight: 1.25 }}>{label}</span>
                </button>
              ))}
            </div>
          )}
        </span>
        {sep}
        <button type="button" title="Bold (Ctrl/⌘+B)" style={{ ...tb(), fontWeight: 800 }} onClick={() => toggleStyle("bold")}>B</button>
        <button type="button" title="Italic (Ctrl/⌘+I)" style={{ ...tb(), fontStyle: "italic", fontFamily: "Georgia, serif" }} onClick={() => toggleStyle("italic")}>I</button>
        <button type="button" title="Underline (Ctrl/⌘+U)" style={{ ...tb(), textDecoration: "underline" }} onClick={() => exec("underline")}>U</button>
        <span style={{ position: "relative" }}>
          <button type="button" title="Text colour" style={tb(menu === "color")} onClick={toggle("color")}>
            <span style={{ fontWeight: 700, borderBottom: "4px solid #cc0000", lineHeight: "16px" }}>A</span>
          </button>
          {menu === "color" && <Palette colors={TEXT_COLORS} cmd="foreColor" label="Text colour" />}
        </span>
        <span style={{ position: "relative" }}>
          <button type="button" title="Highlight colour" style={tb(menu === "hilite")} onClick={toggle("hilite")}>
            <span style={{ background: "#ffff00", padding: "0 4px", fontWeight: 700, lineHeight: "18px" }}>A</span>
          </button>
          {menu === "hilite" && <Palette colors={HILITE_COLORS} cmd="hiliteColor" label="Highlight colour" />}
        </span>
        {sep}
        <button type="button" title="Insert link" style={tb()} onClick={addLink}>🔗</button>
        <button type="button" title="Remove link" style={{ ...tb(), fontSize: 12 }} onClick={needSelection(() => exec("unlink"))}>⛓︎̸</button>
        {sep}
        <button type="button" title="Numbered list" style={{ ...tb(), fontSize: 13 }} onClick={() => exec("insertOrderedList")}>1.</button>
        <button type="button" title="Bulleted list" style={tb()} onClick={() => exec("insertUnorderedList")}>•</button>
        {sep}
        <button type="button" title="Remove formatting (select text first)" style={{ ...tb(), fontSize: 14 }} onClick={clearFormat}>
          <span style={{ textDecoration: "line-through", fontStyle: "italic", fontFamily: "Georgia, serif", fontWeight: 700 }}>T</span>
        </button>
        {placeholders && placeholders.length > 0 && <>
          {sep}
          <span style={{ position: "relative" }}>
            <button type="button" title="Insert a placeholder at the cursor" style={{ ...tb(menu === "ph"), fontSize: 13 }} onClick={toggle("ph")}>
              + Placeholder {caret}
            </button>
            {menu === "ph" && (
              <div style={menuBox}>
                {placeholders.map(p => (
                  <button key={p} type="button" style={{ ...item(), fontFamily: "monospace", fontSize: 13 }}
                    onClick={() => { if (!range.current) { setHint("Click in the email where the placeholder should go, then choose it."); setMenu(null); return; } exec("insertText", p); }}>
                    {p}
                  </button>
                ))}
              </div>
            )}
          </span>
        </>}
        {hint && <span style={{ fontSize: 12, color: "#c0392b", marginLeft: 8 }}>{hint}</span>}
      </div>
      <div ref={ref} className="pts-rich" contentEditable suppressContentEditableWarning
        onInput={emit} onBlur={() => { saveRange(); emit(); }} onKeyUp={saveRange} onMouseUp={saveRange}
        onKeyDown={e => {
          if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
          const k = e.key.toLowerCase();
          if (k === "b" || k === "i") { e.preventDefault(); saveRange(); toggleStyle(k === "b" ? "bold" : "italic"); }
        }}
        onFocus={() => { setMenu(null); setHint(""); }}
        style={{ ...EMAIL_FONT, minHeight: 320, maxHeight: 620, overflowY: "auto", padding: "14px 16px", cursor: "text" }} />
    </div>
  );
}

const stripFormatting = (t) => String(t || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/==(.+?)==/g, "$1");

// ── Small CSV parser (handles quotes, commas inside quotes, ; or , or tab) ──
function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/)[0] || "";
  const delim = [",", ";", "\t"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(c => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(c => c.trim() !== "")) rows.push(row);
  return rows;
}

function csvToContacts(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { contacts: [], error: "The file needs a header row and at least one contact." };
  const header = rows[0].map(h => h.trim().toLowerCase());
  const find = (re) => header.findIndex(h => re.test(h));
  const col = {
    email: find(/e-?mail/),
    company: find(/company|organi[sz]ation|^org|business|firm|employer/),
    name: find(/^(contact|name|full ?name|contact ?person|person|first ?name)/),
    website: find(/web|url|site|domain/),
    phone: find(/phone|tel|mobile/),
    notes: find(/capab|product|service|descr|activit|notes?|remark/),
    location: find(/city|location|address|country|district/),
  };
  if (col.email === -1) return { contacts: [], error: "No 'email' column found in the header row." };
  const get = (r, k) => (col[k] >= 0 ? (r[col[k]] || "").trim() : "");
  const seen = new Set();
  const contacts = [];
  for (const r of rows.slice(1)) {
    const email = get(r, "email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seen.has(email)) continue;
    seen.add(email);
    contacts.push({ email, company: get(r, "company"), name: get(r, "name"), website: get(r, "website"), location: get(r, "location"), phone: get(r, "phone"), notes: get(r, "notes") });
  }
  return { contacts, error: contacts.length ? "" : "No valid email addresses found." };
}

// ── Contact lists from a PDF ────────────────────────────────────────────────
// The PDF is read in the browser with PDF.js (loaded on demand from a CDN, so no install is needed).
// Tables with a header row (Company · Email · Phone · …) are read exactly, without AI.
// Other PDFs (brochures, directories) are sent as text to the free AI, which may only use emails found in the PDF.
const PDFJS_BASE = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/";
let pdfjsPromise = null;
function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(/* @vite-ignore */ PDFJS_BASE + "pdf.min.mjs")
      .then(m => { m.GlobalWorkerOptions.workerSrc = PDFJS_BASE + "pdf.worker.min.mjs"; return m; })
      .catch(e => { pdfjsPromise = null; throw new Error("Could not load the PDF reader — check the internet connection. (" + e.message + ")"); });
  }
  return pdfjsPromise;
}
// Returns rows of cells ({ s: text, x: position }) in reading order, page by page.
async function pdfToRows(file) {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
  const rows = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0 }));
    const rs = [];
    for (const it of items) { const r = rs.find(r => Math.abs(r.y - it.y) < 3); if (r) r.items.push(it); else rs.push({ y: it.y, items: [it] }); }
    rs.sort((a, b) => b.y - a.y);
    for (const r of rs) {
      r.items.sort((a, b) => a.x - b.x);
      const cells = []; let end = null;
      for (const it of r.items) {
        if (end !== null && it.x - end <= 12 && cells.length) { const c = cells[cells.length - 1]; c.s += (it.x - end > 1 && !c.s.endsWith(" ") ? " " : "") + it.s; }
        else cells.push({ s: it.s, x: it.x });
        end = it.x + it.w;
      }
      rows.push({ cells });
    }
    rows.push({ cells: [] });
  }
  return rows;
}
const rowsToText = (rows) => rows.map(r => r.cells.map(c => c.s.trim()).join(" | ")).join("\n");
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PDF_COLS = [
  ["email", /e-?mail/i],
  ["phone", /phone|tel\b|telephone|mobile|fax/i],
  ["website", /web|url|site|homepage/i],
  ["location", /address|city|location|country|region/i],
  ["name", /contact|person/i],
  ["notes", /capab|product|service|descr|activit|business|speciali|industry|remark/i],
  ["company", /company|firm|organi[sz]ation|supplier|vendor|manufacturer|name/i],
];
// Table with a header row → one contact per row that has an email; wrapped cells are joined by column position.
function rowsToContacts(rows) {
  let header = null, cur = null; const out = [];
  for (const { cells } of rows) {
    if (!cells.length) continue;
    const isHeader = cells.some(c => /^\s*e-?mail/i.test(c.s)) && !cells.some(c => EMAIL_RE.test(c.s));
    if (isHeader) {
      header = cells.map(c => { const hit = PDF_COLS.find(([, re]) => re.test(c.s)); return { key: hit ? hit[0] : null, x: c.x }; }).sort((a, b) => a.x - b.x);
      cur = null; continue;
    }
    if (!header) continue;
    const colOf = (x) => { let k = header[0]; for (const h of header) if (h.x <= x + 6) k = h; return k.key; };
    if (cells.some(c => EMAIL_RE.test(c.s))) { cur = {}; out.push(cur); }
    if (!cur) continue;
    for (const c of cells) { const key = colOf(c.x); if (key) cur[key] = cur[key] ? `${cur[key]} ${c.s.trim()}` : c.s.trim(); }
  }
  const seen = new Set();
  return out.map(r => {
    const m = String(r.email || "").match(EMAIL_RE);
    const t = (k) => String(r[k] || "").replace(/\s+/g, " ").trim();
    return { company: t("company"), name: t("name"), email: m ? m[0].toLowerCase() : "", phone: t("phone"), website: t("website"), location: t("location"), notes: t("notes") };
  }).filter(r => r.email && !seen.has(r.email) && seen.add(r.email));
}
// Last resort without AI: every email in the text, with the company taken from the same line.
function textToContacts(rows) {
  const seen = new Set(), out = [];
  for (const { cells } of rows) {
    const line = cells.map(c => c.s).join(" | ");
    const m = line.match(EMAIL_RE); if (!m) continue;
    const email = m[0].toLowerCase(); if (seen.has(email)) continue; seen.add(email);
    const phone = (line.match(/\+?\d[\d\s\-()/]{6,}\d/) || [""])[0].trim();
    const website = (line.match(/(https?:\/\/|www\.)[^\s|,]+/i) || [""])[0];
    const company = (cells.map(c => c.s.trim()).find(s => s && !EMAIL_RE.test(s) && s !== phone && s !== website && !/^\+?\d/.test(s)) || "");
    out.push({ company, name: "", email, phone, website, location: "", notes: "" });
  }
  return out;
}

// ── Shrinking big PDFs in the browser before upload ─────────────────────────
// Each page is redrawn as a good-quality JPEG (150 dpi first, lower only if still too big)
// and put into a new PDF. Fine for scans, certificates and brochures; text in the copy is no longer selectable.
function jpegPagesToPdf(pages) {
  const enc = new TextEncoder(); const chunks = []; const offsets = []; let len = 0;
  const push = (d) => { const b = typeof d === "string" ? enc.encode(d) : d; chunks.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); body(); push("\nendobj\n"); };
  const n = pages.length, size = 3 * n + 3;
  push("%PDF-1.4\n%âãÏÓ\n");
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => push(`<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`));
  pages.forEach((p, i) => {
    const pg = 3 + i * 3, w = p.w.toFixed(2), h = p.h.toFixed(2), cs = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    obj(pg, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${pg + 2} 0 R >> >> /Contents ${pg + 1} 0 R >>`));
    obj(pg + 1, () => { push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`); });
    obj(pg + 2, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`);
      push(p.jpg); push("\nendstream");
    });
  });
  const xref = len;
  let x = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let k = 1; k < size; k++) x += String(offsets[k]).padStart(10, "0") + " 00000 n \n";
  push(x + `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}
async function compressPdf(file, maxBytes, onProgress) {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
  const steps = [[150, 0.82], [125, 0.75], [100, 0.68], [80, 0.6]];   // [dpi, JPEG quality] — best first
  let last = null;
  for (const [dpi, q] of steps) {
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (onProgress) onProgress(i, doc.numPages, dpi);
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: dpi / 72 });
      const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, canvas: c, viewport: vp }).promise;
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", q));
      pages.push({ w: base.width, h: base.height, pw: c.width, ph: c.height, jpg: new Uint8Array(await blob.arrayBuffer()) });
      c.width = c.height = 0; page.cleanup();
    }
    last = jpegPagesToPdf(pages);
    if (last.size <= maxBytes) return new File([last], file.name, { type: "application/pdf" });
  }
  throw new Error(`still ${(last.size / 1048576).toFixed(1)} MB after compressing — too large to attach`);
}

function fill(tpl, r, senderName, product, html = false) {
  const v = (x) => (html ? escHtml(x) : String(x ?? ""));
  const company = r.company || "your organisation";
  const name = r.name || (r.company ? `${r.company} team` : "Sir/Madam");
  return (tpl || "")
    .split("{{company}}").join(v(company))
    .split("{{name}}").join(v(name))
    .split("{{personal_line}}").join(v(r.personal_line || ""))
    .split("{{sender_name}}").join(v(senderName || ""))
    .split("{{product}}").join(v(product || "[product]"));
}

// Email Outreach agent. `handoff` = { leads, product, ts } sent over from Vendor Finder.
export default function AIAgentTab({ user, apiBase, apiKey, ui, handoff }) {
  const { Card, Btn, AsyncBtn, Input, COLORS } = ui;
  const agentUrl = apiBase.replace(/api\.php$/, "ai-agent.php");

  const [settings, setSettings] = useState(null);
  const [sender, setSender] = useState(null);       // { email, via, error } — the Gmail address emails go out from
  const [dragOver, setDragOver] = useState(false);
  const [limits, setLimits] = useState(null);
  const [features, setFeatures] = useState({ web_search: false, ai: false, ai_batch: 60 });
  const [mode, setMode] = useState("csv");            // "csv" | "db" | "web"
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("Bangladesh");
  const [count, setCount] = useState(15);
  const [csvInfo, setCsvInfo] = useState({ name: "", contacts: [], error: "" });
  const [leads, setLeads] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [previewId, setPreviewId] = useState(null);
  const [busyMsg, setBusyMsg] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  async function call(action, { method = "POST", body, form } = {}) {
    const url = `${agentUrl}?action=${action}&apikey=${encodeURIComponent(apiKey)}&user_id=${user.id}`;
    const opts = { method };
    if (form) { form.append("user_id", user.id); opts.body = form; }
    else if (method === "POST") {
      opts.headers = { "Content-Type": "application/json" };
      opts.body = JSON.stringify({ user_id: user.id, ...(body || {}) });
    }
    let res, data;
    try { res = await fetch(url, opts); } catch { throw new Error("Could not reach the server. Check your internet connection."); }
    const text = await res.text();
    try { data = JSON.parse(text); } catch { throw new Error(`Server returned an unexpected response (HTTP ${res.status}).`); }
    if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function run(label, fn) {
    setError(""); setNotice(""); setBusyMsg(label);
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusyMsg(""); }
  }

  useEffect(() => {
    run("Loading AI Agent…", async () => {
      const d = await call("get_settings", { method: "GET" });
      setSettings({ ...d.settings, body: toHtmlBody(d.settings.body) }); setLimits(d.limits);
      setSender(d.sender || null);
      if (d.features) setFeatures(d.features);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vendors arriving from Vendor Finder: load them and put the product into {{product}}.
  useEffect(() => {
    if (!handoff || !handoff.ts) return;
    receiveLeads(handoff.leads || []);
    const product = String(handoff.product || "").split("\n").map(x => x.trim()).filter(Boolean).join("; ");
    if (product) setSettings(s => (s ? { ...s, product } : s));
    setNotice(`${(handoff.leads || []).length} vendor(s) from Vendor Finder are ready below. The product is filled into {{product}} — check the email, then send.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoff && handoff.ts, !!settings]);

  function applyQuoteTemplate() {
    if (settings.body && settings.body.trim() && settings.body !== QUOTE_BODY &&
        !window.confirm("Replace the current subject and email text with the quotation request template?")) return;
    setSettings(s => ({ ...s, subject: QUOTE_SUBJECT, body: QUOTE_BODY }));
  }

  async function loadHistory() {
    const d = await call("history", { method: "GET" });
    setHistory(d.history || []);
  }

  function receiveLeads(raw) {
    const list = raw.map(withRowId);
    setLeads(list);
    setSelected(new Set(list.filter(l => !l.unsubscribed && !l.last_contacted).map(l => l._id)));
    setPreviewId(list[0]?._id || null);
    if (!list.length) setNotice("No clients with a published email address were found. Try a broader description.");
  }

  async function saveSettings(patch = {}) {
    const d = await call("save_settings", { body: { settings: { ...settings, ...patch } } });
    setSettings({ ...d.settings, body: toHtmlBody(d.settings.body) });
    setSavedFlash(true); setTimeout(() => setSavedFlash(false), 1800);
  }

  const findLeads = () => run("AI is searching the web for potential clients — this can take 1–3 minutes…", async () => {
    await saveSettings();
    const d = await call("find_leads", { body: { query, country, count } });
    receiveLeads(d.leads || []);
  });

  const analyseCsv = (useAi) => run(useAi ? "The free AI is rating how likely each company can supply your product (about 20 seconds per 15 contacts)…" : "Loading list…", async () => {
    if (!useAi) { receiveLeads(csvInfo.contacts.map(c => ({ ...c, fit_score: 0, fit_reason: "", personal_line: "" }))); return; }
    await saveSettings();
    const d = await call("score_csv", { body: { rows: csvInfo.contacts, product: settings.product || "" } });
    receiveLeads(d.leads || []);
  });

  function onCsvFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") { e.target.value = ""; readContactPdf(file); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const { contacts, error: err } = csvToContacts(String(reader.result || ""));
      setCsvInfo({ name: file.name, contacts: contacts.slice(0, 200), error: err || (contacts.length > 200 ? "Only the first 200 contacts will be used." : "") });
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  // Contact list from a PDF (table → read exactly; anything else → free AI picks out the contacts).
  function readContactPdf(file) {
    run(`Reading ${file.name}…`, async () => {
      const rows = await pdfToRows(file);
      if (!rows.some(r => r.cells.length)) throw new Error("This PDF has no readable text (it may be a scanned image). Use a PDF with real text, or a CSV.");
      let contacts = rowsToContacts(rows), how = "read from the table";
      if (!contacts.length) {
        if (features.ai) {
          setBusyMsg("No table header found — the free AI is picking out the contacts…");
          const d = await call("extract_contacts", { body: { text: rowsToText(rows) } });
          contacts = d.contacts || []; how = "picked out by the AI (only emails that are in the PDF)";
        } else { contacts = textToContacts(rows); how = "found by email address"; }
      }
      if (!contacts.length) throw new Error("No email addresses were found in this PDF.");
      setCsvInfo({ name: file.name, contacts: contacts.slice(0, 200), error: contacts.length > 200 ? "Only the first 200 contacts will be used." : "" });
      setNotice(`${contacts.length} contact(s) ${how}. Check them with “Use list without AI”, or let the AI rate them.`);
    });
  }

  // Attachments: several PDFs, by button (multi-select) or drag & drop. Uploaded one at a time.
  function removePdf(p) {
    if (!window.confirm(`Remove the attachment "${p.name}"?`)) return;
    run("Removing attachment…", async () => {
      const d = await call("remove_pdf", { body: { id: p.id } });
      setSettings(s => ({ ...s, pdfs: d.pdfs || [] }));
      setNotice(`Removed: ${p.name}`);
    });
  }

  function addPdfs(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const allPdfs = files.filter(f => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    const skipped = files.length - allPdfs.length;
    if (!allPdfs.length) { setError("Only PDF files can be attached."); return; }
    // Skip files that are already attached (same name), and the same file picked twice.
    const have = new Set(pdfList.map(p => p.name.toLowerCase()));
    const dupes = [], pdfs = [];
    for (const f of allPdfs) { const k = f.name.toLowerCase(); if (have.has(k)) dupes.push(f.name); else { have.add(k); pdfs.push(f); } }
    if (!pdfs.length) { setError(`Already attached: ${dupes.join(", ")}`); return; }
    const MB = 1048576, PER_FILE = 9.5 * MB, TOTAL = 18 * MB;
    run(`Uploading ${pdfs.length} PDF${pdfs.length > 1 ? "s" : ""}…`, async () => {
      const added = [], failed = [], shrunk = [];
      let total = pdfList.reduce((t, p) => t + (p.size || 0), 0);
      for (let i = 0; i < pdfs.length; i++) {
        let f = pdfs[i];
        try {
          // Too big for one file, or for the email in total → shrink it first (in this browser).
          const room = Math.min(PER_FILE, TOTAL - total);
          if (room < 0.3 * MB) throw new Error("no room left — all attachments together must stay under 18 MB");
          if (f.size > room) {
            const before = f.size;
            f = await compressPdf(f, room, (pg, n, dpi) =>
              setBusyMsg(`Compressing ${pdfs[i].name} (${(before / MB).toFixed(1)} MB) — page ${pg} of ${n}${dpi < 150 ? ", smaller" : ""}…`));
            shrunk.push(`${f.name}: ${(before / MB).toFixed(1)} → ${(f.size / MB).toFixed(1)} MB`);
          }
          setBusyMsg(`Uploading PDF ${i + 1} of ${pdfs.length}: ${f.name}`);
          const form = new FormData();
          form.append("file", f, f.name);
          const d = await call("upload_pdf", { form });
          setSettings(s => ({ ...s, pdfs: d.pdfs || [] }));
          total += f.size; added.push(f.name);
        } catch (e) { failed.push(`${pdfs[i].name}: ${e.message}`); }
      }
      if (added.length) setNotice(`Attached ${added.length} PDF${added.length > 1 ? "s" : ""}.`
        + (shrunk.length ? ` Compressed: ${shrunk.join(" · ")}.` : "") + (skipped ? ` ${skipped} non-PDF file(s) skipped.` : "") + (dupes.length ? ` Skipped (already attached): ${dupes.join(", ")}.` : ""));
      if (failed.length) throw new Error("Not attached — " + failed.join(" · "));
    });
  }
  const uploadPdf = (e) => { const files = e.target.files; addPdfs(files); e.target.value = ""; };
  const pdfList = (settings && settings.pdfs) || [];
  // The AI opening line only goes into the email if the template contains {{personal_line}} — otherwise hide it.
  const usesLine = !!(settings && /\{\{personal_line\}\}/.test((settings.body || "") + (settings.subject || "")));
  const fmtSize = (b) => (!b ? "" : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

  const ticked = leads.filter(l => selected.has(l._id) && !l.unsubscribed);
  const sendable = ticked.filter(l => isEmail(l.email));
  const badEmails = ticked.length - sendable.length;

  const sendSelected = () => {
    if (!sendable.length) return;
    const ok = window.confirm(
      `Send this email to ${sendable.length} recipient${sendable.length > 1 ? "s" : ""}?\n\n` +
      `From: ${sender?.email || settings.from_name}\nSubject: ${settings.subject}\nAttachments: ${pdfList.length ? pdfList.map(p => p.name).join(", ") : "none"}\n\nThis cannot be undone.`
    );
    if (!ok) return;
    return run(`Sending ${sendable.length} email(s)… please keep this page open.`, async () => {
      await saveSettings();
      const d = await call("send", {
        body: { recipients: sendable.map(({ _id, ...l }) => ({ ...l, email: l.email.trim() })), subject: settings.subject, body: settings.body, product: settings.product || "" },
      });
      const byEmail = Object.fromEntries((d.results || []).map(r => [String(r.email).toLowerCase(), r]));
      setLeads(ls => ls.map(l => {
        const r = byEmail[String(l.email).trim().toLowerCase()];
        return r ? { ...l, send_status: r.status, send_error: r.error } : l;
      }));
      setSelected(new Set());
      setLimits(d.limits);
      setNotice(`Sent ${d.sent} of ${d.total} emails.`);
      if (showHistory) loadHistory();
    });
  };

  const preview = useMemo(() => leads.find(l => l._id === previewId), [leads, previewId]);

  function updateLead(id, patch) {
    setLeads(ls => ls.map(l => (l._id === id ? { ...l, ...patch } : l)));
  }
  // A changed email is a new recipient: clear the old "contacted / unsubscribed / sent" flags.
  function updateEmail(id, email) {
    updateLead(id, { email, last_contacted: null, unsubscribed: false, send_status: undefined, send_error: undefined });
  }
  function toggle(id) {
    setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function addContact() {
    const row = withRowId({ company: "", name: "", email: "", website: "", location: "", fit_score: 0, fit_reason: "", personal_line: "" });
    setLeads(ls => [row, ...ls]);
    setSelected(s => new Set(s).add(row._id));
    setPreviewId(row._id);
  }
  function removeLead(id) {
    setLeads(ls => ls.filter(l => l._id !== id));
    setSelected(s => { const n = new Set(s); n.delete(id); return n; });
  }

  // ── styles ──
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const h3 = { margin: "0 0 4px", fontSize: 16, color: COLORS.text };
  const field = { border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", fontSize: 14, color: COLORS.text, background: COLORS.card, width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
  const pill = (active) => ({ padding: "7px 14px", borderRadius: 999, border: `1px solid ${active ? COLORS.primary : COLORS.border}`, background: active ? COLORS.primaryBg : "transparent", color: active ? COLORS.primary : COLORS.textMuted, cursor: "pointer", fontSize: 13, fontWeight: 600 });
  const th = { textAlign: "left", padding: "8px 10px", fontSize: 12, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap" };
  const td = { textAlign: "left", padding: "8px 10px", fontSize: 13, color: COLORS.text, borderBottom: `1px solid ${COLORS.border}`, verticalAlign: "top" };
  const tag = (bg, color) => ({ display: "inline-block", padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 600, background: bg, color });

  if (!settings) {
    return (
      <div>
        <Card>
          <h3 style={h3}>🤖 AI Agent</h3>
          <div style={muted}>{busyMsg || error || "Loading…"}</div>
          {error && <div style={{ marginTop: 12 }}><Btn variant="ghost" onClick={() => window.location.reload()}>Retry</Btn></div>}
        </Card>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ textAlign: "left" }}>
        <div style={muted}>
          Load contacts, review them, then send your email with the PDF attached. Nothing is sent until you click <b>Send</b>.
          {limits && <> · Sent today: {limits.sent_today}/{limits.daily} · Max {limits.per_send} per send</>}
        </div>
      </div>

      {(busyMsg || error || notice) && (
        <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13,
          background: error ? COLORS.dangerBg : busyMsg ? COLORS.infoBg : COLORS.successBg,
          color: error ? COLORS.danger : busyMsg ? COLORS.info : COLORS.success }}>
          {busyMsg ? `⏳ ${busyMsg}` : error ? `⚠️ ${error}` : `✅ ${notice}`}
        </div>
      )}

      {/* STEP 1 — FIND CLIENTS */}
      <Card>
        <h3 style={h3}>1. Load contacts</h3>
        {features.web_search && (
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <button style={pill(mode === "csv")} onClick={() => setMode("csv")}>📄 Contact list (CSV or PDF)</button>
            <button style={pill(mode === "web")} onClick={() => setMode("web")}>🔍 AI web search (paid)</button>
          </div>
        )}
        {!features.ai && (
          <div style={{ fontSize: 13, color: COLORS.warning, marginBottom: 12 }}>
            ⚠️ AI is not set up yet: add your free Groq key (GROQ_API_KEY) to config.php on the server. You can still load lists and send emails without AI.
          </div>
        )}

        {mode === "web" && features.web_search ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted }}>What kind of clients are you looking for?</label>
              <textarea rows={2} style={{ ...field, marginTop: 6 }} value={query} onChange={e => setQuery(e.target.value)}
                placeholder="e.g. Garment and textile factories in Gazipur and Narayanganj that may need substations or generator backup" />
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div style={{ width: 200 }}><Input label="Country" value={country} onChange={e => setCountry(e.target.value)} /></div>
              <div style={{ width: 140 }}>
                <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted }}>How many</label>
                <select style={{ ...field, marginTop: 6 }} value={count} onChange={e => setCount(Number(e.target.value))}>
                  {[10, 15, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <Btn onClick={findLeads} disabled={!!busyMsg || query.trim().length < 5}>🔍 Find clients</Btn>
            </div>
            <div style={muted}>Uses the paid Claude key. Only companies with an email published on their own website or a public directory are included.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={muted}>
              <b>CSV</b> with a header row (needs an <b>email</b> column; optional: company, name, phone, website, address), or a <b>PDF</b> list of companies —
              a table with an Email column is read exactly; other PDFs are read by the free AI. Up to 200 contacts.
            </div>
            <label style={{ ...pill(true), display: "inline-block", width: "fit-content", cursor: "pointer" }}>
              📂 Choose CSV or PDF file
              <input type="file" accept=".csv,text/csv,.pdf,application/pdf" onChange={onCsvFile} style={{ display: "none" }} />
            </label>
            {csvInfo.name && (
              <div style={{ fontSize: 13, color: COLORS.text }}>
                {csvInfo.name}: <b>{csvInfo.contacts.length}</b> contacts
                {csvInfo.error && <span style={{ color: COLORS.warning }}> · {csvInfo.error}</span>}
              </div>
            )}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Btn onClick={() => analyseCsv(true)}
                disabled={!!busyMsg || !csvInfo.contacts.length || !features.ai || csvInfo.contacts.length > features.ai_batch}>
                🤖 Rate suppliers with AI (free)
              </Btn>
              <Btn variant="ghost" onClick={() => analyseCsv(false)} disabled={!!busyMsg || !csvInfo.contacts.length}>Use list without AI</Btn>
              <Btn variant="ghost" onClick={addContact} disabled={!!busyMsg}>✍️ Add a contact by hand</Btn>
            </div>
            {csvInfo.contacts.length > 0 && features.ai && (
              <div style={muted}>
                <b>Rate suppliers with AI</b> scores each company 1–10 on how likely it can supply the item in <b>Product / quotation item</b> (step 2)
                {settings.product ? <> — now: <i>{settings.product.length > 70 ? settings.product.slice(0, 70) + "…" : settings.product}</i></> : " — fill it in first for the best result"}.
              </div>
            )}
            {csvInfo.contacts.length > features.ai_batch && (
              <div style={{ fontSize: 12, color: COLORS.warning }}>
                The free AI rates up to {features.ai_batch} contacts at a time. Split the list into smaller files, or use it without AI.
              </div>
            )}
          </div>
        )}
      </Card>

      {/* STEP 2 — TEMPLATE + PDF */}
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3 style={h3}>2. Email template & attachment</h3>
          <Btn variant="ghost" onClick={applyQuoteTemplate}>📝 Use quotation request template</Btn>
        </div>
        <div style={{ ...muted, marginBottom: 12 }}>
          Placeholders (insert with “+ Placeholder” in the toolbar): {PLACEHOLDERS.map(p => <code key={p} style={{ marginRight: 8, color: COLORS.primary }}>{p}</code>)}
          — {"{{product}}"} is the item below, {"{{personal_line}}"} the AI-written opening sentence for each contact.
        </div>
        <div style={{ marginBottom: 12 }}>
          <Input label="Product / quotation item — fills {{product}}" value={settings.product || ""}
            placeholder="e.g. Full Set Spare parts BOGE KOMPRESSOREN_Model: DR21-2; Serial No.: 200001919; Matl. No.: 720000700"
            onChange={e => setSettings(s => ({ ...s, product: e.target.value }))} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted, display: "block", marginBottom: 6 }}>Sending from</label>
            <div title="All emails are sent from this Gmail account (set on the server). It cannot be changed here."
              style={{ ...field, background: "#f1f3f4", color: sender?.email ? COLORS.text : COLORS.warning, display: "flex", alignItems: "center", gap: 8, cursor: "not-allowed" }}>
              🔒 {sender?.email ? <span><b>{sender.email}</b>{sender.via ? <span style={{ color: COLORS.textMuted }}> · {sender.via}</span> : null}</span>
                : (sender?.error || "Sending email not set up yet")}
            </div>
          </div>
          <Input label="Subject" value={settings.subject} onChange={e => setSettings(s => ({ ...s, subject: e.target.value }))} />
        </div>
        <label style={{ fontSize: 13, fontWeight: 500, color: COLORS.textMuted }}>Email text</label>
        <span style={{ ...muted, marginLeft: 8 }}>Select words, then use the toolbar — just like Gmail. What you see here is exactly what is sent.</span>
        <RichEditor value={settings.body} COLORS={COLORS} placeholders={PLACEHOLDERS}
          onChange={html => setSettings(s => ({ ...s, body: html }))} />
        <div onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setDragOver(true); }}
          onDragEnter={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false); }}
          onDrop={e => { e.preventDefault(); setDragOver(false); addPdfs(e.dataTransfer.files); }}
          style={{ marginTop: 12, border: `2px dashed ${dragOver ? COLORS.primary : COLORS.border || "#dadce0"}`, borderRadius: 10,
            padding: 12, background: dragOver ? "#eef6ee" : "transparent", transition: "background .15s" }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ ...pill(pdfList.length > 0), display: "inline-block", cursor: "pointer" }}>
              📎 Attach PDFs
              <input type="file" accept="application/pdf,.pdf" multiple onChange={uploadPdf} style={{ display: "none" }} />
            </label>
            <span style={muted}>{dragOver ? "Drop the PDFs here…" : "…or drag & drop PDF files here. You can pick several at once (⌘/Ctrl-click). Up to 10 files, 18 MB in total — bigger PDFs are compressed automatically."}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: pdfList.length ? 10 : 6 }}>
            {pdfList.length === 0 && <span style={{ fontSize: 13, color: COLORS.warning }}>No PDF attached yet</span>}
            {pdfList.map(p => (
              <span key={p.id} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#f1f3f4", border: "1px solid #dadce0",
                borderRadius: 16, padding: "4px 6px 4px 12px", fontSize: 13, color: COLORS.text }}>
                📄 {p.name}{p.size ? <span style={{ color: COLORS.textMuted }}>({fmtSize(p.size)})</span> : null}
                <button type="button" title={`Remove ${p.name}`} onClick={() => removePdf(p)}
                  style={{ border: "none", background: "#e0e0e0", color: "#444", borderRadius: "50%", width: 20, height: 20,
                    lineHeight: "20px", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}>✕</button>
              </span>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
          <div style={{ flex: 1 }} />
          <AsyncBtn variant="ghost" onClick={() => run("Saving…", () => saveSettings())}>{savedFlash ? "✓ Saved" : "💾 Save template"}</AsyncBtn>
        </div>
      </Card>

      {/* STEP 3 — REVIEW & SEND */}
      {leads.length > 0 && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
            <div>
              <h3 style={h3}>3. Review and send</h3>
              <div style={muted}>{leads.length} found · {sendable.length} selected. Already-contacted and unsubscribed clients are unticked.</div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Btn variant="ghost" onClick={addContact}>+ Add contact</Btn>
              <Btn variant="ghost" onClick={() => setSelected(new Set(leads.filter(l => !l.unsubscribed).map(l => l._id)))}>Select all</Btn>
              <Btn variant="ghost" onClick={() => setSelected(new Set())}>Clear</Btn>
              <Btn onClick={sendSelected} disabled={!!busyMsg || !sendable.length || (limits && sendable.length > limits.per_send)}>
                📧 Send to {sendable.length} selected
              </Btn>
            </div>
          </div>
          {badEmails > 0 && (
            <div style={{ fontSize: 12, color: COLORS.danger, marginBottom: 8 }}>{badEmails} ticked row{badEmails > 1 ? "s have" : " has"} a missing or invalid email and won't be sent — fix it or untick.</div>
          )}
          {limits && sendable.length > limits.per_send && (
            <div style={{ fontSize: 12, color: COLORS.warning, marginBottom: 8 }}>You can send at most {limits.per_send} per click — untick some.</div>
          )}

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1050 }}>
              <thead>
                <tr>
                  <th style={th}></th><th style={th}>Company & contact (editable)</th><th style={th}>Email (editable)</th>
                  <th style={th}>Fit for product</th>{usesLine && <th style={th}>Opening line (editable)</th>}<th style={th}>Status</th><th style={th}></th>
                </tr>
              </thead>
              <tbody>
                {leads.map(l => (
                  <tr key={l._id} onClick={() => setPreviewId(l._id)}
                    style={{ background: previewId === l._id ? COLORS.primaryBg : "transparent", cursor: "pointer" }}>
                    <td style={td} onClick={e => e.stopPropagation()}>
                      <input type="checkbox" disabled={l.unsubscribed} checked={selected.has(l._id)} onChange={() => toggle(l._id)} />
                    </td>
                    <td style={td} onClick={e => e.stopPropagation()}>
                      <input style={{ ...field, fontWeight: 600, fontSize: 13, padding: "6px 10px", minWidth: 200 }} value={l.company || ""} placeholder="Company name"
                        onChange={e => updateLead(l._id, { company: e.target.value })} onFocus={() => setPreviewId(l._id)} />
                      <input style={{ ...field, fontSize: 12, padding: "5px 10px", marginTop: 6 }} value={l.name || ""} placeholder="Contact name (optional)"
                        onChange={e => updateLead(l._id, { name: e.target.value })} onFocus={() => setPreviewId(l._id)} />
                      {l.location && <div style={{ ...muted, marginTop: 4 }}>{l.location}</div>}
                      {l.phone && <div style={{ ...muted, marginTop: 2 }}>📞 {l.phone}</div>}
                      {l.notes && !l.fit_reason && <div style={{ ...muted, marginTop: 2, maxWidth: 260 }}>{l.notes}</div>}
                      {l.website && <a href={/^https?:/.test(l.website) ? l.website : `https://${l.website}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: COLORS.info }}>website</a>}
                      {l.source_url && <> · <a href={l.source_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: COLORS.info }}>where email was found</a></>}
                    </td>
                    <td style={td} onClick={e => e.stopPropagation()}>
                      <input type="email" style={{ ...field, fontSize: 13, padding: "6px 10px", minWidth: 210, borderColor: l.email && !isEmail(l.email) ? COLORS.danger : COLORS.border }}
                        value={l.email || ""} placeholder="name@company.com"
                        onChange={e => updateEmail(l._id, e.target.value)} onFocus={() => setPreviewId(l._id)} />
                      {l.email && !isEmail(l.email) && <div style={{ fontSize: 11, color: COLORS.danger, marginTop: 4 }}>Not a valid email</div>}
                    </td>
                    <td style={td} title={l.fit_reason}>
                      {l.fit_score ? <span style={tag(l.fit_score >= 7 ? COLORS.successBg : l.fit_score >= 4 ? COLORS.warningBg : COLORS.dangerBg, l.fit_score >= 7 ? COLORS.success : l.fit_score >= 4 ? COLORS.warning : COLORS.danger)}>{l.fit_score}/10</span> : "—"}
                      {l.fit_reason && <div style={{ ...muted, maxWidth: 180, marginTop: 4 }}>{l.fit_reason}</div>}
                    </td>
                    {usesLine && (
                    <td style={td} onClick={e => e.stopPropagation()}>
                      <textarea rows={2} style={{ ...field, fontSize: 12, minWidth: 260 }} value={l.personal_line || ""}
                        onChange={e => updateLead(l._id, { personal_line: e.target.value })} onFocus={() => setPreviewId(l._id)} />
                    </td>
                    )}
                    <td style={td}>
                      {l.send_status === "sent" && <span style={tag(COLORS.successBg, COLORS.success)}>Sent</span>}
                      {l.send_status === "failed" && <span style={tag(COLORS.dangerBg, COLORS.danger)} title={l.send_error}>Failed</span>}
                      {l.send_status === "skipped" && <span style={tag(COLORS.warningBg, COLORS.warning)}>Skipped</span>}
                      {!l.send_status && l.unsubscribed && <span style={tag(COLORS.dangerBg, COLORS.danger)}>Unsubscribed</span>}
                      {!l.send_status && !l.unsubscribed && l.last_contacted && <span style={tag(COLORS.warningBg, COLORS.warning)} title={l.last_contacted}>Contacted {String(l.last_contacted).slice(0, 10)}</span>}
                      {l.send_status === "failed" && l.send_error && <div style={{ ...muted, maxWidth: 160 }}>{l.send_error}</div>}
                    </td>
                    <td style={td} onClick={e => e.stopPropagation()}>
                      <button title="Remove this row" onClick={() => removeLead(l._id)}
                        style={{ border: "none", background: "transparent", color: COLORS.textMuted, cursor: "pointer", fontSize: 16 }}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview && (
            <div style={{ marginTop: 16, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 14, textAlign: "left" }}>
              <div style={{ ...muted, marginBottom: 6 }}>Preview for {preview.email || "(no email yet)"}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 8 }}>{stripFormatting(fill(settings.subject, preview, user.name, settings.product))}</div>
              <div className="pts-rich" style={{ ...EMAIL_FONT, background: "#fff", borderRadius: 6, padding: "10px 12px" }}
                dangerouslySetInnerHTML={{ __html: fill(settings.body, preview, user.name, settings.product, true) }} />
              <div style={{ ...muted, marginTop: 10 }}>📎 {pdfList.length ? pdfList.map(p => p.name).join(", ") : "No attachment"} · An unsubscribe link is added automatically at the bottom.</div>
            </div>
          )}
        </Card>
      )}

      {/* HISTORY */}
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={h3}>Sent history</h3>
          <AsyncBtn variant="ghost" onClick={async () => {
            if (showHistory) { setShowHistory(false); return; }
            try { await loadHistory(); setShowHistory(true); } catch (e) { setError(e.message); }
          }}>{showHistory ? "Hide" : "Show"}</AsyncBtn>
        </div>
        {showHistory && (
          history.length === 0 ? <div style={{ ...muted, marginTop: 8 }}>No emails sent yet.</div> : (
            <div style={{ overflowX: "auto", marginTop: 10 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
                <thead><tr><th style={th}>Date</th><th style={th}>Company</th><th style={th}>Email</th><th style={th}>Status</th><th style={th}>Sent by</th></tr></thead>
                <tbody>
                  {history.map(h => (
                    <tr key={h.id}>
                      <td style={td}>{String(h.sent_at).slice(0, 16)}</td>
                      <td style={td}>{h.company || "—"}</td>
                      <td style={td}>{h.email}</td>
                      <td style={td} title={h.error || ""}>
                        <span style={tag(h.status === "sent" ? COLORS.successBg : h.status === "failed" ? COLORS.dangerBg : COLORS.warningBg,
                          h.status === "sent" ? COLORS.success : h.status === "failed" ? COLORS.danger : COLORS.warning)}>{h.status}</span>
                      </td>
                      <td style={td}>{h.user_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </Card>
    </div>
  );
}
