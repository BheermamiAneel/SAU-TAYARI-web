import {
  ADMISSION_CATEGORIES_DATA,
  ADMISSION_OVERVIEW_DATA,
  ADMISSION_VERIFICATION_DATE,
  ENTRY_TEST_PATTERN_DATA,
  GUIDANCE_SECTIONS,
  HOSTEL_FEE_TABLE_IV,
  IMPORTANT_ADMISSION_RULES,
  IMPORTANT_DATES_DATA,
  MAIN_CAMPUS_PROGRAMS_8_COLS,
  OFFICIAL_ADMISSIONS_PAGE_URL,
  OFFICIAL_ADMIT_SLIP_URL,
  OFFICIAL_LIVE_SEATS_URL,
  OFFICIAL_POLICY_2027_URL,
  OFFICIAL_PORTAL_URL,
  OFFICIAL_RESULTS_URL,
  OFFICIAL_SAU_ADMISSIONS_INFO_URL,
  OFFICIAL_SAU_WEBSITE_URL,
  PROGRAM_ELIGIBILITY_ROWS,
  REGULAR_FEE_TABLE_I,
  REQUIRED_DOCUMENTS_DATA,
  RURAL_URBAN_POLICY_DATA,
  SELF_FINANCE_FEE_TABLE_II,
  SELF_FINANCE_SEAT_TABLE_III,
  TABLE_IX_UMERKOT_SEATS,
  TABLE_V_MAIN_CAMPUS_SEATS,
  TABLE_VI_DISTRICT_MERIT_SEATS,
  TABLE_VII_ADDITIONAL_BS_SEATS,
  TABLE_VII_BS_COLS,
  TABLE_VIII_KCAMS_SEATS,
  VERIFICATION_MATRIX,
} from '../shared/admissionGuidance2027';
import {
  ADMISSION_FAQS,
  ADMISSION_GLOSSARY,
  comparePrograms,
  DOCUMENTS_CHECKLIST_ITEMS,
  JOURNEY_INTRO_DATA,
  MERIT_EXAMPLES,
  OFFICIAL_UPDATES_2027,
  SECTION_MENTOR_ADVICE,
} from '../shared/admissionGuidanceJourneyData';

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRs(amount: number): string {
  if (amount === 0) return '0';
  return amount.toLocaleString('en-US');
}

function statusBadge(status: 'verified' | 'guidance' | 'awaiting'): string {
  if (status === 'verified') {
    return '<span class="badge badge-verified">Officially Verified</span>';
  }
  if (status === 'awaiting') {
    return '<span class="badge badge-awaiting">Awaiting Official Confirmation</span>';
  }
  return '<span class="badge badge-guidance">Explanatory Guidance</span>';
}

