import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2 } from 'lucide-react';
import { calculateIndicativeMerit } from '../shared/admissionGuidance2027';

interface MeritCalculatorPanelProps {
  showPolicyCard?: boolean;
}

export function MeritCalculatorPanel({ showPolicyCard = false }: MeritCalculatorPanelProps) {
  const [inputMode, setInputMode] = useState<'percentage' | 'marks'>('percentage');
  const [matricPct, setMatricPct] = useState('80');
  const [interPct, setInterPct] = useState('75');
  const [matricObt, setMatricObt] = useState('880');
  const [matricTot, setMatricTot] = useState('1100');
  const [interObt, setInterObt] = useState('825');
  const [interTot, setInterTot] = useState('1100');
  const [entryTestMarks, setEntryTestMarks] = useState('65');
  const [passedBefore2026, setPassedBefore2026] = useState(false);
  const [yearsBefore, setYearsBefore] = useState('1');
  const [hafizBonus, setHafizBonus] = useState(false);
  const [justCalculated, setJustCalculated] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const computed = useMemo(() => {
    let mPct = Number(matricPct);
    let iPct = Number(interPct);

    if (inputMode === 'marks') {
      const mO = Number(matricObt);
      const mT = Number(matricTot);
      mPct = mT > 0 && Number.isFinite(mO) ? (mO / mT) * 100 : 0;

      const iO = Number(interObt) + (hafizBonus ? 20 : 0);
      const iT = Number(interTot);
      iPct = iT > 0 && Number.isFinite(iO) ? (iO / iT) * 100 : 0;
    }

    const eMarks = Number(entryTestMarks);
    return calculateIndicativeMerit({
      matricPercentage: Number.isFinite(mPct) ? mPct : 0,
      intermediatePercentage: Number.isFinite(iPct) ? iPct : 0,
      entryTestMarks: Number.isFinite(eMarks) ? eMarks : 0,
      passedInterBefore2026: passedBefore2026,
      yearsBefore2026: passedBefore2026 ? Number(yearsBefore) : 0,
    });
  }, [
    inputMode,
    matricPct,
    interPct,
    matricObt,
    matricTot,
    interObt,
    interTot,
    entryTestMarks,
    passedBefore2026,
    yearsBefore,
    hafizBonus,
  ]);

  const handleCalculateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJustCalculated(true);
    resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => setJustCalculated(false), 1200);
  };

  return (
    <div className="space-y-5">
      {showPolicyCard && (
        <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 sm:p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#6D1A24] dark:text-[#F2C14E]">
              Official CPN Weightage · Policy Clause IV.4–7 (PDF p. 13)
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F5E3B] dark:text-[#6EE7B7]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Officially Verified</span>
            </span>
          </div>
          <p className="font-mono text-xs sm:text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] bg-white dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036] rounded-xl px-3.5 py-2.5">
            Aggregate = (Matric percentage × 0.10) + (Intermediate percentage × 0.20) + (Entry Test percentage × 0.70)
          </p>
          <ul className="text-xs text-[#252525]/80 dark:text-[#B8B2A6] space-y-1 pt-1">
            <li>· Matriculation: <strong>10%</strong> · Intermediate / HSC-I (HSC-II for 2024 &amp; 2025 candidates): <strong>20%</strong> · Entry Test: <strong>70%</strong></li>
            <li>· Deduction: 1% of aggregate marks deducted per year if Intermediate was passed before 2026 (Clause IV.6).</li>
            <li>· Hafiz-e-Qur’an: 20 marks added to Intermediate Science total marks after passing the committee test (Clause IV.7).</li>
            <li>· Tie-breaker: Higher Pre-Admission Entry Test score prevails (Clause III.5, PDF p. 7).</li>
          </ul>
        </div>
      )}

      {/* Main Unified SAU Merit Calculator Card */}
      <section
        aria-labelledby="sau-merit-calculator-heading"
        className="rounded-3xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] shadow-md overflow-hidden"
      >
        {/* Premium Maroon Header */}
        <div className="bg-[#6D1A24] text-white px-4 py-4 sm:px-6 sm:py-5 border-b border-[#F2C14E]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#F2C14E] text-[#6D1A24] flex items-center justify-center shrink-0 shadow-xs">
              <Calculator className="w-5.5 h-5.5" />
            </div>
            <div className="min-w-0">
              <h2
                id="sau-merit-calculator-heading"
                className="font-display text-lg sm:text-xl font-bold text-white leading-tight"
              >
                SAU Merit Calculator
              </h2>
              <p className="text-xs sm:text-sm text-[#FFF9F5]/85 mt-0.5">
                Estimate your admission aggregate
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Calculator input mode"
            className="inline-flex self-start sm:self-auto rounded-xl bg-black/25 p-1 border border-white/15 shrink-0"
          >
            <button
              type="button"
              onClick={() => setInputMode('percentage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                inputMode === 'percentage'
                  ? 'bg-[#F2C14E] text-[#252525] shadow-xs'
                  : 'text-[#FFF9F5]/85 hover:text-white'
              }`}
            >
              Enter Percentages
            </button>
            <button
              type="button"
              onClick={() => setInputMode('marks')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                inputMode === 'marks'
                  ? 'bg-[#F2C14E] text-[#252525] shadow-xs'
                  : 'text-[#FFF9F5]/85 hover:text-white'
              }`}
            >
              Enter Marks
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Compact Merit Formula Section with Three Percentage Indicators */}
          <div className="rounded-2xl bg-[#FFF9F5] dark:bg-[#1E2026] border border-[#EAE2D3] dark:border-[#2E3036] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                📊 Merit Formula
              </p>
              <p className="text-xs font-semibold text-[#1F5E3B] dark:text-[#6EE7B7]">
                ✅ Minimum Entry Test Marks: 25/100
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-xl bg-white dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036] px-1.5 py-2.5 sm:px-2.5 text-center shadow-2xs min-w-0">
                <p className="font-mono text-lg sm:text-2xl font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                  10%
                </p>
                <p className="text-[11px] sm:text-xs font-semibold text-[#252525]/85 dark:text-[#E7E1D7] mt-0.5">
                  Matric
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036] px-1.5 py-2.5 sm:px-2.5 text-center shadow-2xs min-w-0">
                <p className="font-mono text-lg sm:text-2xl font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                  20%
                </p>
                <p className="text-[10.5px] sm:text-xs font-semibold text-[#252525]/85 dark:text-[#E7E1D7] mt-0.5 leading-tight break-words">
                  Intermediate/<wbr />HSC-I
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141519] border border-[#F2C14E]/80 dark:border-[#F2C14E]/45 px-1.5 py-2.5 sm:px-2.5 text-center shadow-2xs min-w-0">
                <p className="font-mono text-lg sm:text-2xl font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                  70%
                </p>
                <p className="text-[11px] sm:text-xs font-semibold text-[#252525]/85 dark:text-[#E7E1D7] mt-0.5">
                  Entry Test
                </p>
              </div>
            </div>
          </div>

          {/* Input Form */}
          <form onSubmit={handleCalculateSubmit} className="space-y-4">
            {inputMode === 'percentage' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                    Matriculation Percentage (%)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={matricPct}
                    onChange={(e) => setMatricPct(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                    Intermediate Percentage (%)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={interPct}
                    onChange={(e) => setInterPct(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                    Entry Test Marks (out of 100)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={entryTestMarks}
                    onChange={(e) => setEntryTestMarks(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                      Matric Obtained
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={matricObt}
                      onChange={(e) => setMatricObt(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                      Matric Total
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={matricTot}
                      onChange={(e) => setMatricTot(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                      Inter Obtained
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={interObt}
                      onChange={(e) => setInterObt(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                      Inter Total
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={interTot}
                      onChange={(e) => setInterTot(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                      Entry Test (/100)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={entryTestMarks}
                      onChange={(e) => setEntryTestMarks(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] text-sm font-mono tabular-nums text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#6D1A24] dark:focus:outline-[#F2C14E]"
                    />
                  </label>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#252525]/85 dark:text-[#E7E1D7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hafizBonus}
                    onChange={(e) => setHafizBonus(e.target.checked)}
                    className="w-4 h-4 accent-[#6D1A24]"
                  />
                  <span>Add +20 Hafiz-e-Qur’an marks to Intermediate total (subject to committee test)</span>
                </label>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pt-2 border-t border-[#EAE2D3] dark:border-[#2E3036]">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#252525]/85 dark:text-[#E7E1D7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={passedBefore2026}
                    onChange={(e) => setPassedBefore2026(e.target.checked)}
                    className="w-4 h-4 accent-[#6D1A24]"
                  />
                  <span>Intermediate passed before 2026 (1% deduction per year)</span>
                </label>
                {passedBefore2026 && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                    <span>Years before 2026:</span>
                    <select
                      value={yearsBefore}
                      onChange={(e) => setYearsBefore(e.target.value)}
                      className="min-h-[38px] px-2.5 rounded-lg border border-[#DFD5C5] dark:border-[#343740] bg-[#FFF9F5] dark:bg-[#141519] font-mono text-xs"
                    >
                      <option value="1">1 year (-1%)</option>
                      <option value="2">2 years (-2%)</option>
                      <option value="3">3 years (-3%)</option>
                      <option value="4">4 years (-4%)</option>
                    </select>
                  </label>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#6D1A24] hover:bg-[#5A151D] text-white border border-[#F2C14E]/60 text-sm font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Calculator className="w-4 h-4 text-[#F2C14E] shrink-0" />
                <span>Calculate My Aggregate</span>
              </button>
            </div>
          </form>

          {/* Aggregate Result Presentation */}
          <div
            ref={resultRef}
            className={`rounded-2xl bg-[#6D1A24] text-white p-4 sm:p-5 space-y-3.5 border transition-shadow ${
              justCalculated
                ? 'border-[#F2C14E] shadow-[0_0_0_3px_rgba(242,193,78,0.28)]'
                : 'border-[#F2C14E]/35 shadow-sm'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#F2C14E] font-bold">
                  Estimated SAU Aggregate
                </p>
                <p
                  data-testid="aggregate-result-value"
                  className="font-mono text-3xl sm:text-4xl font-bold tabular-nums mt-0.5 text-white"
                >
                  {computed.aggregate.toFixed(2)}%
                </p>
              </div>
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl ${
                    computed.meetsEntryTestPassThreshold
                      ? 'bg-[#1F5E3B] text-white'
                      : 'bg-[#9F1239] text-white'
                  }`}
                >
                  {computed.meetsEntryTestPassThreshold ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {computed.meetsEntryTestPassThreshold
                      ? 'Meets 25/100 Minimum Entry Test Mark'
                      : 'Below 25/100 Minimum Qualifying Mark'}
                  </span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-white/15 text-xs">
              <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 sm:p-3">
                <p className="text-[#FFF9F5]/80 font-medium">Matric (10%)</p>
                <p className="font-mono font-bold text-sm sm:text-base text-[#F2C14E] tabular-nums mt-0.5">
                  +{computed.matricComponent.toFixed(2)}
                </p>
                <p className="text-[11px] text-[#FFF9F5]/75 tabular-nums">
                  from {computed.effectiveMatricPct.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 sm:p-3">
                <p className="text-[#FFF9F5]/80 font-medium">Inter (20%)</p>
                <p className="font-mono font-bold text-sm sm:text-base text-[#F2C14E] tabular-nums mt-0.5">
                  +{computed.interComponent.toFixed(2)}
                </p>
                <p className="text-[11px] text-[#FFF9F5]/75 tabular-nums">
                  from {computed.effectiveInterPct.toFixed(1)}%
                  {computed.yearDeductionPct > 0 ? ` (-${computed.yearDeductionPct}%)` : ''}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 sm:p-3">
                <p className="text-[#FFF9F5]/80 font-medium">Entry Test (70%)</p>
                <p className="font-mono font-bold text-sm sm:text-base text-[#F2C14E] tabular-nums mt-0.5">
                  +{computed.entryTestComponent.toFixed(2)}
                </p>
                <p className="text-[11px] text-[#FFF9F5]/75 tabular-nums">
                  from {computed.effectiveEntryTestPct.toFixed(1)}%
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#FFF9F5]/85 leading-relaxed">
              Disclaimer: Calculated results are indicative estimates only until confirmed by Sindh Agriculture University’s official merit list.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
