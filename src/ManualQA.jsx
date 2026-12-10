import { useState, useEffect, useRef } from "react";
import { agentCall } from "./agents/agentKit.jsx";

// Manual Q&A (RAG) — upload a manual (PDF), then ask questions answered only from it.
//   1. The PDF's text is read in the browser (pdf.js), split into small chunks with page numbers.
//   2. Each chunk is embedded by the free Gemini embedding model and stored (ai-agent.php → rag_add).
//   3. A question is embedded too; the server finds the closest chunks and the free AI answers from them,
//      citing page numbers. Nothing is answered from outside the manual.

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

// Open a PDF and return the pdf.js document (kept alive so scanned pages can be rendered for OCR).
async function openPdf(file) {
  const pdfjs = await loadPdfJs();
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
}

// Pull the selectable text from one page, in reading order (top-to-bottom, left-to-right).
async function pageText(doc, p) {
  const tc = await (await doc.getPage(p)).getTextContent();
  const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5] }));
  const rows = [];
  for (const it of items) { const r = rows.find(r => Math.abs(r.y - it.y) < 3); if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] }); }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => r.items.sort((a, b) => a.x - b.x).map(i => i.s).join(" ")).join("\n");
}

// Render one page to a JPEG data URL (for OCR of scanned pages). Width capped to keep the upload small.
async function pageImage(doc, p) {
  const page = await doc.getPage(p);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2.2, 1600 / base.width);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
  return canvas.toDataURL("image/jpeg", 0.72);
}