export function buildStandaloneAdmissionGuideHtml(logoAbsoluteUrl?: string): string {
  const tocItems = GUIDANCE_SECTIONS.map(
    (s) => `
      <li>
        <a href="#sec-${escapeHtml(s.id)}">
          <span class="toc-num">${String(s.order).padStart(2, '0')}.</span>
          <span class="toc-title">${escapeHtml(s.title)}</span>
          <span class="toc-ref">${escapeHtml(s.summary)}</span>
        </a>
      </li>`,
  ).join('');

  const campusMatrixRows = ADMISSION_OVERVIEW_DATA.campusProgramMatrix
    .map(
      (row) => `
      <tr>
        <td class="num">${row.sr}</td>
        <td>${escapeHtml(row.program)}</td>
        <td class="center">${row.main ? 'Offered' : '—'}</td>
        <td class="center">${row.umerkot ? 'Offered' : '—'}</td>
        <td class="center">${row.kcams ? 'Offered' : '—'}</td>
      </tr>`,
    )
    .join('');

  const datesRows = IMPORTANT_DATES_DATA.map(
    (d) => `
      <tr>
        <td><strong>${escapeHtml(d.label)}</strong></td>
        <td class="mono">${escapeHtml(d.dateText)}</td>
        <td>${escapeHtml(d.scope)}</td>
        <td>${statusBadge(d.status)}</td>
        <td>${escapeHtml(d.note)}<br/><span class="muted">Source: ${escapeHtml(d.source)}</span></td>
      </tr>`,
  ).join('');

  const eligibilityRows = PROGRAM_ELIGIBILITY_ROWS.map(
    (row) => `
      <tr>
        <td class="num">${row.sr}</td>
        <td>
          <strong>${escapeHtml(row.program)}</strong>
          <div class="muted">${escapeHtml(row.campuses)}</div>
        </td>
        <td>
          ${escapeHtml(row.subjectGroups)}
          ${row.ratioNote ? `<div class="highlight-note">Subject Ratio: ${escapeHtml(row.ratioNote)}</div>` : ''}
          ${row.footnote ? `<div class="muted">${escapeHtml(row.footnote)}</div>` : ''}
        </td>
        <td>${escapeHtml(row.minimumMarks)}</td>
        <td>${escapeHtml(row.examYearWindow)}</td>
        <td class="mono">${escapeHtml(row.policyPage)}</td>
      </tr>`,
  ).join('');

  const allProgramsComparison = comparePrograms(PROGRAM_ELIGIBILITY_ROWS.map((r) => r.sr));
  const comparisonRows = PROGRAM_ELIGIBILITY_ROWS.map((row) => {
    const single = comparePrograms([row.sr]).items[0];
    return `
      <tr>
        <td class="num">${row.sr}</td>
        <td><strong>${escapeHtml(single.program)}</strong></td>
        <td>${escapeHtml(single.campuses)}</td>
        <td>${escapeHtml(single.minimumMarks)} · ${escapeHtml(single.examYearWindow)}</td>
        <td>${escapeHtml(single.ratioNote)}</td>
        <td>${escapeHtml(single.deficiencyRequirement)}</td>
        <td class="mono">${escapeHtml(single.selfFinanceSindhLumpSum)}</td>
      </tr>`;
  }).join('');

  const entryTestRows = ENTRY_TEST_PATTERN_DATA.subjectDistribution
    .map(
      (row) => `
      <tr>
        <td><strong>${escapeHtml(row.subject)}</strong></td>
        <td class="num mono">${row.questions}</td>
        <td class="num mono">${row.marks}</td>
        <td>${escapeHtml(row.time)}</td>
      </tr>`,
    )
    .join('');

  const meritExampleCards = MERIT_EXAMPLES.map(
    (ex) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(ex.title)}</strong>
          <span class="mono" style="color:#6D1A24;font-weight:700;">CPN: ${ex.result.aggregate.toFixed(2)}% · ${ex.result.meetsEntryTestPassThreshold ? 'Qualified (>=25)' : 'Ineligible (<25)'}</span>
        </div>
        <p>${escapeHtml(ex.explanationRomanUrdu)}</p>
        <p class="muted" style="margin-top:4px;">Breakdown: Matric (10%) +${ex.result.matricComponent.toFixed(2)} | Inter (20%) +${ex.result.interComponent.toFixed(2)} | Entry Test (70%) +${ex.result.entryTestComponent.toFixed(2)}</p>
      </div>`,
  ).join('');

  const regularFeeRows = REGULAR_FEE_TABLE_I.rows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.head)}</td>
        ${r.semesters.map((v) => `<td class="num mono">${formatRs(v)}</td>`).join('')}
      </tr>`,
    )
    .join('');

  const regularFeeTotals = REGULAR_FEE_TABLE_I.semesterTotals
    .map((v) => `<th class="num mono">Rs. ${formatRs(v)}</th>`)
    .join('');

  const selfFinanceSemRows = SELF_FINANCE_FEE_TABLE_II.rows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.head)}</td>
        ${r.semesters.map((v) => `<td class="num mono">${formatRs(v)}</td>`).join('')}
      </tr>`,
    )
    .join('');

  const selfFinanceSemTotals = SELF_FINANCE_FEE_TABLE_II.semesterTotals
    .map((v) => `<th class="num mono">Rs. ${formatRs(v)}</th>`)
    .join('');

  const selfFinanceSeatRows = SELF_FINANCE_SEAT_TABLE_III.rows
    .map(
      (r) => `
      <tr>
        <td class="num">${r.sr}</td>
        <td><strong>${escapeHtml(r.programs)}</strong></td>
        <td class="mono">${escapeHtml(r.sindhLumpSum)}</td>
        <td class="mono">${escapeHtml(r.sindhInstallments)}</td>
        <td class="mono">${escapeHtml(r.otherProvinceLumpSum)}</td>
        <td class="mono">${escapeHtml(r.otherProvinceInstallments)}</td>
      </tr>`,
    )
    .join('');

  const hostelRows = HOSTEL_FEE_TABLE_IV.rows
    .map(
      (r) => `
      <tr>
        <td class="num">${r.sr}</td>
        <td>${escapeHtml(r.name)}</td>
        <td class="num mono">${escapeHtml(r.amount)}</td>
      </tr>`,
    )
    .join('');

  const tableVRows = TABLE_V_MAIN_CAMPUS_SEATS.map(
    (r) => `
      <tr class="${r.group === 'SubTotal' ? 'subtotal-row' : r.group === 'Total' ? 'total-row' : ''}">
        <td>${escapeHtml(r.category)}</td>
        ${r.seats.map((s) => `<td class="num mono">${s}</td>`).join('')}
        <td class="num mono"><strong>${r.total}</strong></td>
      </tr>`,
  ).join('');

  const tableVIRows = TABLE_VI_DISTRICT_MERIT_SEATS.map(
    (r) => `
      <tr class="${r.isSubTotal ? 'subtotal-row' : ''}">
        <td>${escapeHtml(r.district)}</td>
        ${r.seats.map((s) => `<td class="num mono">${s}</td>`).join('')}
        <td class="num mono"><strong>${r.total}</strong></td>
      </tr>`,
  ).join('');

  const tableVIIRows = TABLE_VII_ADDITIONAL_BS_SEATS.map(
    (r) => `
      <tr class="${r.isSubTotal ? 'subtotal-row' : ''}">
        <td>${escapeHtml(r.district)}</td>
        ${r.seats.map((s) => `<td class="num mono">${s}</td>`).join('')}
        <td class="num mono"><strong>${r.total}</strong></td>
      </tr>`,
  ).join('');

  const tableVIIIRows = TABLE_VIII_KCAMS_SEATS.rows
    .map(
      (r) => `
      <tr>
        <td class="num">${r.sr}</td>
        <td>${escapeHtml(r.program)}</td>
        <td class="num mono"><strong>${r.seats}</strong></td>
      </tr>`,
    )
    .join('');

  const tableIXRows = TABLE_IX_UMERKOT_SEATS.rows
    .map(
      (r) => `
      <tr>
        <td class="num">${r.sr}</td>
        <td>${escapeHtml(r.program)}</td>
        <td class="num mono"><strong>${r.seats}</strong></td>
      </tr>`,
    )
    .join('');

  const categoryCards = ADMISSION_CATEGORIES_DATA.map(
    (c) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(c.name)}</strong>
          <span class="mono muted">${escapeHtml(c.policyRef)}</span>
        </div>
        <p>${escapeHtml(c.summary)}</p>
      </div>`,
  ).join('');

  const ruralStages = RURAL_URBAN_POLICY_DATA.stages
    .map(
      (st) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(st.stage)}</strong>
          <span class="mono muted">${escapeHtml(st.clause)}</span>
        </div>
        <p>${escapeHtml(st.detail)}</p>
      </div>`,
    )
    .join('');

  const checklistRows = DOCUMENTS_CHECKLIST_ITEMS.map(
    (item) => `
      <div class="card">
        <div class="card-head">
          <strong>[ &nbsp; ] ${escapeHtml(item.title)}</strong>
          <span class="mono muted">${escapeHtml(item.policyRef)}</span>
        </div>
        <p>${escapeHtml(item.detailRomanUrdu)}</p>
      </div>`,
  ).join('');

  const docCards = [
    ...REQUIRED_DOCUMENTS_DATA.onlineRequirements,
    ...REQUIRED_DOCUMENTS_DATA.interviewAndTestRequirements,
  ]
    .map(
      (d) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(d.title)}</strong>
          <span class="mono muted">${escapeHtml(d.clause)}</span>
        </div>
        <p>${escapeHtml(d.detail)}</p>
      </div>`,
    )
    .join('');

  const ruleCards = IMPORTANT_ADMISSION_RULES.map(
    (r) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(r.clauseRef)} — ${escapeHtml(r.title)}</strong>
          <span class="mono muted">${escapeHtml(r.pageRef)}</span>
        </div>
        <p>${escapeHtml(r.detail)}</p>
      </div>`,
  ).join('');

  const updatesCards = OFFICIAL_UPDATES_2027.map(
    (u) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(u.title)}</strong>
          ${statusBadge(u.status)}
        </div>
        <p>${escapeHtml(u.summaryRomanUrdu)}</p>
        <p class="muted" style="margin-top:4px;">Date / Scope: ${escapeHtml(u.date)} · ${escapeHtml(u.sourceUrl)}</p>
      </div>`,
  ).join('');

  const verificationRows = VERIFICATION_MATRIX.map(
    (v) => `
      <tr>
        <td><strong>${escapeHtml(v.topic)}</strong></td>
        <td>${statusBadge(v.classification)}</td>
        <td>${escapeHtml(v.sourceRef)}</td>
        <td>${escapeHtml(v.details)}</td>
      </tr>`,
  ).join('');

  const faqCards = ADMISSION_FAQS.map(
    (f) => `
      <div class="card">
        <div class="card-head">
          <strong>Q: ${escapeHtml(f.question)}</strong>
          <span class="mono muted">${escapeHtml(f.policyRef)}</span>
        </div>
        <p>${escapeHtml(f.answerRomanUrdu)}</p>
      </div>`,
  ).join('');

  const glossaryRows = ADMISSION_GLOSSARY.map(
    (g) => `
      <tr>
        <td><strong>${escapeHtml(g.term)}</strong></td>
        <td>${escapeHtml(g.meaningRomanUrdu)}</td>
        <td class="mono">${escapeHtml(g.policyRef)}</td>
      </tr>`,
  ).join('');

  const mentorAdviceCards = GUIDANCE_SECTIONS.map((s) => {
    const adv = SECTION_MENTOR_ADVICE[s.id];
    return `
      <div class="card">
        <div class="card-head">
          <strong>${String(s.order).padStart(2, '0')}. ${escapeHtml(s.title)} — ${escapeHtml(adv.title)}</strong>
          <span class="badge badge-guidance">${escapeHtml(adv.noteLabel)}</span>
        </div>
        <p>${escapeHtml(adv.bodyRomanUrdu)}</p>
      </div>`;
  }).join('');

  const logoBlock = logoAbsoluteUrl
    ? `<img src="${escapeHtml(logoAbsoluteUrl)}" alt="SAU Tayari Logo" style="height:56px;width:auto;object-fit:contain;" />`
    : `<div class="brand-fallback">ST</div>`;

  // Sanity reference to keep unused variable warnings clean
  void allProgramsComparison;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SAU Tayari — Complete Undergraduate Admission Guidance System 2027 (A4)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4;
      margin: 14mm 13mm 15mm 13mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #252525;
      background: #FFF9F5;
      font-size: 11px;
      line-height: 1.5;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 50;
      background: #6D1A24;
      color: #FFF9F5;
      padding: 10px 18px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 3px solid #F2C14E;
    }
    .toolbar-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .btn-print {
      background: #F2C14E;
      color: #252525;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    .page-wrap {
      max-width: 210mm;
      margin: 0 auto;
      background: #FFFFFF;
      padding: 14mm 12mm;
      box-shadow: 0 2px 18px rgba(0, 0, 0, 0.08);
    }
    .cover {
      border: 2px solid #7A212C;
      border-radius: 14px;
      padding: 26px 24px;
      background: linear-gradient(155deg, #FFF9F5 0%, #FFFFFF 55%, #F4FAF6 100%);
      margin-bottom: 20px;
      page-break-after: always;
    }
    .cover-bar {
      height: 8px;
      border-radius: 99px;
      background: linear-gradient(90deg, #6D1A24, #F2C14E, #176044);
      margin-bottom: 18px;
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 18px;
    }
    .brand-fallback {
      width: 48px;
      height: 48px;
      border-radius: 10px;
      background: #6D1A24;
      color: #FFFFFF;
      font-weight: 800;
      font-size: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cover h1 {
      font-family: "Playfair Display", Georgia, "Times New Roman", serif;
      font-size: 26px;
      line-height: 1.18;
      color: #6D1A24;
      margin: 8px 0 8px;
    }
    .cover-subtitle {
      font-size: 14px;
      font-weight: 700;
      color: #176044;
      margin: 0 0 14px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin: 16px 0;
    }
    .meta-box {
      border: 1px solid #E5DAC8;
      background: #FFF9F5;
      border-radius: 10px;
      padding: 10px 12px;
    }
    .meta-label {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #7A212C;
      font-weight: 700;
    }
    .meta-val {
      font-size: 11.5px;
      font-weight: 700;
      margin-top: 3px;
    }
    .disclaimer-box {
      margin-top: 14px;
      border: 1px solid #C9A45C;
      background: #FFFDF7;
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 10.5px;
    }
    .toc {
      border: 1px solid #E5DAC8;
      border-radius: 12px;
      padding: 16px 18px;
      margin-bottom: 18px;
      page-break-after: always;
    }
    .toc h2 {
      margin: 0 0 10px;
      color: #6D1A24;
      font-family: "Playfair Display", Georgia, serif;
      font-size: 16px;
      border-bottom: 2px solid #F2C14E;
      padding-bottom: 6px;
    }
    .toc ol {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .toc li a {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 4px;
      border-bottom: 1px dashed #EAE2D3;
      text-decoration: none;
      color: #252525;
    }
    .toc-num { font-weight: 700; color: #7A212C; width: 24px; flex-shrink: 0; }
    .toc-title { font-weight: 700; min-width: 190px; }
    .toc-ref { font-size: 9.5px; color: #5B574F; text-align: right; flex: 1; }
    section.guide-section {
      margin-bottom: 18px;
      page-break-inside: auto;
    }
    .sec-header {
      background: #6D1A24;
      color: #FFF9F5;
      padding: 8px 12px;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
      page-break-after: avoid;
    }
    .sec-header h2 {
      margin: 0;
      font-family: "Playfair Display", Georgia, serif;
      font-size: 14px;
    }
    .sec-ref {
      font-size: 9.5px;
      color: #F2C14E;
      font-weight: 600;
    }
    h3 {
      font-size: 12px;
      color: #176044;
      margin: 12px 0 6px;
      page-break-after: avoid;
      font-family: "Playfair Display", Georgia, serif;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px;
      font-size: 9.3px;
    }
    th, td {
      border: 1px solid #D9CEBC;
      padding: 4.5px 5.5px;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #176044;
      color: #FFFFFF;
      font-weight: 700;
    }
    tr:nth-child(even) td { background: #FFFDF9; }
    tr.subtotal-row td { background: #F4EFE6; font-weight: 700; }
    tr.total-row td, tr.total-row th { background: #6D1A24; color: #FFFFFF; font-weight: 700; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .center { text-align: center; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .muted { color: #5F5B54; font-size: 9.2px; }
    .highlight-note {
      margin-top: 3px;
      color: #6D1A24;
      font-weight: 700;
      font-size: 9.5px;
    }
    .card {
      border: 1px solid #E5DAC8;
      border-radius: 8px;
      padding: 8px 11px;
      margin-bottom: 7px;
      background: #FFFDFB;
      page-break-inside: avoid;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
      flex-wrap: wrap;
    }
    .card p { margin: 0; }
    .formula-box {
      border: 1.5px solid #7A212C;
      background: #FFF9F5;
      border-radius: 10px;
      padding: 12px 14px;
      margin: 8px 0;
      font-weight: 700;
      color: #6D1A24;
    }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 8.5px;
      font-weight: 700;
      white-space: nowrap;
    }
    .badge-verified { background: #E5F1E9; color: #176044; }
    .badge-guidance { background: #FDF1D6; color: #7A5100; }
    .badge-awaiting { background: #FCEEEE; color: #9F1239; }
    .page-break { page-break-before: always; }
    ul { margin: 6px 0; padding-left: 18px; }
    li { margin-bottom: 3px; }
    a { color: #6D1A24; }
    @media print {
      body { background: #FFFFFF; }
      .toolbar { display: none !important; }
      .page-wrap { box-shadow: none; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>SAU Tayari — Undergraduate Admission Guidance 2027 (A4 Edition · All 14 Steps)</strong>
      <span style="font-size:11px;opacity:.85;margin-left:8px;">Last verified: ${escapeHtml(ADMISSION_VERIFICATION_DATE)}</span>
    </div>
    <div class="toolbar-actions">
      <button type="button" class="btn-print" onclick="window.print()">Print / Save as PDF (A4)</button>
    </div>
  </div>

  <div class="page-wrap">
    <div class="cover">
      <div class="cover-bar"></div>
      <div class="brand-row">
        ${logoBlock}
        <div>
          <div style="font-weight:800;font-size:16px;color:#6D1A24;">SAU TAYARI</div>
          <div style="font-size:11px;color:#176044;font-weight:600;">Independent Student Entry Test &amp; Admission Preparation Guide</div>
        </div>
      </div>

      <div style="font-size:11px;font-weight:700;color:#7A212C;text-transform:uppercase;letter-spacing:.08em;">
        Sindh Agriculture University, Tandojam · Admissions Reference 2027
      </div>
      <h1>Undergraduate Admission Guidance 2027</h1>
      <p class="cover-subtitle">${escapeHtml(ADMISSION_OVERVIEW_DATA.sessionLabel)}</p>
      <p>
        ${escapeHtml(JOURNEY_INTRO_DATA.exactRomanUrduIntro)}
      </p>

      <div class="meta-grid">
        <div class="meta-box">
          <div class="meta-label">Controlling Policy Document</div>
          <div class="meta-val">${escapeHtml(ADMISSION_OVERVIEW_DATA.controllingDocument)}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">Official Admission Portal</div>
          <div class="meta-val">${escapeHtml(OFFICIAL_PORTAL_URL)}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">Last Verification Date</div>
          <div class="meta-val">${escapeHtml(ADMISSION_VERIFICATION_DATE)}</div>
        </div>
        <div class="meta-box">
          <div class="meta-label">Extended Application Deadline</div>
          <div class="meta-val">05 December 2026 (Test: 13 Dec 2026 for Tandojam/KCAMS)</div>
        </div>
      </div>

      <div class="disclaimer-box">
        <strong>Independent Publication Notice:</strong> ${escapeHtml(ADMISSION_OVERVIEW_DATA.independentDisclaimer)}
        This guide is NOT an official publication of Sindh Agriculture University and does not imply university endorsement.
        Always confirm final dates, Umerkot test scheduling, and portal instructions on <strong>${escapeHtml(OFFICIAL_PORTAL_URL)}</strong>.
      </div>
    </div>

    <div class="toc">
      <h2>Table of Contents — Complete 14-Step Admission Journey</h2>
      <ol>${tocItems}</ol>
    </div>

    <section id="sec-overview" class="guide-section">
      <div class="sec-header">
        <h2>01. Admission Overview</h2>
        <span class="sec-ref">Policy Clauses I–II (PDF pp. 1, 3)</span>
      </div>
      <p>${escapeHtml(ADMISSION_OVERVIEW_DATA.overviewRomanUrdu)}</p>
      <p>
        <strong>University:</strong> ${escapeHtml(ADMISSION_OVERVIEW_DATA.university)}<br/>
        <strong>Admission Title:</strong> ${escapeHtml(ADMISSION_OVERVIEW_DATA.title)} (${escapeHtml(ADMISSION_OVERVIEW_DATA.sessionLabel)})<br/>
        <strong>Campuses Covered:</strong> ${escapeHtml(ADMISSION_OVERVIEW_DATA.campuses.join(' · '))}
      </p>
      <table>
        <thead>
          <tr>
            <th style="width:36px;">Sr.</th>
            <th>Degree Program</th>
            <th class="center">Main Campus, Tandojam</th>
            <th class="center">SAU Campus, Umerkot</th>
            <th class="center">KCAMS, Khairpur Mirs</th>
          </tr>
        </thead>
        <tbody>${campusMatrixRows}</tbody>
      </table>
      <p class="muted">${escapeHtml(ADMISSION_OVERVIEW_DATA.minEnrollmentRule)}</p>
    </section>

    <section id="sec-dates" class="guide-section">
      <div class="sec-header">
        <h2>02. Important Dates</h2>
        <span class="sec-ref">Official Portal &amp; Press Release No. SAU-Admissions/630 (15 Nov 2026)</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Milestone</th>
            <th>Date</th>
            <th>Applicable Scope</th>
            <th>Status</th>
            <th>Official Details &amp; Source</th>
          </tr>
        </thead>
        <tbody>${datesRows}</tbody>
      </table>
      <p class="muted">Tamam tareekhein official Sindh Agriculture University notices par munhasir hain: ${escapeHtml(OFFICIAL_PORTAL_URL)}</p>
    </section>

    <section id="sec-eligibility" class="guide-section page-break">
      <div class="sec-header">
        <h2>03. Programme Eligibility</h2>
        <span class="sec-ref">Clause III.1–2 &amp; Eligibility Tables (PDF pp. 4–7)</span>
      </div>
      <p>
        <strong>General Rule (Clause III.2, PDF p. 4):</strong> Intermediate Supplementary Examination 2026 mein appear hone ya pass karne wale candidates <strong>eligible NAHI hain</strong>; sirf Supplementary Examinations 2024 aur 2025 wale candidates consider honge.
      </p>
      <table>
        <thead>
          <tr>
            <th style="width:28px;">#</th>
            <th>Program &amp; Campus</th>
            <th>Required Group / Conditions</th>
            <th>Min. Marks</th>
            <th>Exam Year Window</th>
            <th>Ref</th>
          </tr>
        </thead>
        <tbody>${eligibilityRows}</tbody>
      </table>
    </section>

    <section id="sec-comparison" class="guide-section page-break">
      <div class="sec-header">
        <h2>04. Programme Comparison</h2>
        <span class="sec-ref">Verified Eligibility, Campus Availability &amp; Table-III Costs</span>
      </div>
      <p>
        Tamam 16 undergraduate programmes ki verified eligibility, campus availability, subject ratios, deficiency courses aur Table-III Sindh Self-Finance costs ka side-by-side muqabla:
      </p>
      <table>
        <thead>
          <tr>
            <th style="width:26px;">#</th>
            <th>Degree Programme</th>
            <th>Campus Availability</th>
            <th>Min. Marks &amp; Year Window</th>
            <th>Subject Ratio</th>
            <th>Deficiency Requirement</th>
            <th>Self-Finance (Sindh Lump Sum)</th>
          </tr>
        </thead>
        <tbody>${comparisonRows}</tbody>
      </table>
      <p class="muted">Note: Is table mein sirf official SAU 2027 Policy PDF se tasdeeq shuda maloomat shamil hain — degree ki duration ya ghair-tasdeeq shuda figures shamil nahi kiye gaye.</p>
    </section>

    <section id="sec-entry-test" class="guide-section">
      <div class="sec-header">
        <h2>05. Entry Test Pattern</h2>
        <span class="sec-ref">Policy Clause IV.1–3 (PDF p. 12)</span>
      </div>
      <p>
        <strong>Total MCQs:</strong> ${ENTRY_TEST_PATTERN_DATA.totalMcqs} ·
        <strong>Total Marks:</strong> ${ENTRY_TEST_PATTERN_DATA.totalMarks} ·
        <strong>Duration:</strong> ${ENTRY_TEST_PATTERN_DATA.durationMinutes} minutes ·
        <strong>Minimum Qualifying Marks:</strong> ${ENTRY_TEST_PATTERN_DATA.passingMarks}
      </p>
      <table>
        <thead>
          <tr>
            <th>Subject</th>
            <th class="num">No. of Questions</th>
            <th class="num">Marks</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          ${entryTestRows}
          <tr class="total-row">
            <td>Total</td>
            <td class="num mono">${ENTRY_TEST_PATTERN_DATA.totalMcqs}</td>
            <td class="num mono">${ENTRY_TEST_PATTERN_DATA.totalMarks}</td>
            <td>${ENTRY_TEST_PATTERN_DATA.durationMinutes} minutes</td>
          </tr>
        </tbody>
      </table>
      <p class="muted">${escapeHtml(ENTRY_TEST_PATTERN_DATA.modeNote)} ${escapeHtml(ENTRY_TEST_PATTERN_DATA.exemptionNote)}</p>
    </section>

    <section id="sec-merit" class="guide-section">
      <div class="sec-header">
        <h2>06. Merit Formula &amp; CPN Explanation</h2>
        <span class="sec-ref">Policy Clauses III.5 &amp; IV.4–7 (PDF pp. 7, 13)</span>
      </div>
      <div class="formula-box">
        CPN / Aggregate = (Matric % &times; 0.10) + (Intermediate / HSC % &times; 0.20) + (Entry Test % &times; 0.70)
      </div>
      <ul>
        <li><strong>Matriculation Weightage (10%):</strong> Tumhare Matric percentage ko 0.10 se multiply kiya jata hai.</li>
        <li><strong>Intermediate / HSC Weightage (20%):</strong> Fresh candidates ke liye HSC-I, jabke 2024 aur 2025 pass-out candidates ke liye HSC-II basis laagu hota hai (Clause IV.5).</li>
        <li><strong>Pre-Admission Entry Test Weightage (70%):</strong> Admission mein sab se zyada asar Entry Test score ka hota hai.</li>
        <li><strong>Pre-2026 Year Deduction (Clause IV.6):</strong> Agar Intermediate 2026 se pehle pass ki gayi ho to har saal 1% aggregate deduction hoti hai.</li>
        <li><strong>Hafiz-e-Qur’an Bonus (Clause IV.7):</strong> University committee ka test pass karne par percentage nikalne se pehle Intermediate Science marks mein 20 marks jore jate hain.</li>
        <li><strong>Tie-Breaker (Clause III.5, PDF p. 7):</strong> Barabar CPN ki surat mein Entry Test mein zyada marks lene wale candidate ko tarjeeh milti hai.</li>
      </ul>
      <h3>Step-by-Step Indicative CPN Examples</h3>
      ${meritExampleCards}
      <p class="muted">Note: Ye misalein sirf samjhane (indicative guidance) ke liye hain. Official merit SAU portal aur admission list ke mutabiq hi final maani jayegi.</p>
    </section>

    <section id="sec-regular-fee" class="guide-section page-break">
      <div class="sec-header">
        <h2>07. Regular Fee Structure (Table-I &amp; Table-IV)</h2>
        <span class="sec-ref">${escapeHtml(REGULAR_FEE_TABLE_I.policyRef)}</span>
      </div>
      <p>${escapeHtml(REGULAR_FEE_TABLE_I.scope)}</p>
      <table>
        <thead>
          <tr>
            <th>Fee Head (PKR)</th>
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => `<th class="num">${s}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${regularFeeRows}
          <tr class="total-row">
            <th>Total</th>
            ${regularFeeTotals}
          </tr>
        </tbody>
      </table>
      <ul>
        ${REGULAR_FEE_TABLE_I.additionalCharges.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
      </ul>

      <h3>${escapeHtml(HOSTEL_FEE_TABLE_IV.title)} (${escapeHtml(HOSTEL_FEE_TABLE_IV.policyRef)})</h3>
      <table>
        <thead>
          <tr><th style="width:36px;">S.#</th><th>Fee / Charge Head</th><th class="num">Annual Amount</th></tr>
        </thead>
        <tbody>
          ${hostelRows}
          <tr class="total-row"><td colspan="2">TOTAL</td><td class="num mono">${escapeHtml(HOSTEL_FEE_TABLE_IV.total)}</td></tr>
        </tbody>
      </table>
      <p class="muted">${escapeHtml(HOSTEL_FEE_TABLE_IV.note)}</p>
    </section>

    <section id="sec-self-finance-fee" class="guide-section page-break">
      <div class="sec-header">
        <h2>08. Self-Finance Fee Structure (Tables II &amp; III)</h2>
        <span class="sec-ref">Policy Tables II–III (PDF pp. 16–17)</span>
      </div>
      <h3>${escapeHtml(SELF_FINANCE_FEE_TABLE_II.title)}</h3>
      <table>
        <thead>
          <tr>
            <th>Fee Head (PKR)</th>
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => `<th class="num">${s}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${selfFinanceSemRows}
          <tr class="total-row">
            <th>Total</th>
            ${selfFinanceSemTotals}
          </tr>
        </tbody>
      </table>

      <h3>${escapeHtml(SELF_FINANCE_SEAT_TABLE_III.title)}</h3>
      <table>
        <thead>
          <tr>
            <th style="width:28px;">S#</th>
            <th>Program(s)</th>
            <th>Sindh (Lump Sum)</th>
            <th>Sindh (Installments)</th>
            <th>Other Provinces (Lump Sum)</th>
            <th>Other Provinces (2 Equal Installments)</th>
          </tr>
        </thead>
        <tbody>${selfFinanceSeatRows}</tbody>
      </table>
      <ul>
        <li><strong>${escapeHtml(SELF_FINANCE_SEAT_TABLE_III.developmentProgram)}</strong></li>
        <li><strong>Tax Clarification:</strong> ${escapeHtml(SELF_FINANCE_SEAT_TABLE_III.taxRule)}</li>
        <li>${escapeHtml(SELF_FINANCE_SEAT_TABLE_III.installmentNote)}</li>
        <li>${escapeHtml(SELF_FINANCE_SEAT_TABLE_III.otherProvinceNote)}</li>
      </ul>
    </section>

    <section id="sec-seats" class="guide-section page-break">
      <div class="sec-header">
        <h2>09. Seat Distribution (Tables V, VI, VII, VIII &amp; IX)</h2>
        <span class="sec-ref">Policy Tables V–IX (PDF pp. 19–22)</span>
      </div>
      <p class="muted">
        Har campus aur programme group ki seats alag hain aur inhein ek sath merge nahi karna chahiye:
        Table-V Main Campus core programmes (<strong>1,840</strong>), Table-VII Main Campus additional BS programmes (<strong>680</strong>),
        Table-VIII KCAMS Khairpur Mirs (<strong>326</strong>), aur Table-IX SAU Campus Umerkot (<strong>250</strong>).
      </p>

      <h3>Table-V: Main Campus Faculty-Wise Seat Breakup (1,840 Seats — PDF p. 19)</h3>
      <table>
        <thead>
          <tr>
            <th>Category / Division</th>
            ${MAIN_CAMPUS_PROGRAMS_8_COLS.map((c) => `<th class="num">${escapeHtml(c)}</th>`).join('')}
            <th class="num">Total</th>
          </tr>
        </thead>
        <tbody>${tableVRows}</tbody>
      </table>

      <h3 class="page-break">Table-VI: Main Campus District-Wise Merit Seats Across Sindh (1,222 Seats — PDF p. 20)</h3>
      <table>
        <thead>
          <tr>
            <th>Division / District</th>
            ${MAIN_CAMPUS_PROGRAMS_8_COLS.map((c) => `<th class="num">${escapeHtml(c)}</th>`).join('')}
            <th class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          ${tableVIRows}
          <tr class="total-row">
            <td>Grand-Total</td>
            ${[353, 195, 145, 128, 119, 160, 61, 61].map((v) => `<td class="num mono">${v}</td>`).join('')}
            <td class="num mono">1222</td>
          </tr>
        </tbody>
      </table>

      <h3 class="page-break">Table-VII: Main Campus Additional BS Programmes Seat Distribution (680 Seats — PDF p. 21)</h3>
      <table>
        <thead>
          <tr>
            <th>Division / District / Category</th>
            ${TABLE_VII_BS_COLS.map((c) => `<th class="num">${escapeHtml(c)}</th>`).join('')}
            <th class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          ${tableVIIRows}
          <tr class="total-row">
            <td>Grand Total</td>
            ${[85, 85, 85, 85, 85, 85, 85, 85].map((v) => `<td class="num mono">${v}</td>`).join('')}
            <td class="num mono">680</td>
          </tr>
        </tbody>
      </table>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div>
          <h3>${escapeHtml(TABLE_VIII_KCAMS_SEATS.title)}</h3>
          <table>
            <thead><tr><th>Sr.</th><th>Degree Program</th><th class="num">Seats</th></tr></thead>
            <tbody>
              ${tableVIIIRows}
              <tr class="total-row"><td colspan="2">Total</td><td class="num mono">${TABLE_VIII_KCAMS_SEATS.total}</td></tr>
            </tbody>
          </table>
          <p class="muted">${escapeHtml(TABLE_VIII_KCAMS_SEATS.note)}</p>
        </div>
        <div>
          <h3>${escapeHtml(TABLE_IX_UMERKOT_SEATS.title)}</h3>
          <table>
            <thead><tr><th>Sr.</th><th>Degree Program</th><th class="num">Seats</th></tr></thead>
            <tbody>
              ${tableIXRows}
              <tr class="total-row"><td colspan="2">Total</td><td class="num mono">${TABLE_IX_UMERKOT_SEATS.total}</td></tr>
            </tbody>
          </table>
          <p class="muted">${escapeHtml(TABLE_IX_UMERKOT_SEATS.note)}</p>
        </div>
      </div>
    </section>

    <section id="sec-categories" class="guide-section page-break">
      <div class="sec-header">
        <h2>10. Admission Categories</h2>
        <span class="sec-ref">Clauses II.14, III.6–12 &amp; Tables V, VII</span>
      </div>
      ${categoryCards}
    </section>

    <section id="sec-rural-urban" class="guide-section">
      <div class="sec-header">
        <h2>11. Rural &amp; Urban Policy</h2>
        <span class="sec-ref">Clauses II.13, III.3 &amp; III.4 (PDF pp. 7–9)</span>
      </div>
      <div class="card">
        <p><strong>${escapeHtml(RURAL_URBAN_POLICY_DATA.clarification)}</strong></p>
        <p class="muted" style="margin-top:6px;">${escapeHtml(RURAL_URBAN_POLICY_DATA.clauseIII3)}</p>
      </div>
      ${ruralStages}
    </section>

    <section id="sec-documents" class="guide-section">
      <div class="sec-header">
        <h2>12. Required Documents &amp; Printable Checklist</h2>
        <span class="sec-ref">Clauses I.3, I.4(a,b,e,h) &amp; I.5 (PDF pp. 1–2)</span>
      </div>
      <h3>Printable Admission Documents Checklist</h3>
      ${checklistRows}
      <h3>Detailed Policy Requirements</h3>
      ${docCards}
      <p class="muted">${escapeHtml(REQUIRED_DOCUMENTS_DATA.portalNote)}</p>
    </section>

    <section id="sec-rules" class="guide-section page-break">
      <div class="sec-header">
        <h2>13. Important Admission Rules</h2>
        <span class="sec-ref">Policy Clauses I.4(f), II.4, II.14, II.15, III.3–4</span>
      </div>
      ${ruleCards}
    </section>

    <section id="sec-sources" class="guide-section page-break">
      <div class="sec-header">
        <h2>14. Official Sources &amp; Final Preparation</h2>
        <span class="sec-ref">Verified ${escapeHtml(ADMISSION_VERIFICATION_DATE)}</span>
      </div>
      <ul>
        <li><strong>Controlling Policy PDF (2027):</strong> <a href="${escapeHtml(OFFICIAL_POLICY_2027_URL)}">${escapeHtml(OFFICIAL_POLICY_2027_URL)}</a></li>
        <li><strong>Official SAU Admission Portal:</strong> <a href="${escapeHtml(OFFICIAL_PORTAL_URL)}">${escapeHtml(OFFICIAL_PORTAL_URL)}</a></li>
        <li><strong>Admissions Schedule Page:</strong> <a href="${escapeHtml(OFFICIAL_ADMISSIONS_PAGE_URL)}">${escapeHtml(OFFICIAL_ADMISSIONS_PAGE_URL)}</a></li>
        <li><strong>Admit Slip Portal:</strong> <a href="${escapeHtml(OFFICIAL_ADMIT_SLIP_URL)}">${escapeHtml(OFFICIAL_ADMIT_SLIP_URL)}</a></li>
        <li><strong>Entry Test Results:</strong> <a href="${escapeHtml(OFFICIAL_RESULTS_URL)}">${escapeHtml(OFFICIAL_RESULTS_URL)}</a></li>
        <li><strong>Live Seat Status:</strong> <a href="${escapeHtml(OFFICIAL_LIVE_SEATS_URL)}">${escapeHtml(OFFICIAL_LIVE_SEATS_URL)}</a></li>
        <li><strong>SAU Official Website &amp; Admissions Info:</strong> <a href="${escapeHtml(OFFICIAL_SAU_WEBSITE_URL)}">${escapeHtml(OFFICIAL_SAU_WEBSITE_URL)}</a> · <a href="${escapeHtml(OFFICIAL_SAU_ADMISSIONS_INFO_URL)}">${escapeHtml(OFFICIAL_SAU_ADMISSIONS_INFO_URL)}</a></li>
      </ul>

      <h3>Official Updates (2027 Session)</h3>
      ${updatesCards}

      <h3>Verification Status Matrix</h3>
      <table>
        <thead>
          <tr>
            <th>Topic</th>
            <th>Verification Class</th>
            <th>Source Reference</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>${verificationRows}</tbody>
      </table>

      <h3>Important Admission FAQs (Roman Urdu)</h3>
      ${faqCards}

      <h3>Admission Terms Dictionary</h3>
      <table>
        <thead>
          <tr>
            <th style="width:180px;">Term</th>
            <th>Roman Urdu Explanation</th>
            <th style="width:120px;">Policy Ref</th>
          </tr>
        </thead>
        <tbody>${glossaryRows}</tbody>
      </table>

      <h3>SAU Mentor Ki Advice (Step-by-Step Student Guidance)</h3>
      ${mentorAdviceCards}
    </section>
  </div>
</body>
</html>`;
}
