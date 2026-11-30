/* Shared by the local runner page and the public results page. */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const fmtTime = iso => { if (!iso) return ""; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dur = (a, b) => { if (!a || !b) return ""; const s = Math.max(0, (new Date(b) - new Date(a)) / 1000); return s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`; };
const pct = v => v == null ? "–" : (v * 1).toFixed(2);
const num = v => v == null ? "–" : Number(v).toLocaleString("en-US");

function statusTag(status, conclusion) {
  if (status !== "completed") return `<span class="tag q">${["queued", "waiting", "pending", "requested"].includes(status) ? "Queued" : "Running"}</span>`;
  if (conclusion === "success") return `<span class="tag ok">Completed</span>`;
  if (conclusion === "cancelled") return `<span class="tag n">Cancelled</span>`;
  return `<span class="tag r">Failed</span>`;
}

function callCell(d) {
  if (d.call === "W") return `<span class="tag w">Warning</span>`;
  if (d.call) return `<span class="tag r">${esc(d.call)}</span>`;
  if (d.missing > 0) return `<span class="tag w">Not evaluable</span>`;
  return `<span class="muted">None detected</span>`;
}

function sampleHTML(s) {
  const notEval = s.interpretation.filter(d => !d.call && d.missing > 0).map(d => d.drug);
  const q = s.qc;
  const facts = [
    ["Resistance profile", esc(s.drtype), s.drtype !== "Susceptible" ? "res" : ""],
    ["Lineage", esc(s.sub_lineage || "–"), ""],
    ["Spoligotype", s.spoligotype ? esc(s.spoligotype.family || "Unassigned") + (s.spoligotype.SIT ? ` · SIT ${esc(s.spoligotype.SIT)}` : "") : "–", ""],
    ["Median target depth", q.target_median_depth != null ? `${q.target_median_depth}×` : "– (VCF input)", ""],
    ["Reads mapped", q.num_reads_mapped != null ? `${num(q.num_reads_mapped)} (${q.percent_reads_mapped}%)` : "–", ""],
    ["Uncovered catalogue positions", num(s.missing_total), ""],
  ];
  let h = `<dl class="facts">${facts.map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`).join("")}</dl>`;
  if (notEval.length) h += `<p class="note"><b>Not evaluable (insufficient coverage):</b> ${notEval.map(esc).join(", ")}</p>`;
  if (s.notes.length) h += `<p class="note"><b>TB-Profiler notes:</b> ${s.notes.map(esc).join(" / ")}</p>`;

  h += `<div class="section"><h3>Drug resistance interpretation</h3><div class="tbl"><table>
    <tr><th>Drug</th><th>Interpretation</th><th>Resistance mechanism</th><th class="num">Uncovered positions</th><th>Comment</th></tr>
    ${s.interpretation.map(d => `<tr class="${!d.call && !d.missing ? "dim" : ""}"><td>${esc(d.drug.replace(/_/g, " "))}</td><td>${callCell(d)}</td>
      <td class="mono">${d.mechanisms.map(esc).join("<br>") || "–"}</td><td class="num">${d.missing || ""}</td><td class="small">${d.comments.map(esc).join("<br>")}</td></tr>`).join("")}
    </table></div></div>`;

  h += `<div class="section"><h3>Resistance-associated variants</h3>` + (s.dr_variants.length ? `<div class="tbl"><table>
    <tr><th>Gene</th><th>Change</th><th>Nucleotide</th><th class="num">Position</th><th class="num">Freq.</th><th class="num">Depth</th><th>Drug · WHO confidence</th></tr>
    ${s.dr_variants.map(v => `<tr><td class="mono"><i>${esc(v.gene)}</i></td><td class="mono">${esc(v.change)}</td><td class="mono">${esc(v.nt)}</td><td class="num">${num(v.pos)}</td>
      <td class="num">${pct(v.freq)}</td><td class="num">${v.depth ?? "–"}</td>
      <td class="small">${v.drugs.map(x => `${esc(x.drug)} · ${esc(x.confidence)}${x.level ? ` · ${esc(x.level).toLowerCase()} level` : ""}`).join("<br>")}</td></tr>`).join("")}</table></div>`
    : `<p class="muted small">No resistance-associated variants detected.</p>`) + `</div>`;

  const lin = s.lineage.length ? `<div class="tbl"><table><tr><th>Lineage</th><th class="num">Fraction</th><th>Family</th><th class="num">Barcode SNPs</th></tr>
    ${s.lineage.map(l => `<tr><td class="mono">${esc(l.lineage)}</td><td class="num">${(+l.fraction).toFixed(0)}%</td><td>${esc(l.family)}</td><td class="num">${l.support}</td></tr>`).join("")}</table></div>`
    : `<p class="muted small">Lineage not assigned.</p>`;
  const sp = s.spoligotype ? `<div class="tbl"><table>
      <tr><th>Spacer pattern (1–43)</th></tr><tr><td class="spol">${esc(s.spoligotype.binary)}</td></tr></table></div>
      <table><tr><th>Octal</th><th>SITVIT2 family</th><th>SIT</th></tr>
      <tr><td class="mono">${esc(s.spoligotype.octal)}</td><td>${esc(s.spoligotype.family || "Unassigned")}</td><td class="mono">${esc(s.spoligotype.SIT || "–")}</td></tr></table>`
    : `<p class="muted small">Not computed for this input.</p>`;
  h += `<div class="two"><div class="section"><h3>Lineage</h3>${lin}</div><div class="section"><h3>In silico spoligotype</h3>${sp}</div></div>`;

  if (s.targets.length) {
    const t = [...s.targets].sort((a, b) => a.median_depth - b.median_depth);
    const zero = t.filter(x => !x.median_depth).length;
    h += `<details><summary>Target gene coverage — ${s.targets.length} genes, ${zero} with zero depth</summary>
      <div class="cov">${t.map(x => `<div class="${!x.median_depth ? "z" : x.median_depth < 10 ? "l" : ""}" title="${x.pct_pass}% of bases pass depth filter"><span><i>${esc(x.gene)}</i></span><span>${x.median_depth}×</span></div>`).join("")}</div></details>`;
  }
  const varTable = vs => `<div class="tbl"><table><tr><th>Gene</th><th>Change</th><th>Type</th><th class="num">Freq.</th><th class="num">Depth</th><th>WHO confidence</th></tr>
    ${vs.map(v => `<tr><td class="mono"><i>${esc(v.gene)}</i></td><td class="mono">${esc(v.change)}</td><td class="small">${esc(String(v.type).replace(/_/g, " "))}</td><td class="num">${pct(v.freq)}</td><td class="num">${v.depth ?? "–"}</td>
    <td class="small">${v.confidence.map(c => `${esc(c.confidence)} (${c.drugs.map(esc).join(", ")})`).join("<br>") || "–"}</td></tr>`).join("")}</table></div>`;
  h += `<details><summary>Other variants in target genes — ${s.other_variants.length}</summary>${s.other_variants.length ? varTable(s.other_variants) : ""}</details>`;
  h += `<details><summary>Variants failing QC filters — ${s.qc_fail_variants.length}</summary>${s.qc_fail_variants.length ? varTable(s.qc_fail_variants) : ""}</details>`;
  h += `<details><summary>TB-Profiler text report</summary><pre>${esc(s.text_report)}</pre></details>`;
  h += `<p class="hint">TB-Profiler ${esc(s.pipeline.software_version)} · database ${esc(s.pipeline.db)} (${esc(s.pipeline.db_commit)}) · ${s.pipeline.software.map(x => esc(x.software)).join(", ")}</p>`;
  return h;
}
