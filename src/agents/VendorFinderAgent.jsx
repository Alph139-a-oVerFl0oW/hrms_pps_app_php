import { useState, useEffect } from "react";
import { agentCall, agentUpload, shrinkImage, downloadCsv, openPdfReport, htmlTable, esc, field as fieldStyle } from "./agentKit.jsx";

// Vendor Finder — searches the web (Tavily, free plan) for companies that can quote a product
// in a chosen country, then hands the chosen vendors to Email Outreach.

const TYPE_LABEL = { manufacturer: "Manufacturer", distributor: "Distributor / dealer", service: "Service partner", similar: "Similar product" };

export default function VendorFinderAgent({ user, apiBase, apiKey, ui, onHandoff }) {
  const { Card, Btn, Input, COLORS } = ui;
  const [product, setProduct] = useState({ maker: "", model: "", part_numbers: "", description: "" });
  const [country, setCountry] = useState("Germany");
  const [include, setInclude] = useState({ manufacturer: true, distributors: true, similar: true });
  const [files, setFiles] = useState([]);          // photos / PDFs: read by Gemini (not included in the report)
  const [vendors, setVendors] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [meta, setMeta] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [seconds, setSeconds] = useState(0);
  // Seconds counter while a step is running, so a slow answer doesn't look frozen.
  useEffect(() => {
    if (!busy) { setSeconds(0); return; }
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const field = fieldStyle(COLORS);
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const h3 = { margin: "0 0 4px", fontSize: 16, color: COLORS.text };
  const label = { fontSize: 13, fontWeight: 500, color: COLORS.textMuted };
  const set = (k) => (e) => setProduct(p => ({ ...p, [k]: e.target.value }));
  const productSummary = [
    [product.maker, product.model].filter(Boolean).join(" "),
    product.part_numbers && `Part / serial no.: ${product.part_numbers}`,
    product.description,
  ].filter(Boolean).join("\n");

  function onFiles(e) {
    const list = Array.from(e.target.files || []).slice(0, 10);
    e.target.value = "";
    list.forEach(async f => {
      if (f.type.startsWith("image/")) {
        const { blob, dataUrl } = await shrinkImage(f);
        setFiles(fs => [...fs, { name: f.name, image: dataUrl, blob }].slice(0, 10));
      } else if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        setFiles(fs => [...fs, { name: f.name, image: null, blob: f }].slice(0, 10));
      }
    });
  }

  // Gemini reads the nameplates / spec PDFs and fills in the product fields.
  async function readFiles() {
    setError(""); setInfo(""); setBusy("Gemini is reading your photos and PDFs — usually 15–60 seconds…");
    try {
      const form = new FormData();
      files.forEach(f => form.append("files[]", f.blob, f.image ? f.name.replace(/\.\w+$/, "") + ".jpg" : f.name));
      const d = await agentUpload(apiBase, apiKey, user, "read_product", form);
      const r = d.product || {};
      const desc = [r.product_type && !String(r.description || "").toLowerCase().includes(r.product_type.toLowerCase()) ? r.product_type : "", r.description].filter(Boolean).join(". ");
      setProduct(p => ({
        maker: r.maker || p.maker, model: r.model || p.model,
        part_numbers: r.part_numbers || p.part_numbers, description: desc || p.description,
      }));
      setInfo(`Filled in from ${d.files_read} file(s). Please check the details — especially numbers — before searching.`);
    } catch (e) { setError(e.message); } finally { setBusy(""); }
  }

  async function find() {
    setError(""); setBusy("Searching the web for vendors — this usually takes 30–60 seconds…");
    try {
      const d = await agentCall(apiBase, apiKey, user, "find_vendors", { product, country, include });
      const list = (d.vendors || []).map((v, i) => ({ ...v, _id: Date.now() + i }));
      setVendors(list);
      setSelected(new Set(list.filter(v => v.email).map(v => v._id)));
      setMeta({ searches: d.searches || 0, pages: d.pages_checked || 0, queries: d.queries || [], when: new Date() });
      if (!list.length) setError("No suitable vendors were found. Try fewer words in the product fields, or a different country.");
    } catch (e) { setError(e.message); } finally { setBusy(""); }
  }

  const update = (id, patch) => setVendors(vs => vs.map(v => v._id === id ? { ...v, ...patch } : v));
  const toggle = (id) => setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const remove = (id) => { setVendors(vs => vs.filter(v => v._id !== id)); setSelected(s => { const n = new Set(s); n.delete(id); return n; }); };
  const chosen = vendors.filter(v => selected.has(v._id));
  const titleText = `Vendors for ${[product.maker, product.model].filter(Boolean).join(" ") || "product"} in ${country}`;

  const csvRows = (list) => list.map(v => [v.company, TYPE_LABEL[v.type] || v.type, v.city, v.country, v.email, v.phone, v.website, v.source_url, v.relevance, v.reason]);
  const exportCsv = () => downloadCsv(`vendors-${country.toLowerCase().replace(/\s+/g, "-")}.csv`,
    ["Company", "Type", "City", "Country", "Email", "Phone", "Website", "Where email was found", "Relevance (1-10)", "Why"], csvRows(chosen.length ? chosen : vendors));
  const exportPdf = () => {
    const list = chosen.length ? chosen : vendors;
    const details = [["Manufacturer / brand", product.maker], ["Model / type", product.model],
                     ["Part / serial / material numbers", product.part_numbers], ["Description and specifications", product.description]]
                    .filter(([, v]) => String(v || "").trim());
    openPdfReport({
      title: titleText,
      subtitle: `Prepared ${new Date().toLocaleDateString("en-GB")} by ${user.name}`,
      sections: [
        { heading: "Product details", html: htmlTable(["", ""], details.map(([k, v]) => [{ __html: `<b>${esc(k)}</b>` }, v])).replace(/<thead>.*?<\/thead>/, "") },
        { heading: `Vendors (${list.length})`, note: "Emails were taken from each company's own web pages. Check them before sending.",
          html: htmlTable(["Company", "Type", "Location", "Contact email", "Phone", "Website", "Why"],
            list.map(v => [v.company, TYPE_LABEL[v.type] || v.type, [v.city, v.country].filter(Boolean).join(", "), v.email || "—", v.phone || "—", v.website, v.reason])) },
      ],
    });
  };
  const handoff = () => onHandoff({
    leads: chosen.filter(v => v.email).map(v => ({
      company: v.company, name: "", email: v.email, website: v.website,
      location: [v.city, v.country].filter(Boolean).join(", "),
      notes: `${TYPE_LABEL[v.type] || v.type}. ${v.reason}`, fit_score: v.relevance, fit_reason: v.reason, personal_line: "",
    })),
    product: productSummary,
  });

  const tag = (bg, color) => ({ display: "inline-block", padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 600, background: bg, color });
  const th = { textAlign: "left", padding: "8px 10px", fontSize: 12, color: COLORS.textMuted, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap" };
  const td = { textAlign: "left", padding: "8px 10px", fontSize: 13, color: COLORS.text, borderBottom: `1px solid ${COLORS.border}`, verticalAlign: "top" };
  const pill = { padding: "7px 14px", borderRadius: 999, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer", fontSize: 13, fontWeight: 600, display: "inline-block" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      {(busy || error || info) && (
        <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13,
          background: error ? COLORS.dangerBg : busy ? COLORS.infoBg : COLORS.successBg, color: error ? COLORS.danger : busy ? COLORS.info : COLORS.success }}>
          {busy ? `⏳ ${busy} (${seconds} s)` : error ? `⚠️ ${error}` : `✅ ${info}`}
        </div>
      )}

      <Card>
        <h3 style={h3}>1. Product</h3>
        <div style={{ ...muted, marginBottom: 12 }}>Upload nameplate photos or spec PDFs and click <b>Read from files</b>, or type the details yourself. The more exact the model and part numbers, the better the results.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <Input label="Manufacturer / brand" value={product.maker} onChange={set("maker")} placeholder="e.g. BOGE" />
          <Input label="Model / type" value={product.model} onChange={set("model")} placeholder="e.g. SR 475, DR21-2" />
          <Input label="Part / serial / material numbers" value={product.part_numbers} onChange={set("part_numbers")} placeholder="e.g. M5102077-2, 720000700" />
        </div>
        <div style={{ marginTop: 12 }}>
          <label style={label}>Description and specifications</label>
          <textarea rows={3} style={{ ...field, width: "100%", marginTop: 6 }} value={product.description} onChange={set("description")}
            placeholder="e.g. Piston air compressor, 475 l/min, 10 bar, 4.0 kW, 1150 rpm. Full set of spare parts needed." />
        </div>
        <div style={{ marginTop: 12 }}>
          <label style={label}>Nameplate photos and spec documents</label>
          <div style={{ ...muted, margin: "4px 0 8px" }}>Up to 10 photos or PDFs. The free Gemini AI reads them and fills in the fields above. They are not added to the PDF report.</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label style={pill}>📎 Add photos / PDF<input type="file" multiple accept="image/*,application/pdf,.pdf" onChange={onFiles} style={{ display: "none" }} /></label>
            <Btn onClick={readFiles} disabled={!!busy || !files.length}>🤖 Read from files</Btn>
          </div>
          {files.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {files.map((f, i) => (
                <div key={i} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 6, fontSize: 12, color: COLORS.text, display: "flex", alignItems: "center", gap: 6 }}>
                  {f.image ? <img src={f.image} alt="" style={{ width: 48, height: 36, objectFit: "cover", borderRadius: 4 }} /> : "📄"}
                  <span style={{ maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                  <button onClick={() => setFiles(fs => fs.filter((_, j) => j !== i))} style={{ border: "none", background: "transparent", cursor: "pointer", color: COLORS.textMuted }}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <h3 style={h3}>2. Where and what to look for</h3>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-end", marginTop: 8 }}>
          <div style={{ width: 220 }}><Input label="Country" value={country} onChange={e => setCountry(e.target.value)} /></div>
          {[["manufacturer", "Manufacturer & official offices"], ["distributors", "Distributors, dealers & spare-parts suppliers"], ["similar", "Companies with similar products"]].map(([k, l]) => (
            <label key={k} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: COLORS.text, cursor: "pointer", paddingBottom: 10 }}>
              <input type="checkbox" checked={include[k]} onChange={e => setInclude(s => ({ ...s, [k]: e.target.checked }))} /> {l}
            </label>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
          <Btn onClick={find} disabled={!!busy || !(product.maker || product.model || product.description.length >= 10)}>🔎 Find vendors</Btn>
          <span style={muted}>Uses about 6–10 of your 1,000 free Tavily searches per run.</span>
        </div>
      </Card>

      {vendors.length > 0 && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
            <div>
              <h3 style={h3}>3. Vendors found</h3>
              <div style={muted}>{vendors.length} found · {chosen.length} selected{meta && ` · ${meta.searches} searches, ${meta.pages} contact pages checked`}. Emails come from each company's own pages — check before sending.</div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Btn variant="ghost" onClick={exportCsv}>⬇ CSV</Btn>
              <Btn variant="ghost" onClick={exportPdf}>⬇ PDF</Btn>
              <Btn onClick={handoff} disabled={!chosen.some(v => v.email)}>📧 Email selected vendors</Btn>
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000 }}>
              <thead><tr>
                <th style={th}></th><th style={th}>Company (editable)</th><th style={th}>Type</th><th style={th}>Contact email (editable)</th>
                <th style={th}>Phone</th><th style={th}>Links</th><th style={th}>Fit</th><th style={th}></th>
              </tr></thead>
              <tbody>
                {vendors.map(v => (
                  <tr key={v._id}>
                    <td style={td}><input type="checkbox" checked={selected.has(v._id)} onChange={() => toggle(v._id)} /></td>
                    <td style={td}>
                      <input style={{ ...field, fontWeight: 600, fontSize: 13, padding: "6px 10px", minWidth: 200, width: "100%" }} value={v.company} onChange={e => update(v._id, { company: e.target.value })} />
                      <div style={{ ...muted, marginTop: 4 }}>{[v.city, v.country].filter(Boolean).join(", ")}</div>
                    </td>
                    <td style={td}><span style={tag(v.type === "similar" ? COLORS.warningBg : COLORS.infoBg, v.type === "similar" ? COLORS.warning : COLORS.info)}>{TYPE_LABEL[v.type] || v.type}</span></td>
                    <td style={td}>
                      <input style={{ ...field, fontSize: 13, padding: "6px 10px", minWidth: 210, width: "100%" }} value={v.email} placeholder="No email found" onChange={e => update(v._id, { email: e.target.value.trim() })} />
                    </td>
                    <td style={td}>{v.phone || "—"}</td>
                    <td style={td}>
                      <a href={v.website} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: COLORS.info }}>website</a>
                      {v.source_url && <><br /><a href={v.source_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: COLORS.info }}>where email was found</a></>}
                    </td>
                    <td style={td} title={v.reason}>
                      <span style={tag(v.relevance >= 7 ? COLORS.successBg : COLORS.warningBg, v.relevance >= 7 ? COLORS.success : COLORS.warning)}>{v.relevance}/10</span>
                      <div style={{ ...muted, maxWidth: 220, marginTop: 4 }}>{v.reason}</div>
                    </td>
                    <td style={td}><button title="Remove" onClick={() => remove(v._id)} style={{ border: "none", background: "transparent", color: COLORS.textMuted, cursor: "pointer", fontSize: 16 }}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
