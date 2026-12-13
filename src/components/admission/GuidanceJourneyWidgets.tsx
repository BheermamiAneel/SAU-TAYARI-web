import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  GitCompareArrows,
  HelpCircle,
  Info,
  ListChecks,
  RotateCcw,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  ADMISSION_OVERVIEW_DATA,
  GUIDANCE_SECTIONS,
  OFFICIAL_PORTAL_URL,
  PROGRAM_ELIGIBILITY_ROWS,
  type GuidanceSectionId,
  type VerificationStatus,
} from '../../shared/admissionGuidance2027';
import {
  ADMISSION_FAQS,
  ADMISSION_GLOSSARY,
  comparePrograms,
  DOCUMENTS_CHECKLIST_ITEMS,
  getFaqsForSection,
  getGlossaryForSection,
  loadChecklistState,
  MERIT_EXAMPLES,
  OFFICIAL_UPDATES_2027,
  PROGRAM_COMPARE_PRESETS,
  saveChecklistState,
  SECTION_MENTOR_ADVICE,
  SECTION_NEXT_STEPS,
  SECTION_WARNINGS,
  toggleChecklistItem,
} from '../../shared/admissionGuidanceJourneyData';
import { SauMentorAvatar } from '../SauMentorAvatar';

export function VerificationLabel({
  status,
  compact = false,
}: {
  status: VerificationStatus;
  compact?: boolean;
}) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#176044] dark:text-[#6EE7B7] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Verified' : 'Verified'}</span>
      </span>
    );
  }
  if (status === 'awaiting') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9F1239] dark:text-[#FDA4AF] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Awaiting Confirmation</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C5B00] dark:text-[#F2C14E] whitespace-nowrap">
      <BookOpen className="w-3.5 h-3.5 shrink-0" />
      <span>Explanatory Guidance</span>
    </span>
  );
}

