/* Shared by the local runner page and the public results page. */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtTime = iso => iso ? new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
function statusPill(status, conclusion) {
  if (status !== "completed") return `<span class="pill q">${status === "queued" || status === "waiting" || status === "pending" ? "대기" : "실행 중"}</span>`;
  if (conclusion === "success") return `<span class="pill s">완료</span>`;
  if (conclusion === "cancelled") return `<span class="pill n">취소</span>`;
  return `<span class="pill r">실패</span>`;
}
const dur = (a, b) => { if (!a || !b) return ""; const s = Math.max(0, (new Date(b) - new Date(a)) / 1000); return s < 60 ? `${Math.round(s)}초` : `${Math.floor(s / 60)}분 ${Math.round(s % 60)}초`; };
function callPill(d) {
  if (d.call.startsWith("R")) return `<span class="pill r">${esc(d.call)}</span>`;
  if (d.call === "W") return `<span class="pill w">W (경고)</span>`;
  if (d.missing > 0) return `<span class="pill w">확인 불가</span>`;
  return `<span class="pill s">근거 없음</span>`;
}
const pct = v => v == null ? "–" : (v * 1).toFixed(2);
const num = v => v == null ? "–" : Number(v).toLocaleString("ko-KR");

function sampleHTML(s) {
  const unknown = s.interpretation.filter(d => !d.call && d.missing > 0).map(d => d.drug);
  const drtypeCls = s.drtype === "Susceptible" ? "s" : "r";
  const q = s.qc;
  const kv = [
    ["내성 유형", `<span class="pill ${drtypeCls}" style="font-size:.95rem">${esc(s.drtype)}</span>`],
    ["하위 계통", esc(s.sub_lineage || "–")],
    ["표적 유전자 중앙 깊이", q.target_median_depth != null ? q.target_median_depth + "×" : "– (VCF)"],
    ["매핑된 read", q.num_reads_mapped != null ? num(q.num_reads_mapped) + ` <span class="muted small">(${q.percent_reads_mapped}%)</span>` : "–"],
    ["확인 못 한 근거 위치", num(s.missing_total)],
  ];
  let h = `<div class="summary">${kv.map(([k, v]) => `<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`).join("")}</div>`;
  if (unknown.length) h += `<div class="banner"><b>주의:</b> 다음 약제는 판정에 필요한 위치를 읽지 못해 결과가 비어 있습니다. 감수성이라는 뜻이 아닙니다. ${unknown.map(esc).join(", ")}</div>`;
  if (s.notes.length) h += `<div class="banner"><b>TB-Profiler 메모:</b> ${s.notes.map(esc).join(" / ")}</div>`;

  h += `<h3>약제별 판정</h3><div class="tbl"><table><tr><th>약제</th><th>판정</th><th>근거 변이</th><th class="num">확인 못 한 위치</th><th>설명</th></tr>
    ${s.interpretation.map(d => `<tr class="${!d.call && !d.missing ? "dim" : ""}"><td>${esc(d.drug)}</td><td>${callPill(d)}</td>
      <td class="mono">${d.mechanisms.map(esc).join("<br>") || "–"}</td><td class="num">${d.missing || ""}</td><td class="small">${d.comments.map(esc).join("<br>")}</td></tr>`).join("")}
    </table></div>
    <p class="hint">R (low)·R (high)는 DB에 적힌 내성 수준입니다. "근거 없음"은 해당 위치를 읽었고 내성 변이가 없었다는 뜻입니다.</p>`;

  h += `<h3>내성 변이</h3>` + (s.dr_variants.length ? `<div class="tbl"><table><tr><th>유전자</th><th>변이</th><th>염기 변화</th><th class="num">게놈 위치</th><th class="num">빈도</th><th class="num">깊이</th><th>약제 · 신뢰도</th></tr>
    ${s.dr_variants.map(v => `<tr><td class="mono">${esc(v.gene)}</td><td class="mono">${esc(v.change)}</td><td class="mono">${esc(v.nt)}</td><td class="num">${num(v.pos)}</td>
      <td class="num">${pct(v.freq)}</td><td class="num">${v.depth ?? "–"}</td>
      <td class="small">${v.drugs.map(x => `${esc(x.drug)} · ${esc(x.confidence)}${x.level ? ` · ${esc(x.level)}` : ""}`).join("<br>")}</td></tr>`).join("")}</table></div>
    <p class="hint">빈도 1.00은 그 위치의 read가 모두 변이라는 뜻입니다. 1보다 작으면 내성균과 감수성균이 섞인 이질내성일 수 있습니다.</p>`
    : `<p class="muted">내성 변이가 없습니다.</p>`);

  const lin = s.lineage.length ? `<div class="tbl"><table><tr><th>계통</th><th class="num">비율</th><th>계열</th><th class="num">지지 SNP</th></tr>
    ${s.lineage.map(l => `<tr><td class="mono">${esc(l.lineage)}</td><td class="num">${(+l.fraction).toFixed(0)}%</td><td>${esc(l.family)}</td><td class="num">${l.support}</td></tr>`).join("")}</table></div>` : `<p class="muted">계통을 정하지 못했습니다.</p>`;
  const sp = s.spoligotype ? `<div class="kv"><span class="spol">${esc(s.spoligotype.binary)}</span><span class="mono">8진 ${esc(s.spoligotype.octal)}</span>
    <span>SITVIT2: <b>${esc(s.spoligotype.family || "해당 없음")}</b>${s.spoligotype.SIT ? `, SIT ${esc(s.spoligotype.SIT)}` : ""}</span></div><p class="hint">43개 spacer의 존재(■)와 부재(□).</p>`
    : `<p class="muted small">계산하지 않았습니다 (VCF 입력이거나 옵션을 끔).</p>`;
  h += `<div class="two"><div><h3>계통</h3>${lin}</div><div><h3>Spoligotype</h3>${sp}</div></div>`;

  if (s.targets.length) {
    const t = [...s.targets].sort((a, b) => a.median_depth - b.median_depth);
    const zero = t.filter(x => !x.median_depth).length;
    h += `<details><summary>표적 유전자 커버리지 (${s.targets.length}개 중 깊이 0: ${zero}개)</summary>
      <div class="cov">${t.map(x => `<div class="${!x.median_depth ? "z" : x.median_depth < 10 ? "l" : "g"}" title="깊이 기준 통과 ${x.pct_pass}%"><span>${esc(x.gene)}</span><span>${x.median_depth}×</span></div>`).join("")}</div>
      <p class="hint">빨강 0×, 노랑 10× 미만, 초록 10× 이상 (중앙 깊이).</p></details>`;
  }
  const otherRows = vs => vs.map(v => `<tr><td class="mono">${esc(v.gene)}</td><td class="mono">${esc(v.change)}</td><td>${esc(v.type)}</td><td class="num">${pct(v.freq)}</td><td class="num">${v.depth ?? "–"}</td>
    <td class="small">${v.confidence.map(c => `${esc(c.confidence)} (${c.drugs.map(esc).join(", ")})`).join("<br>") || "–"}</td></tr>`).join("");
  const othTable = vs => `<div class="tbl"><table><tr><th>유전자</th><th>변이</th><th>종류</th><th class="num">빈도</th><th class="num">깊이</th><th>WHO 신뢰도</th></tr>${otherRows(vs)}</table></div>`;
  h += `<details><summary>내성과 관련 없는 변이 (${s.other_variants.length}개)</summary>${s.other_variants.length ? othTable(s.other_variants) : ""}</details>`;
  h += `<details><summary>품질 기준 미달 변이 (${s.qc_fail_variants.length}개)</summary>${s.qc_fail_variants.length ? othTable(s.qc_fail_variants) + `<p class="hint">깊이나 빈도가 소프트 컷오프(기본 깊이 10, 빈도 0.1)보다 낮아 판정에서 뺀 변이입니다.</p>` : ""}</details>`;
  h += `<details><summary>TB-Profiler 원본 텍스트 보고서</summary><pre>${esc(s.text_report)}</pre></details>`;
  h += `<p class="hint">TB-Profiler ${esc(s.pipeline.software_version)} · DB ${esc(s.pipeline.db)} (${esc(s.pipeline.db_commit)}) · ${s.pipeline.software.map(x => esc(x.software)).join(", ")}</p>`;
  return h;
}