// Split each page's text into overlapping chunks (~900 chars) tagged with the page number.
function chunkPages(pages, size = 900, overlap = 150) {
  const chunks = [];
  let ord = 0;
  for (const { page, text } of pages) {
    const clean = (text || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (clean.length < 20) continue;
    for (let i = 0; i < clean.length; i += (size - overlap)) {
      const piece = clean.slice(i, i + size).trim();
      if (piece.length >= 20) chunks.push({ page, ord: ord++, text: piece });
      if (i + size >= clean.length) break;
    }
  }
  return chunks;
}

export default function ManualQA({ user, apiBase, apiKey, ui }) {
  const { Card, Btn, COLORS } = ui;
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const field = { width: "100%", padding: "10px 12px", borderRadius: 10, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.text, fontFamily: "inherit", fontSize: 14, boxSizing: "border-box" };

  const [docs, setDocs] = useState(null);
  const [selected, setSelected] = useState(null);     // doc id to ask against
  const [error, setError] = useState("");
  const [up, setUp] = useState(null);                 // { stage, done, total, name }
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const [qa, setQa] = useState([]);                   // [{ q, answer, sources }]
  const [openSrc, setOpenSrc] = useState(null);
  const fileRef = useRef(null);
  const call = (action, body, ms) => agentCall(apiBase, apiKey, user, action, body, ms);

  async function loadDocs() {
    try { const d = await call("rag_docs", {}); setDocs(d.docs || []); if (!selected && (d.docs || []).some(x => x.ready)) setSelected(String((d.docs.find(x => x.ready) || {}).id)); }
    catch (e) { setError(e.message); setDocs([]); }
  }
  useEffect(() => { loadDocs(); /* eslint-disable-next-line */ }, []);

  async function onFile(e) {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") { setError("Please choose a PDF file."); return; }
    setError(""); setUp({ stage: "reading", done: 0, total: 0, name: file.name });
    try {
      const doc = await openPdf(file);
      const total = doc.numPages;
      // 1) Read selectable text from every page.
      const pages = [];
      for (let p = 1; p <= total; p++) {
        setUp({ stage: "reading", done: p, total, name: file.name });
        const text = await pageText(doc, p);
        pages.push({ page: p, text, needsOcr: text.replace(/\s/g, "").length < 15 });
      }
      // 2) For scanned pages (no text), OCR the page image with Gemini.
      const scanned = pages.filter(x => x.needsOcr);
      for (let i = 0; i < scanned.length; i++) {
        setUp({ stage: "ocr", done: i, total: scanned.length, name: file.name });
        try {
          const img = await pageImage(doc, scanned[i].page);
          const r = await call("rag_ocr", { image: img, page: scanned[i].page }, 90000);
          scanned[i].text = r.text || "";
        } catch (e) {
          if (/limit/i.test(e.message)) throw new Error(`OCR stopped at scanned page ${scanned[i].page}: ${e.message}`);
          scanned[i].text = ""; // skip an unreadable page, keep going
        }
      }
      const chunks = chunkPages(pages);
      if (!chunks.length) throw new Error("No readable text found in this PDF, even after OCR. The scan may be too low-quality to read.");
      // Create the manual record, then embed and store the chunks in batches.
      const { id } = await call("rag_create", { name: file.name.replace(/\.pdf$/i, ""), pages: pages.length });
      const BATCH = 40;
      for (let i = 0; i < chunks.length; i += BATCH) {
        setUp({ stage: "embedding", done: Math.min(i, chunks.length), total: chunks.length, name: file.name });
        await call("rag_add", { doc_id: id, chunks: chunks.slice(i, i + BATCH) }, 120000);
      }
      await call("rag_finish", { doc_id: id, pages: pages.length });
      setUp(null);
      await loadDocs();
      setSelected(String(id));
    } catch (err) {
      setError(err.message);
      setUp(null);
      loadDocs();
    }
  }

  async function ask() {
    const question = q.trim();
    if (!question || !selected) return;
    setAsking(true); setError(""); setQ("");
    const entry = { q: question, answer: null, sources: [] };
    setQa(prev => [entry, ...prev]);
    try {
      const r = await call("rag_ask", { doc_id: Number(selected), question }, 120000);
      setQa(prev => prev.map(x => x === entry ? { ...x, answer: r.answer, sources: r.sources || [] } : x));
    } catch (e) {
      setQa(prev => prev.map(x => x === entry ? { ...x, answer: null, error: e.message } : x));
    }
    setAsking(false);
  }

  async function del(doc) {
    if (!window.confirm(`Delete the manual "${doc.name}"? Its questions will no longer work.`)) return;
    try { await call("rag_delete", { doc_id: doc.id }); if (String(doc.id) === selected) setSelected(null); await loadDocs(); }
    catch (e) { setError(e.message); }
  }

  const ready = (docs || []).filter(d => d.ready && d.chunk_count > 0);
  const selDoc = (docs || []).find(d => String(d.id) === String(selected));
  const chip = (text, color, bg) => <span style={{ display: "inline-block", borderRadius: 10, padding: "2px 8px", fontSize: 12, color, background: bg, marginLeft: 6 }}>{text}</span>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <h2 style={{ margin: 0, fontSize: 20, color: COLORS.text }}>📚 Manual Q&A</h2>
        <div style={{ ...muted, marginTop: 6 }}>Upload a machine or spare-parts manual (PDF), then ask questions about it in plain language. Answers come only from the manual, with page numbers.</div>
      </Card>

      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}

      {/* Upload */}
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 240px" }}>
            <div style={{ fontWeight: 700, color: COLORS.text }}>➕ Add a manual</div>
            <div style={muted}>Any PDF — text or scanned. Scanned manuals are read with AI (slower). Large manuals take a few minutes.</div>
          </div>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" onChange={onFile} style={{ display: "none" }} />
          <Btn onClick={() => fileRef.current?.click()} disabled={!!up}>{up ? "⏳ Working…" : "📄 Choose PDF"}</Btn>
        </div>
        {up && (
          <div style={{ marginTop: 14 }}>
            <div style={{ ...muted, marginBottom: 6 }}>
              {up.stage === "reading" ? `Reading “${up.name}” — page ${up.done}${up.total ? " / " + up.total : ""}…`
                : up.stage === "ocr" ? `Scanned manual — reading page images with AI: ${up.done} / ${up.total}… (this part is slower)`
                : `Understanding the manual — ${up.done} / ${up.total} sections…`}
            </div>
            <div style={{ height: 8, background: COLORS.border, borderRadius: 5, overflow: "hidden" }}>
              <div style={{ height: 8, width: `${up.total ? Math.round((up.done / up.total) * 100) : 10}%`, background: COLORS.primary || "#65a30d", transition: "width .2s" }} />
            </div>
          </div>
        )}
      </Card>

      {/* Manuals list */}
      <Card>
        <h3 style={{ margin: "0 0 10px", fontSize: 16, color: COLORS.text }}>📁 Manuals</h3>
        {docs == null && <div style={muted}>Loading…</div>}
        {docs && !docs.length && <div style={{ color: COLORS.textMuted, fontSize: 14 }}>No manuals yet. Add one above to get started.</div>}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {(docs || []).map(d => {
            const isSel = String(d.id) === String(selected);
            const usable = d.ready && d.chunk_count > 0;
            return (
              <div key={d.id} onClick={() => usable && setSelected(String(d.id))}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 10, cursor: usable ? "pointer" : "default",
                  border: `1px solid ${isSel ? (COLORS.primary || "#65a30d") : COLORS.border}`, background: isSel ? (COLORS.primaryBg || "#f7fee7") : COLORS.card }}>
                <div style={{ fontSize: 20 }}>📘</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</div>
                  <div style={muted}>
                    {d.pages ? `${d.pages} pages` : ""}{d.pages ? " · " : ""}{d.chunk_count} sections
                    {d.created_by_name ? ` · added by ${d.created_by_name}` : ""}
                    {!usable && chip("⏳ incomplete — delete & re-upload", "#b45309", "#fef3c7")}
                    {isSel && usable && chip("✓ asking this one", "#15803d", "#dcfce7")}
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); del(d); }} title="Delete manual"
                  style={{ border: `1px solid ${COLORS.border}`, background: COLORS.card, borderRadius: 8, padding: "6px 10px", cursor: "pointer", fontFamily: "inherit", fontSize: 13, color: COLORS.danger }}>🗑</button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Ask */}
      <Card>
        <h3 style={{ margin: "0 0 10px", fontSize: 16, color: COLORS.text }}>💬 Ask the manual</h3>
        {!ready.length ? (
          <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Add a manual first, then you can ask questions about it here.</div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
              <span style={muted}>Manual:</span>
              <select value={selected || ""} onChange={e => setSelected(e.target.value)} style={{ ...field, width: "auto", maxWidth: "100%" }}>
                {ready.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <textarea value={q} onChange={e => setQ(e.target.value)} rows={2} placeholder={`e.g. "What is the oil change interval?" — ${selDoc ? selDoc.name : ""}`}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } }}
                style={{ ...field, resize: "vertical" }} />
              <Btn onClick={ask} disabled={asking || !q.trim()}>{asking ? "⏳" : "Ask"}</Btn>
            </div>
            <div style={{ ...muted, marginTop: 6 }}>Answers come only from this manual, with page numbers. Press Enter to ask.</div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
              {qa.map((item, idx) => (
                <div key={idx} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 14 }}>
                  <div style={{ fontWeight: 600, color: COLORS.text }}>🙋 {item.q}</div>
                  <div style={{ marginTop: 8 }}>
                    {item.answer == null && !item.error && <span style={muted}>⏳ Searching the manual…</span>}
                    {item.error && <span style={{ color: COLORS.danger, fontSize: 13 }}>⚠️ {item.error}</span>}
                    {item.answer != null && <div style={{ color: COLORS.text, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{item.answer}</div>}
                  </div>
                  {item.sources && item.sources.length > 0 && (
                    <div style={{ marginTop: 10 }}>
                      <div style={muted}>📎 From these pages:</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                        {item.sources.map((s, i) => (
                          <button key={i} onClick={() => setOpenSrc(openSrc === `${idx}-${i}` ? null : `${idx}-${i}`)}
                            style={{ border: `1px solid ${COLORS.border}`, background: COLORS.card, borderRadius: 8, padding: "3px 10px", cursor: "pointer", fontFamily: "inherit", fontSize: 12, color: COLORS.text }}>
                            page {s.page}
                          </button>
                        ))}
                      </div>
                      {item.sources.map((s, i) => openSrc === `${idx}-${i}` && (
                        <div key={i} style={{ ...muted, marginTop: 8, padding: "8px 10px", background: COLORS.primaryBg || "#f7fee7", borderRadius: 8, lineHeight: 1.5 }}>
                          <b>Page {s.page}:</b> “{s.snippet}…”
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