export function ProgrammeComparisonPanel() {
  const [selectedSrs, setSelectedSrs] = useState<[number, number, number | 0]>([1, 16, 12]);

  const activeIds = useMemo(
    () => selectedSrs.filter((sr) => sr > 0),
    [selectedSrs],
  );

  const comparison = useMemo(() => comparePrograms(activeIds), [activeIds]);

  const updateSlot = (slotIndex: 0 | 1 | 2, value: number) => {
    setSelectedSrs((prev) => {
      const next: [number, number, number | 0] = [...prev] as [number, number, number | 0];
      next[slotIndex] = value;
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-[#6D1A24] dark:text-[#F2C14E] shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Compare Degree Programmes Side-by-Side
            </h3>
          </div>
          <VerificationLabel status="verified" />
        </div>
        <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
          Neeche se kam az kam 2 aur zyada se zyada 3 programmes select karo taa-ke unki official eligibility, minimum marks, passing-year limit, campus availability aur Self-Finance seat cost ka aasan muqabla dekh sako.
        </p>

        {/* Quick Preset Comparisons */}
        <div className="flex flex-wrap gap-2 pt-1">
          {PROGRAM_COMPARE_PRESETS.map((preset) => {
            const p0 = preset.srList[0] ?? 1;
            const p1 = preset.srList[1] ?? 2;
            const p2 = preset.srList[2] ?? 0;
            const isSelected =
              selectedSrs[0] === p0 && selectedSrs[1] === p1 && selectedSrs[2] === p2;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedSrs([p0, p1, p2])}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#6D1A24] bg-[#6D1A24] text-white dark:border-[#F2C14E] dark:bg-[#F2C14E] dark:text-[#252525]'
                    : 'border-[#EAE2D3] dark:border-[#343740] bg-white dark:bg-[#141519] hover:border-[#6D1A24] dark:hover:border-[#F2C14E] text-[#252525] dark:text-[#F4EFE6]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Programme Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { idx: 0 as const, label: 'Programme 1', optional: false },
          { idx: 1 as const, label: 'Programme 2', optional: false },
          { idx: 2 as const, label: 'Programme 3 (Optional)', optional: true },
        ].map((slot) => (
          <label key={slot.idx} className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
              {slot.label}
            </span>
            <select
              value={selectedSrs[slot.idx]}
              onChange={(e) => updateSlot(slot.idx, Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAE2D3] dark:border-[#343740] bg-white dark:bg-[#18191E] text-xs sm:text-sm font-medium text-[#252525] dark:text-[#F4EFE6]"
            >
              {slot.optional && <option value={0}>None (Sirf 2 Compare Karein)</option>}
              {PROGRAM_ELIGIBILITY_ROWS.map((row) => (
                <option key={row.sr} value={row.sr}>
                  {String(row.sr).padStart(2, '0')}. {row.program}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      {/* Key Differences Summary in Roman Urdu */}
      {comparison.items.length >= 2 ? (
        <>
          <div className="rounded-2xl border border-[#F2C14E]/60 bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                Key Differences Summary
              </p>
              <VerificationLabel status="guidance" />
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] list-disc pl-5">
              {comparison.keyDifferencesRomanUrdu.map((bullet, i) => (
                <li key={i} className="leading-relaxed">
                  {bullet}
                </li>
              ))}
            </ul>
          </div>

          {/* Mobile Card Layout (prevents overflow on 390px) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {comparison.items.map((item) => (
              <div
                key={item.sr}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[#EAE2D3] dark:border-[#2E3036] pb-2">
                  <h4 className="text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                    {item.program}
                  </h4>
                  <span className="font-mono text-[11px] text-[#176044] dark:text-[#6EE7B7] shrink-0">
                    {item.policyPage}
                  </span>
                </div>
                <dl className="space-y-1.5 text-xs">
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Campuses:</dt>
                    <dd className="text-[#252525] dark:text-[#F4EFE6]">{item.campuses}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Subject Groups:</dt>
                    <dd className="text-[#252525] dark:text-[#F4EFE6]">{item.subjectGroups}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Minimum Marks:</dt>
                    <dd className="font-semibold text-[#176044] dark:text-[#6EE7B7]">{item.minimumMarks}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Passing-Year Limit:</dt>
                    <dd className="text-[#252525] dark:text-[#F4EFE6]">{item.examYearWindow}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Subject Ratio:</dt>
                    <dd className="text-[#252525] dark:text-[#F4EFE6]">{item.ratioNote}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Deficiency Courses:</dt>
                    <dd className="text-[#252525] dark:text-[#F4EFE6]">{item.deficiencyRequirement}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">Self-Finance (Sindh Lump Sum):</dt>
                    <dd className="font-mono font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                      {item.selfFinanceSindhLumpSum}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          {/* Desktop Comparison Table */}
          <div className="hidden md:block rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-[#176044] text-white">
                    <th className="px-3.5 py-3 text-left font-semibold w-44">Policy Criteria</th>
                    {comparison.items.map((item) => (
                      <th key={item.sr} className="px-3.5 py-3 text-left font-bold">
                        {item.program}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                  {[
                    { label: 'Faculty / Campus Wing', get: (i: (typeof comparison.items)[number]) => i.facultyOrCampus },
                    { label: 'Campus Availability', get: (i: (typeof comparison.items)[number]) => i.campuses },
                    { label: 'Eligible Subject Groups', get: (i: (typeof comparison.items)[number]) => i.subjectGroups },
                    { label: 'Minimum Marks', get: (i: (typeof comparison.items)[number]) => i.minimumMarks },
                    { label: 'Passing-Year Restriction', get: (i: (typeof comparison.items)[number]) => i.examYearWindow },
                    { label: 'Subject-Group Ratio', get: (i: (typeof comparison.items)[number]) => i.ratioNote },
                    { label: 'Deficiency Condition', get: (i: (typeof comparison.items)[number]) => i.deficiencyRequirement },
                    { label: 'Self-Finance (Sindh Lump Sum)', get: (i: (typeof comparison.items)[number]) => i.selfFinanceSindhLumpSum },
                    { label: 'Self-Finance (Sindh Installments)', get: (i: (typeof comparison.items)[number]) => i.selfFinanceSindhInstallments },
                    { label: 'Other Provinces (Table-III)', get: (i: (typeof comparison.items)[number]) => i.otherProvinceSelfFinance },
                    { label: 'Policy Source Page', get: (i: (typeof comparison.items)[number]) => i.policyPage },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-[#FFF9F5] dark:hover:bg-[#202228] align-top">
                      <th scope="row" className="px-3.5 py-2.5 text-left font-semibold bg-[#FFF9F5] dark:bg-[#1E2026] text-[#6D1A24] dark:text-[#F2C14E]">
                        {row.label}
                      </th>
                      {comparison.items.map((item) => (
                        <td key={item.sr} className="px-3.5 py-2.5 text-[#252525]/90 dark:text-[#E7E1D7]">
                          {row.get(item)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 text-xs sm:text-sm text-[#252525]/80 dark:text-[#B8B2A6]">
          Muqabla dekhne ke liye upar diye gaye dropdowns mein se kam az kam 2 mukhtalif programmes select karein.
        </div>
      )}
    </div>
  );
}

export function MeritFormulaExplanationPanel() {
  return (
    <div className="space-y-4">
      {/* Verified Formula Overview */}
      <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6D1A24] dark:text-[#F2C14E]">
            Official CPN Formula · Policy Clauses III.5 &amp; IV.4–7 (PDF pp. 7, 13)
          </p>
          <VerificationLabel status="verified" />
        </div>

        <p className="font-mono text-xs sm:text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E] bg-white dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036] rounded-xl px-3.5 py-3">
          Aggregate (CPN) = (Matric % × 0.10) + (Intermediate / HSC-I % × 0.20) + (Entry Test % × 0.70)
        </p>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          {[
            { pct: '10%', label: 'Matriculation', note: 'Multiply by 0.10' },
            { pct: '20%', label: 'Intermediate / HSC-I', note: '2024/25 ke liye HSC-II' },
            { pct: '70%', label: 'Entry Test', note: 'Kam az kam 25/100 laazmi' },
          ].map((w) => (
            <div
              key={w.label}
              className="rounded-xl bg-white dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036] p-3 text-center"
            >
              <p className="font-mono text-lg sm:text-2xl font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                {w.pct}
              </p>
              <p className="text-xs font-bold text-[#252525] dark:text-[#F4EFE6] mt-0.5">
                {w.label}
              </p>
              <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6] mt-0.5">{w.note}</p>
            </div>
          ))}
        </div>

        <ul className="space-y-1.5 text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] list-disc pl-5 pt-1">
          <li>
            <strong>Intermediate / HSC-I vs HSC-II (Clause IV.5):</strong> Fresh candidates ke liye HSC-I, jabke 2024 aur 2025 mein pass karne wale candidates ki merit HSC-II marks par calculate hoti hai.
          </li>
          <li>
            <strong>Pre-2026 Year Deduction (Clause IV.6):</strong> Agar Intermediate 2026 se pehle pass ki gayi ho to har guzre saal ke liye 1% aggregate marks total Intermediate marks mein se minus hote hain.
          </li>
          <li>
            <strong>Hafiz-e-Qur’an Bonus (Clause IV.7):</strong> University committee ka test pass karne par percentage nikalne se pehle Intermediate Science total mein 20 marks shamil kiye jate hain.
          </li>
          <li>
            <strong>Tie-Breaker Rule (Clause III.5, PDF p. 7):</strong> Agar do candidates ke CPN marks bilkul barabar hon to faisla Pre-Admission Entry Test ke zyada marks ki bunyad par hoga.
          </li>
        </ul>
      </div>

      {/* Indicative Numerical Examples (NO Calculator in Guidance) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
            Step-by-Step CPN Indicative Examples
          </h3>
          <VerificationLabel status="guidance" />
        </div>

        <div className="space-y-3">
          {MERIT_EXAMPLES.map((ex) => (
            <div
              key={ex.id}
              className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">{ex.title}</h4>
                <span className="font-mono text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                  CPN: {ex.result.aggregate.toFixed(2)}% ·{' '}
                  {ex.result.meetsEntryTestPassThreshold ? 'Qualified (>=25)' : 'Ineligible (<25)'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
                {ex.explanationRomanUrdu}
              </p>
              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs bg-[#FFF9F5] dark:bg-[#1E2026] rounded-xl p-2.5 border border-[#EAE2D3] dark:border-[#2E3036]">
                <div>
                  <span className="block text-[10px] text-[#252525]/70 dark:text-[#B8B2A6]">Matric (10%)</span>
                  <strong className="text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                    +{ex.result.matricComponent.toFixed(2)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#252525]/70 dark:text-[#B8B2A6]">Inter (20%)</span>
                  <strong className="text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                    +{ex.result.interComponent.toFixed(2)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#252525]/70 dark:text-[#B8B2A6]">Test (70%)</span>
                  <strong className="text-[#176044] dark:text-[#6EE7B7] tabular-nums">
                    +{ex.result.entryTestComponent.toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[#252525]/85 dark:text-[#E7E1D7]">
            Ye misalein sirf samjhane (indicative guidance) ke liye hain. Apna andaazan score check karne ke liye homepage wala Aggregate Calculator istemal kar sakte ho.
          </span>
          <Link
            to="/aggregate-calculator"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#176044] hover:bg-[#124B35] text-white font-semibold whitespace-nowrap"
          >
            <span>Open Homepage Calculator</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function DocumentsChecklistPanel() {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadChecklistState());

  useEffect(() => {
    saveChecklistState(checkedIds);
  }, [checkedIds]);

  const portalItems = DOCUMENTS_CHECKLIST_ITEMS.filter((i) => i.category === 'portal');
  const interviewItems = DOCUMENTS_CHECKLIST_ITEMS.filter((i) => i.category === 'test-interview');
  const completedCount = checkedIds.length;
  const totalCount = DOCUMENTS_CHECKLIST_ITEMS.length;

  return (
    <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="w-4 h-4 text-[#176044] dark:text-[#6EE7B7] shrink-0" />
          <h3 className="text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
            Required Documents Interactive Checklist
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <span
            data-testid="docs-checklist-count"
            className="font-mono text-xs font-bold text-[#176044] dark:text-[#6EE7B7] tabular-nums"
          >
            {completedCount} / {totalCount} tayyar
          </span>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-[#252525]/80 dark:text-[#B8B2A6]">
        Apne browser mein save hone wala checklist (zero Firestore reads/writes). Jo documents tayyar ho jayein unhein tick karte jao.
      </p>

      {[
        { heading: '1. Online Portal Uploads & Registration', items: portalItems },
        { heading: '2. Entry Test Day & Interview Originals', items: interviewItems },
      ].map((group) => (
        <div key={group.heading} className="space-y-2">
          <p className="text-xs font-bold text-[#176044] dark:text-[#6EE7B7]">{group.heading}</p>
          <div className="space-y-2">
            {group.items.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCheckedIds((prev) => toggleChecklistItem(prev, item.id))}
                  aria-pressed={checked}
                  className={`w-full text-left rounded-xl border p-3 transition-colors flex items-start gap-3 cursor-pointer ${
                    checked
                      ? 'bg-[#E5F1E9]/65 dark:bg-[#123024] border-[#176044]/40 dark:border-[#6EE7B7]/40'
                      : 'bg-white dark:bg-[#141519] border-[#EAE2D3] dark:border-[#2E3036] hover:border-[#6D1A24]/50'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-[#176044] dark:text-[#6EE7B7] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-[#6D1A24]/60 dark:text-[#F2C14E]/70 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs sm:text-sm font-bold ${
                          checked
                            ? 'line-through text-[#176044] dark:text-[#6EE7B7]'
                            : 'text-[#252525] dark:text-[#F4EFE6]'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="font-mono text-[11px] text-[#252525]/60 dark:text-[#9CA3AF]">
                        {item.policyRef}
                      </span>
                    </div>
                    <p className="text-xs text-[#252525]/80 dark:text-[#D9D3C7]">
                      {item.detailRomanUrdu}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function OfficialUpdatesPanel() {
  return (
    <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] overflow-hidden">
      <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
          Official Updates (Verified Portal &amp; Policy Notices)
        </h3>
        <a
          href={OFFICIAL_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#176044] dark:text-[#6EE7B7] hover:underline"
        >
          <span>Check Live Portal</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
      <div className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
        {OFFICIAL_UPDATES_2027.map((upd) => (
          <div key={upd.id} className="p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                {upd.title}
              </p>
              <VerificationLabel status={upd.status} />
            </div>
            <p className="text-xs text-[#252525]/80 dark:text-[#D9D3C7] leading-relaxed">
              {upd.summaryRomanUrdu}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#252525]/65 dark:text-[#9CA3AF]">
              <span>Date / Scope: {upd.date}</span>
              <a
                href={upd.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:underline"
              >
                <span>{upd.sourceLabel}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SectionWarningsPanel({ sectionId }: { sectionId: GuidanceSectionId }) {
  const warnings = SECTION_WARNINGS[sectionId];
  if (!warnings || warnings.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#9F1239]/25 dark:border-[#FDA4AF]/30 bg-[#FFF9F5] dark:bg-[#23191C] p-4 space-y-2.5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-[#9F1239] dark:text-[#FDA4AF] shrink-0" />
        <h3 className="text-sm font-bold text-[#9F1239] dark:text-[#FDA4AF]">Important Warnings</h3>
      </div>
      <div className="space-y-2">
        {warnings.map((w) => (
          <div key={w.title} className="text-xs sm:text-sm space-y-0.5">
            <p className="font-bold text-[#252525] dark:text-[#F4EFE6]">
              {w.title}{' '}
              <span className="font-normal text-[11px] text-[#6D1A24] dark:text-[#F2C14E]">
                ({w.kind === 'official' ? 'Official Policy Requirement' : 'Practical Reminder'})
              </span>
            </p>
            <p className="text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
              {w.detailRomanUrdu}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SectionContextLearningResources({
  sectionId,
  showAllExplorer = false,
}: {
  sectionId: GuidanceSectionId;
  showAllExplorer?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<'faqs' | 'dictionary'>('faqs');
  const sectionFaqs = useMemo(
    () => (showAllExplorer ? ADMISSION_FAQS : getFaqsForSection(sectionId)),
    [sectionId, showAllExplorer],
  );
  const sectionTerms = useMemo(
    () => (showAllExplorer ? ADMISSION_GLOSSARY : getGlossaryForSection(sectionId)),
    [sectionId, showAllExplorer],
  );

  if (sectionFaqs.length === 0 && sectionTerms.length === 0) return null;

  const hasBoth = sectionFaqs.length > 0 && sectionTerms.length > 0;
  const displayMode: 'faqs' | 'dictionary' = hasBoth
    ? activeTab
    : sectionFaqs.length > 0
      ? 'faqs'
      : 'dictionary';

  return (
    <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] overflow-hidden">
      <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#176044] dark:text-[#6EE7B7] shrink-0" />
          <h3 className="text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
            {showAllExplorer
              ? 'FAQs & Admission Terms Dictionary'
              : displayMode === 'faqs'
                ? 'FAQs (Is Step Ke Sawalat)'
                : 'Admission Terms Dictionary'}
          </h3>
        </div>
        {hasBoth && (
          <div className="inline-flex gap-1 p-1 rounded-lg bg-white dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036]">
            <button
              type="button"
              onClick={() => setActiveTab('faqs')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                activeTab === 'faqs'
                  ? 'bg-[#6D1A24] text-white'
                  : 'text-[#252525]/80 dark:text-[#D9D3C7]'
              }`}
            >
              FAQs ({sectionFaqs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dictionary')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                activeTab === 'dictionary'
                  ? 'bg-[#176044] text-white'
                  : 'text-[#252525]/80 dark:text-[#D9D3C7]'
              }`}
            >
              Terms ({sectionTerms.length})
            </button>
          </div>
        )}
      </div>

      <div className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
        {displayMode === 'faqs'
          ? sectionFaqs.map((faq) => (
              <div key={faq.id} className="p-4 space-y-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#252525] dark:text-[#F4EFE6]">
                    {faq.question}
                  </p>
                  <span className="font-mono text-[11px] text-[#176044] dark:text-[#6EE7B7] shrink-0">
                    {faq.policyRef}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#D9D3C7] leading-relaxed">
                  {faq.answerRomanUrdu}
                </p>
              </div>
            ))
          : sectionTerms.map((term) => (
              <div key={term.term} className="p-4 space-y-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                    {term.term}
                  </p>
                  <span className="font-mono text-[11px] text-[#252525]/60 dark:text-[#9CA3AF] shrink-0">
                    {term.policyRef}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#D9D3C7] leading-relaxed">
                  {term.meaningRomanUrdu}
                </p>
              </div>
            ))}
      </div>
    </div>
  );
}

export function SauMentorAdviceCard({ sectionId }: { sectionId: GuidanceSectionId }) {
  const advice = SECTION_MENTOR_ADVICE[sectionId];
  return (
    <div className="rounded-2xl border border-[#F2C14E]/65 bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SauMentorAvatar className="w-7 h-7 shrink-0" />
          <h3 className="text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
            {advice.title}
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C5B00] dark:text-[#F2C14E]">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>{advice.noteLabel}</span>
        </span>
      </div>
      <p className="text-xs sm:text-sm text-[#252525]/90 dark:text-[#E7E1D7] leading-relaxed">
        {advice.bodyRomanUrdu}
      </p>
    </div>
  );
}

export function WhatShouldIDoNextCard({
  sectionId,
  onSelectSection,
  onBackToOverview,
  homeTarget,
}: {
  sectionId: GuidanceSectionId;
  onSelectSection: (id: GuidanceSectionId) => void;
  onBackToOverview: () => void;
  homeTarget: string;
}) {
  const idx = GUIDANCE_SECTIONS.findIndex((s) => s.id === sectionId);
  const prevSection = idx > 0 ? GUIDANCE_SECTIONS[idx - 1] : null;
  const nextSection =
    idx >= 0 && idx < GUIDANCE_SECTIONS.length - 1 ? GUIDANCE_SECTIONS[idx + 1] : null;
  const nextCard = SECTION_NEXT_STEPS[sectionId];

  return (
    <div className="rounded-2xl border border-[#7A212C]/30 dark:border-[#F2C14E]/35 bg-gradient-to-br from-[#6D1A24] to-[#7A212C] text-white p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {nextCard.isFinalComplete ? (
            <Award className="w-5 h-5 text-[#F2C14E] shrink-0" />
          ) : (
            <Sparkles className="w-5 h-5 text-[#F2C14E] shrink-0" />
          )}
          <h3 className="text-base sm:text-lg font-bold text-white">
            {nextCard.isFinalComplete ? 'Your Admission Journey Is Complete' : 'What Should I Do Next?'}
          </h3>
        </div>
        <span className="font-mono text-xs text-[#F2C14E] tabular-nums">
          Step {String(idx + 1).padStart(2, '0')} / {GUIDANCE_SECTIONS.length}
        </span>
      </div>

      <p className="text-xs sm:text-sm text-[#FFF9F5]/95 leading-relaxed">
        {nextCard.adviceRomanUrdu}
      </p>
      <p className="text-xs text-[#F2C14E] leading-relaxed">
        <strong>Kyun Zaroori Hai:</strong> {nextCard.whyNextMattersRomanUrdu}
      </p>

      <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-2">
          {prevSection && (
            <button
              type="button"
              onClick={() => onSelectSection(prevSection.id)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Previous Section</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center min-h-[42px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 text-[#FFF9F5] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            All 14 Steps Overview
          </button>
        </div>

        {nextSection ? (
          <button
            type="button"
            onClick={() => onSelectSection(nextSection.id)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#F2C14E] hover:bg-[#E2B13D] text-[#252525] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              Next Step: {String(nextSection.order).padStart(2, '0')}. {nextSection.shortTitle}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectSection(GUIDANCE_SECTIONS[0].id)}
              className="inline-flex items-center min-h-[42px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Restart from Step 01
            </button>
            <Link
              to={homeTarget}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#176044] hover:bg-[#124B35] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
            >
              <span>Return to Homepage</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export function OverviewCampusMatrix() {
  return (
    <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
      <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
          Campus-Wise Degree Program Availability (Policy Section II · PDF p. 3)
        </h3>
        <VerificationLabel status="verified" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="bg-[#176044] text-white">
              <th className="px-3 py-2.5 text-left">Sr.</th>
              <th className="px-3 py-2.5 text-left">Degree Program</th>
              <th className="px-3 py-2.5 text-center">Main Campus</th>
              <th className="px-3 py-2.5 text-center">Umerkot Campus</th>
              <th className="px-3 py-2.5 text-center">KCAMS Khairpur</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
            {ADMISSION_OVERVIEW_DATA.campusProgramMatrix.map((row) => (
              <tr key={row.sr} className="hover:bg-[#FFF9F5] dark:hover:bg-[#202228]">
                <td className="px-3 py-2 font-mono">{row.sr}</td>
                <td className="px-3 py-2 font-medium">{row.program}</td>
                <td className="px-3 py-2 text-center font-semibold text-[#176044] dark:text-[#6EE7B7]">
                  {row.main ? 'Offered' : '—'}
                </td>
                <td className="px-3 py-2 text-center font-semibold text-[#252525]/80 dark:text-[#D9D3C7]">
                  {row.umerkot ? 'Offered' : '—'}
                </td>
                <td className="px-3 py-2 text-center font-semibold text-[#252525]/80 dark:text-[#D9D3C7]">
                  {row.kcams ? 'Offered' : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-3 text-xs text-[#252525]/80 dark:text-[#B8B2A6] bg-[#FFF9F5] dark:bg-[#1E2026] border-t border-[#EAE2D3] dark:border-[#2E3036]">
        {ADMISSION_OVERVIEW_DATA.minEnrollmentRule}
      </p>
    </div>
  );
}
