// Shared helpers for the AI Agents tab: data loading, month maths, CSV and PDF export.

export const fmtMoney = (n) => { const v = Math.round(Number(n) || 0); return (v < 0 ? "-৳" : "৳") + Math.abs(v).toLocaleString("en-IN"); };

export function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// "2026-11" → { start: "2026-11-01", end: "2026-12-01" } (end is exclusive)
export function monthRange(ym) {
  const [y, m] = ym.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { start: `${ym}-01`, end: `${next}-01` };
}

export function monthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-GB", { month: "long", year: "numeric" });
}

// "2026-11" → "Nov 26"
export function shortMonth(ym) {
  const [y, m] = ym.split("-").map(Number);
  return `${new Date(y, m - 1, 1).toLocaleString("en-GB", { month: "short" })} ${String(y).slice(2)}`;
}

// The n months ending with ym, oldest first.
export function lastMonths(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export const inMonth = (date, ym) => {
  if (!date) return false;
  const { start, end } = monthRange(ym);
  const d = String(date).slice(0, 10);
  return d >= start && d < end;
};

// Read a table through the app's normal api.php.
export async function apiGet(apiBase, apiKey, table, filter = "") {
  const res = await fetch(`${apiBase}?table=${table}&apikey=${encodeURIComponent(apiKey)}${filter ? "&" + filter : ""}`);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Could not load ${table} (HTTP ${res.status})`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error(data?.error || `Could not load ${table}`);
  return data;
}

// Call an action on ai-agent.php.
// Gives up after `ms` so the screen never spins forever.
async function fetchWithTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctrl.signal }); }
  catch (e) {
    if (e.name === "AbortError") throw new Error(`No answer from the server after ${Math.round(ms / 1000)} seconds. The hosting may have stopped the script (time limit), or the AI service is very slow right now. Try again in a minute, with fewer files.`);
    throw new Error("Could not reach the server. Check your internet connection.");
  } finally { clearTimeout(t); }
}

export async function agentCall(apiBase, apiKey, user, action, body, ms = 150000) {
  const url = `${apiBase.replace(/api\.php$/, "ai-agent.php")}?action=${action}&apikey=${encodeURIComponent(apiKey)}&user_id=${user.id}`;
  const res = await fetchWithTimeout(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: user.id, ...(body || {}) }) }, ms);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(`Server returned an unexpected response (HTTP ${res.status}).`); }
  if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// Upload files (FormData) to an action on ai-agent.php.
export async function agentUpload(apiBase, apiKey, user, action, form, ms = 150000) {
  const url = `${apiBase.replace(/api\.php$/, "ai-agent.php")}?action=${action}&apikey=${encodeURIComponent(apiKey)}&user_id=${user.id}`;
  form.append("user_id", user.id);
  const res = await fetchWithTimeout(url, { method: "POST", body: form }, ms);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(res.status === 413 ? "The files are too large for the server. Use fewer or smaller files." : `Server returned an unexpected response (HTTP ${res.status}).`); }
  if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// Shrink a phone photo to max 1600 px JPEG (smaller upload, still sharp enough to read a nameplate).
export function shrinkImage(file, maxSide = 1600) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(blob => resolve({ blob: blob || file, dataUrl: c.toDataURL("image/jpeg", 0.85) }), "image/jpeg", 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve({ blob: file, dataUrl: null }); };
    img.src = url;
  });
}

// ── CSV ─────────────────────────────────────────────────────────────────────
export function downloadCsv(filename, headers, rows) {
  const cell = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers, ...rows].map(r => r.map(cell).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }); // BOM so Excel reads ৳ and names correctly
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ── PDF (opens a print-ready page; choose "Save as PDF" in the print dialog) ──
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function htmlTable(headers, rows, rightCols = []) {
  const th = headers.map((h, i) => `<th${rightCols.includes(i) ? ' class="r"' : ""}>${esc(h)}</th>`).join("");
  const body = rows.length
    ? rows.map(r => `<tr>${r.map((c, i) => `<td${rightCols.includes(i) ? ' class="r"' : ""}>${c && c.__html ? c.__html : esc(c)}</td>`).join("")}</tr>`).join("")
    : `<tr><td colspan="${headers.length}" class="empty">No data</td></tr>`;
  return `<table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`;
}

// Simple report (title, tiles, table sections) — downloaded straight away as a colourful PDF file.
export async function openPdfReport({ title, subtitle = "", tiles = [], sections = [], filename, onePage = false }) {
  const tileHtml = tiles.length
    ? `<div class="tiles">${tiles.map(t => `<div class="tile"><div class="tl">${esc(t.label)}</div><div class="tv">${esc(t.value)}</div></div>`).join("")}</div>` : "";
  const secHtml = sections.map(s => `<h2>${esc(s.heading)}</h2>${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}${s.html}`).join("");
  const css = `
    .ppsr{font-family:Arial,Helvetica,sans-serif !important;color:#1f2937;font-size:11px;line-height:1.35;background:#fff;width:794px}
    .ppsr *{box-sizing:border-box;font-family:inherit;line-height:inherit;letter-spacing:normal}
    .ppsr .head{background:linear-gradient(135deg,#365314,#65a30d 55%,#a3e635);color:#fff;padding:20px 26px}
    .ppsr .head h1{margin:0;font-size:20px} .ppsr .head p{margin:4px 0 0;opacity:.92}
    .ppsr .wrap{padding:14px 26px 20px}
    .ppsr h2{font-size:14px;margin:16px 0 7px;color:#365314;border-bottom:2px solid #d9f99d;padding-bottom:4px}
    .ppsr table{width:100%;border-collapse:collapse;margin-bottom:6px}
    .ppsr th,.ppsr td{padding:5px 7px;text-align:left;vertical-align:top;border-bottom:1px solid #e5e7eb}
    .ppsr th{background:#f7fee7;color:#3f6212;font-size:10.5px;border-bottom:2px solid #bef264}
    .ppsr tr:nth-child(even) td{background:#fafafa} .ppsr td.r,.ppsr th.r{text-align:right} .ppsr td.empty{text-align:center;color:#888}
    .ppsr .tiles{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px}
    .ppsr .tile{flex:1 1 140px;border:1px solid #d9f99d;background:#f7fee7;border-radius:10px;padding:8px 12px}
    .ppsr .tl{color:#4b5563;font-size:10px} .ppsr .tv{font-size:16px;font-weight:800;margin-top:2px;color:#365314}
    .ppsr .note{color:#6b7280;margin:0 0 6px} .ppsr .foot{margin-top:14px;color:#9ca3af;font-size:9px}`;
  const html = `<div class="head"><h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div>
    <div class="wrap">${tileHtml}${secHtml}<p class="foot">Generated by PPS Office · AI Agents · ${esc(new Date().toLocaleString("en-GB"))}</p></div>`;
  try {
    await downloadPdfFromHtml({ html, css, onePage, filename: filename || `${String(title).replace(/[^\w\s()–-]/g, "").trim()}.pdf` });
  } catch (e) { alert("Could not make the PDF: " + e.message); }
}

// ── Small UI pieces ─────────────────────────────────────────────────────────
export function StatTile({ label, value, color, COLORS }) {
  return (
    <div style={{ border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "12px 16px", minWidth: 160, flex: "1 1 160px", textAlign: "left", background: COLORS.card }}>
      <div style={{ fontSize: 12, color: COLORS.textMuted }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: color || COLORS.text, marginTop: 4 }}>{value}</div>
    </div>
  );
}

export function DataTable({ headers, rows, rightCols = [], COLORS, minWidth = 600, empty = "No data for this month." }) {
  const th = { textAlign: "left", padding: "8px 10px", fontSize: 12, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap" };
  const td = { textAlign: "left", padding: "8px 10px", fontSize: 13, color: COLORS.text, borderBottom: `1px solid ${COLORS.border}`, verticalAlign: "top" };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth }}>
        <thead><tr>{headers.map((h, i) => <th key={i} style={{ ...th, textAlign: rightCols.includes(i) ? "right" : "left" }}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0
            ? <tr><td colSpan={headers.length} style={{ ...td, textAlign: "center", color: COLORS.textMuted }}>{empty}</td></tr>
            : rows.map((r, ri) => (
              <tr key={ri}>{r.map((c, ci) => <td key={ci} style={{ ...td, textAlign: rightCols.includes(ci) ? "right" : "left" }}>{c}</td>)}</tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export const field = (COLORS) => ({ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", fontSize: 14, color: COLORS.text, background: COLORS.card, boxSizing: "border-box", fontFamily: "inherit" });

// ── Real PDF download (no print dialog) ─────────────────────────────────────
// The report HTML is drawn off-screen at A4 width, turned into images (html-to-image, loaded from a CDN on first use,
// so nothing has to be installed), cut into A4 pages between rows — never through the middle of a row —
// and saved as a .pdf file. Colours are kept exactly as on screen.
const HTML_TO_IMAGE_URL = "https://cdn.jsdelivr.net/npm/html-to-image@1.11.13/+esm";
let htmlToImagePromise = null;
function loadHtmlToImage() {
  if (!htmlToImagePromise) {
    htmlToImagePromise = import(/* @vite-ignore */ (typeof window !== "undefined" && window.__HTML_TO_IMAGE_URL) || HTML_TO_IMAGE_URL)
      .catch(e => { htmlToImagePromise = null; throw new Error("Could not load the PDF maker — check the internet connection. (" + e.message + ")"); });
  }
  return htmlToImagePromise;
}

// Minimal PDF writer: one JPEG per page.
export function jpegPagesToPdf(pages) {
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
    obj(pg + 1, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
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

export function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// html: the report body; css: styles written for `.ppsr` (the report root). Elements with class "newpage" start a new page.
// onePage: shrink the report to fit a single A4 page when it is only a little too tall (down to 55% size).
export async function downloadPdfFromHtml({ html, css, filename, onePage = false }) {
  const { toCanvas } = await loadHtmlToImage();
  const W = 794, H = Math.round(W * 297 / 210), MARGIN = 28;   // A4 at 96 dpi; top margin on continued pages
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-12000px;top:0;width:${W}px;background:#fff;z-index:-1;pointer-events:none`;
  host.innerHTML = `<style>${css}</style><div class="ppsr">${html}</div>`;
  document.body.appendChild(host);
  try {
    const root = host.querySelector(".ppsr");
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const top0 = root.getBoundingClientRect().top;
    root.style.paddingBottom = "12px";   // keep the last line (and its margin) inside the picture
    const total = Math.ceil(Math.max(root.scrollHeight, root.getBoundingClientRect().height)) + 4;
    const at = (el) => Math.round(el.getBoundingClientRect().top - top0);
    const cuts = [...root.querySelectorAll("tr, h2, h3, .eval, .tiles, .legend, .block")].map(at).filter(y => y > 0).sort((a, b) => a - b);
    const forced = [...root.querySelectorAll(".newpage")].map(at).filter(y => y > 0).sort((a, b) => a - b);

    // Page breaks: forced ones first, otherwise the last row/section start that still fits.
    const slices = []; let s = 0;
    const isForced = (y) => y === 0 || forced.includes(y);   // a new sheet starts at the very top of its page
    while (s < total) {
      const room = isForced(s) ? H : H - MARGIN;
      const f = forced.find(y => y > s + 20 && y <= s + room);
      let e;
      const nextForced = forced.find(y => y > s);
      if (f) e = f;
      else if (nextForced != null && nextForced - s <= room + 3) e = nextForced;   // allow 1–3 px of rounding
      else if (s + room >= total) e = total;
      else { const fit = cuts.filter(y => y > s + room * 0.4 && y <= s + room); e = fit.length ? fit[fit.length - 1] : s + room; }
      slices.push([s, e]); s = e;
    }

    const ratio = Math.min(2, 30000 / Math.max(1, total));   // browsers can't draw canvases taller than ~32 000 px
    const big = await toCanvas(root, { pixelRatio: ratio, backgroundColor: "#ffffff", width: W, height: total, cacheBust: true });

    if (onePage && total > H && H / total >= 0.55) {
      const k = H / total;
      const c = document.createElement("canvas");
      c.width = Math.round(W * ratio); c.height = Math.round(H * ratio);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      const dw = c.width * k;
      ctx.drawImage(big, 0, 0, big.width, big.height, (c.width - dw) / 2, 0, dw, c.height);
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.95));
      downloadBlob(jpegPagesToPdf([{ w: 595.28, h: 841.89, pw: c.width, ph: c.height, jpg: new Uint8Array(await blob.arrayBuffer()) }]), filename);
      return;
    }
    const pages = [];
    for (let i = 0; i < slices.length; i++) {
      const [a, b] = slices[i];
      const c = document.createElement("canvas");
      c.width = Math.round(W * ratio); c.height = Math.round(H * ratio);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      const off = isForced(a) ? 0 : MARGIN;
      ctx.drawImage(big, 0, Math.round(a * ratio), big.width, Math.round((b - a) * ratio), 0, Math.round(off * ratio), c.width, Math.round((b - a) * ratio));
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.92));
      pages.push({ w: 595.28, h: 841.89, pw: c.width, ph: c.height, jpg: new Uint8Array(await blob.arrayBuffer()) });
    }
    downloadBlob(jpegPagesToPdf(pages), filename);
  } finally {
    host.remove();
  }
}
