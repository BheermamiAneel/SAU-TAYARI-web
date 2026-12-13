import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Calendar,
  ExternalLink,
  Eye,
  FileCheck2,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ADMISSION_CATEGORIES_DATA,
  ADMISSION_OVERVIEW_DATA,
  ADMISSION_VERIFICATION_DATE,
  ENTRY_TEST_PATTERN_DATA,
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
  type GuidanceSectionId,
} from '../../shared/admissionGuidance2027';
import { buildStandaloneAdmissionGuideHtml } from '../../utils/admissionGuideHtml';
import {
  DocumentsChecklistPanel,
  MeritFormulaExplanationPanel,
  OfficialUpdatesPanel,
  OverviewCampusMatrix,
  ProgrammeComparisonPanel,
  SauMentorAdviceCard,
  SectionContextLearningResources,
  SectionWarningsPanel,
  VerificationLabel,
  WhatShouldIDoNextCard,
} from './GuidanceJourneyWidgets';

function formatPkr(amount: number): string {
  return amount === 0 ? '0' : amount.toLocaleString('en-US');
}

function SeatDistributionPanel() {
  const [selectedDivision, setSelectedDivision] = useState<string>('All Divisions');
  const [activeTable, setActiveTable] = useState<'table-v' | 'table-vi' | 'table-vii' | 'campuses'>('table-vi');

  const divisions = useMemo(() => {
    const unique = Array.from(new Set(TABLE_VI_DISTRICT_MERIT_SEATS.map((r) => r.division)));
    return ['All Divisions', ...unique];
  }, []);

  const filteredTableVI = useMemo(
    () =>
      selectedDivision === 'All Divisions'
        ? TABLE_VI_DISTRICT_MERIT_SEATS
        : TABLE_VI_DISTRICT_MERIT_SEATS.filter((r) => r.division === selectedDivision),
    [selectedDivision],
  );

  const filteredTableVII = useMemo(
    () =>
      selectedDivision === 'All Divisions'
        ? TABLE_VII_ADDITIONAL_BS_SEATS
        : TABLE_VII_ADDITIONAL_BS_SEATS.filter(
            (r) => r.division === selectedDivision || r.division === 'Reserved & Self-Finance',
          ),
    [selectedDivision],
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-1.5 text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7]">
        <p className="font-bold text-[#6D1A24] dark:text-[#F2C14E]">
          Campus aur Table ke Lihaaz se Alag Seat Totals
        </p>
        <p className="leading-relaxed">
          Har campus aur degree group ki seats Policy PDF mein alag tables (Table-V se Table-IX) mein di gayi hain, is liye inhein ek sath mix karne ke bajaye har table ko alag check karo.
        </p>
      </div>

      {/* Separate Campus Scope Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-3">
          <p className="text-[11px] font-semibold text-[#6D1A24] dark:text-[#F2C14E]">Table-V · Main Campus Core</p>
          <p className="font-mono text-xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-0.5">1,840</p>
          <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">8 core programs (PDF p. 19)</p>
        </div>
        <div className="rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-3">
          <p className="text-[11px] font-semibold text-[#176044] dark:text-[#6EE7B7]">Table-VII · Main Campus BS</p>
          <p className="font-mono text-xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-0.5">680</p>
          <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">8 additional BS programs (PDF p. 21)</p>
        </div>
        <div className="rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-3">
          <p className="text-[11px] font-semibold text-[#6D1A24] dark:text-[#F2C14E]">Table-VIII · KCAMS</p>
          <p className="font-mono text-xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-0.5">326</p>
          <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">5 programs, Khairpur (PDF p. 22)</p>
        </div>
        <div className="rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-3">
          <p className="text-[11px] font-semibold text-[#176044] dark:text-[#6EE7B7]">Table-IX · Umerkot</p>
          <p className="font-mono text-xl font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums mt-0.5">250</p>
          <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">4 programs, Umerkot (PDF p. 22)</p>
        </div>
      </div>

      {/* Table Switcher Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#FFF9F5] dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036]">
        {[
          { id: 'table-vi', label: 'Table VI · Districts (1,222)' },
          { id: 'table-v', label: 'Table V · Main Campus (1,840)' },
          { id: 'table-vii', label: 'Table VII · BS Programs (680)' },
          { id: 'campuses', label: 'Tables VIII & IX · KCAMS & Umerkot' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTable(tab.id as typeof activeTable)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTable === tab.id
                ? 'bg-[#6D1A24] text-white'
                : 'text-[#252525]/80 dark:text-[#D9D3C7] hover:bg-white dark:hover:bg-[#1E2026]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {(activeTable === 'table-vi' || activeTable === 'table-vii') && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="division-filter" className="text-xs font-semibold text-[#252525]/80 dark:text-[#B8B2A6]">
            Division Filter Karein:
          </label>
          <select
            id="division-filter"
            value={selectedDivision}
            onChange={(e) => setSelectedDivision(e.target.value)}
            className="min-h-[38px] px-3 rounded-xl border border-[#EAE2D3] dark:border-[#343740] bg-white dark:bg-[#18191E] text-xs font-semibold text-[#252525] dark:text-[#F4EFE6]"
          >
            {divisions.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeTable === 'table-vi' && (
        <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
          <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
            <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Table-VI · SAU Main Campus District-Wise Merit Seats (1,222 Total · PDF p. 20)
            </p>
            <VerificationLabel status="verified" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#176044] text-white">
                  <th className="px-3 py-2.5 text-left font-semibold sticky left-0 z-10 bg-[#176044] border-r border-white/15">
                    Division / District
                  </th>
                  {MAIN_CAMPUS_PROGRAMS_8_COLS.map((c) => (
                    <th key={c} className="px-2.5 py-2.5 text-right font-semibold whitespace-nowrap">{c}</th>
                  ))}
                  <th className="px-3 py-2.5 text-right font-bold whitespace-nowrap">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                {filteredTableVI.map((row) => (
                  <tr
                    key={`${row.division}-${row.district}`}
                    className={
                      row.isSubTotal
                        ? 'bg-[#F4EFE6] dark:bg-[#23252C] font-bold'
                        : 'group bg-white dark:bg-[#18191E] hover:bg-[#FFF9F5] dark:hover:bg-[#202228]'
                    }
                  >
                    <td
                      className={`px-3 py-2 whitespace-nowrap sticky left-0 z-10 border-r border-[#EAE2D3] dark:border-[#2E3036] ${
                        row.isSubTotal
                          ? 'bg-[#F4EFE6] dark:bg-[#23252C]'
                          : 'bg-white dark:bg-[#18191E] group-hover:bg-[#FFF9F5] dark:group-hover:bg-[#202228]'
                      }`}
                    >
                      {row.district}
                    </td>
                    {row.seats.map((s, idx) => (
                      <td key={idx} className="px-2.5 py-2 text-right font-mono tabular-nums">{s}</td>
                    ))}
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{row.total}</td>
                  </tr>
                ))}
                <tr className="bg-[#6D1A24] text-white font-bold">
                  <td className="px-3 py-2.5 whitespace-nowrap sticky left-0 z-10 bg-[#6D1A24] border-r border-white/20">
                    Grand-Total (Table-VI)
                  </td>
                  {[353, 195, 145, 128, 119, 160, 61, 61].map((v, i) => (
                    <td key={i} className="px-2.5 py-2.5 text-right font-mono tabular-nums">{v}</td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">1222</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTable === 'table-v' && (
        <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
          <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
            <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Table-V · Main Campus Faculty-Wise Breakup Across All Categories (1,840 Total · PDF p. 19)
            </p>
            <VerificationLabel status="verified" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#176044] text-white">
                  <th className="px-3 py-2.5 text-left font-semibold">Category / Division</th>
                  {MAIN_CAMPUS_PROGRAMS_8_COLS.map((c) => (
                    <th key={c} className="px-2.5 py-2.5 text-right font-semibold whitespace-nowrap">{c}</th>
                  ))}
                  <th className="px-3 py-2.5 text-right font-bold whitespace-nowrap">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                {TABLE_V_MAIN_CAMPUS_SEATS.map((row) => (
                  <tr
                    key={row.category}
                    className={
                      row.group === 'Total'
                        ? 'bg-[#6D1A24] text-white font-bold'
                        : row.group === 'SubTotal'
                          ? 'bg-[#F4EFE6] dark:bg-[#23252C] font-bold'
                          : 'hover:bg-[#FFF9F5] dark:hover:bg-[#202228]'
                    }
                  >
                    <td className="px-3 py-2 min-w-[200px]">{row.category}</td>
                    {row.seats.map((s, idx) => (
                      <td key={idx} className="px-2.5 py-2 text-right font-mono tabular-nums">{s}</td>
                    ))}
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTable === 'table-vii' && (
        <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
          <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
            <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Table-VII · Main Campus Additional BS Programs (680 Total · PDF p. 21)
            </p>
            <VerificationLabel status="verified" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#176044] text-white">
                  <th className="px-3 py-2.5 text-left font-semibold sticky left-0 z-10 bg-[#176044] border-r border-white/15">
                    Division / District / Quota
                  </th>
                  {TABLE_VII_BS_COLS.map((c) => (
                    <th key={c} className="px-2.5 py-2.5 text-right font-semibold whitespace-nowrap">{c}</th>
                  ))}
                  <th className="px-3 py-2.5 text-right font-bold whitespace-nowrap">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                {filteredTableVII.map((row) => (
                  <tr
                    key={`${row.division}-${row.district}`}
                    className={
                      row.isSubTotal
                        ? 'bg-[#F4EFE6] dark:bg-[#23252C] font-bold'
                        : 'group bg-white dark:bg-[#18191E] hover:bg-[#FFF9F5] dark:hover:bg-[#202228]'
                    }
                  >
                    <td
                      className={`px-3 py-2 whitespace-nowrap sticky left-0 z-10 border-r border-[#EAE2D3] dark:border-[#2E3036] ${
                        row.isSubTotal
                          ? 'bg-[#F4EFE6] dark:bg-[#23252C]'
                          : 'bg-white dark:bg-[#18191E] group-hover:bg-[#FFF9F5] dark:group-hover:bg-[#202228]'
                      }`}
                    >
                      {row.district}
                    </td>
                    {row.seats.map((s, idx) => (
                      <td key={idx} className="px-2.5 py-2 text-right font-mono tabular-nums">{s}</td>
                    ))}
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{row.total}</td>
                  </tr>
                ))}
                <tr className="bg-[#6D1A24] text-white font-bold">
                  <td className="px-3 py-2.5 whitespace-nowrap sticky left-0 z-10 bg-[#6D1A24] border-r border-white/20">
                    Grand Total (Table-VII)
                  </td>
                  {[85, 85, 85, 85, 85, 85, 85, 85].map((v, i) => (
                    <td key={i} className="px-2.5 py-2.5 text-right font-mono tabular-nums">{v}</td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">680</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTable === 'campuses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">{TABLE_VIII_KCAMS_SEATS.title}</p>
                <VerificationLabel status="verified" />
              </div>
              <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">{TABLE_VIII_KCAMS_SEATS.policyRef}</p>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#176044] text-white">
                  <th className="px-3 py-2 text-left">Sr.</th>
                  <th className="px-3 py-2 text-left">Degree Program</th>
                  <th className="px-3 py-2 text-right">Seats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                {TABLE_VIII_KCAMS_SEATS.rows.map((r) => (
                  <tr key={r.sr}>
                    <td className="px-3 py-2 font-mono">{r.sr}</td>
                    <td className="px-3 py-2">{r.program}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{r.seats}</td>
                  </tr>
                ))}
                <tr className="bg-[#6D1A24] text-white font-bold">
                  <td colSpan={2} className="px-3 py-2.5">Total KCAMS Seats</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{TABLE_VIII_KCAMS_SEATS.total}</td>
                </tr>
              </tbody>
            </table>
            <p className="p-3 text-[11px] text-[#252525]/80 dark:text-[#B8B2A6]">{TABLE_VIII_KCAMS_SEATS.note}</p>
          </div>

          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">{TABLE_IX_UMERKOT_SEATS.title}</p>
                <VerificationLabel status="verified" />
              </div>
              <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">{TABLE_IX_UMERKOT_SEATS.policyRef}</p>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#176044] text-white">
                  <th className="px-3 py-2 text-left">Sr.</th>
                  <th className="px-3 py-2 text-left">Degree Program</th>
                  <th className="px-3 py-2 text-right">Seats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                {TABLE_IX_UMERKOT_SEATS.rows.map((r) => (
                  <tr key={r.sr}>
                    <td className="px-3 py-2 font-mono">{r.sr}</td>
                    <td className="px-3 py-2">{r.program}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{r.seats}</td>
                  </tr>
                ))}
                <tr className="bg-[#6D1A24] text-white font-bold">
                  <td colSpan={2} className="px-3 py-2.5">Total Umerkot Campus Seats</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{TABLE_IX_UMERKOT_SEATS.total}</td>
                </tr>
              </tbody>
            </table>
            <p className="p-3 text-[11px] text-[#252525]/80 dark:text-[#B8B2A6]">{TABLE_IX_UMERKOT_SEATS.note}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function DownloadGuidePanel() {
  const { siteSettings } = useApp();
  const [showPreview, setShowPreview] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const printFrameRef = useRef<HTMLIFrameElement | null>(null);

  const absoluteLogoUrl = useMemo(() => {
    if (!siteSettings.logoUrl) return undefined;
    if (/^https?:\/\//i.test(siteSettings.logoUrl)) return siteSettings.logoUrl;
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${siteSettings.logoUrl.startsWith('/') ? '' : '/'}${siteSettings.logoUrl}`;
    }
    return undefined;
  }, [siteSettings.logoUrl]);

  const guideHtml = useMemo(
    () => buildStandaloneAdmissionGuideHtml(absoluteLogoUrl),
    [absoluteLogoUrl],
  );

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  useEffect(() => {
    const blob = new Blob([guideHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [guideHtml]);

  const handlePrintPdf = () => {
    if (printFrameRef.current?.contentWindow) {
      printFrameRef.current.contentWindow.focus();
      printFrameRef.current.contentWindow.print();
      setDownloadStatus('Print / Save as PDF dialog open ho gaya hai.');
      return;
    }
    window.print();
  };

  return (
    <div id="download-guide-panel" className="space-y-4">
      <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-bold text-[#6D1A24] dark:text-[#F2C14E]">
            Download Complete Admission Guide (A4 HTML &amp; Print-to-PDF)
          </h3>
          <span className="text-xs font-mono text-[#252525]/70 dark:text-[#B8B2A6]">
            Last verified: {ADMISSION_VERIFICATION_DATE}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
          Yahan se offline-ready A4 Admission Guide download karo ya browser ke zariye Save as PDF karo. Is guide mein tamam 14 steps ki Roman Urdu explanations, Eligibility, Programme Comparison table, CPN formula aur misalein, Tables I–IV fees, Tables V–IX seat breakup, Documents Checklist, FAQs, Dictionary aur SAU Mentor ki advice shamil hai.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {blobUrl && (
            <a
              href={blobUrl}
              download="SAU-Tayari-Admission-Guidance-2027.html"
              onClick={() => setDownloadStatus('SAU-Tayari-Admission-Guidance-2027.html download ho gayi hai.')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#6D1A24] hover:bg-[#5A151D] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
            >
              <ArrowDownToLine className="w-4 h-4 shrink-0" />
              <span>Download Complete Guide (HTML)</span>
            </a>
          )}

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#176044] hover:bg-[#124B35] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Print / Save as PDF (A4)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#7A212C]/35 dark:border-[#F2C14E]/45 bg-white dark:bg-[#141519] text-[#6D1A24] dark:text-[#F2C14E] text-xs sm:text-sm font-bold hover:bg-[#FAF6EE] dark:hover:bg-[#22242C] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>{showPreview ? 'Hide A4 Preview' : 'Preview A4 Guide'}</span>
          </button>
        </div>

        {downloadStatus && (
          <p className="text-xs font-semibold text-[#176044] dark:text-[#6EE7B7]" role="status">
            {downloadStatus}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-[#F2C14E]/70 bg-white dark:bg-[#18191E] p-3.5 text-xs text-[#252525]/85 dark:text-[#B8B2A6] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#6D1A24] dark:text-[#F2C14E] shrink-0 mt-0.5" />
        <span>
          <strong>Independent Preparation Resource:</strong> Downloadable guide mein wazeh likha hai ke SAU Tayari ek independent student guidance platform hai aur Sindh Agriculture University ki official publication nahi hai.
        </span>
      </div>

      <iframe
        ref={printFrameRef}
        title="Printable SAU Admission Guidance 2027"
        srcDoc={guideHtml}
        className={
          showPreview
            ? 'w-full h-[640px] rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white shadow-sm'
            : 'sr-only w-0 h-0 border-0'
        }
      />
    </div>
  );
}

interface SectionContentProps {
  sectionId: GuidanceSectionId;
  onSelectSection: (id: GuidanceSectionId) => void;
  onBackToOverview: () => void;
  homeTarget: string;
}

export function AdmissionGuidanceSectionContent({
  sectionId,
  onSelectSection,
  onBackToOverview,
  homeTarget,
}: SectionContentProps) {
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | '2024' | '2022'>('all');

  const renderSectionBody = () => {
    if (sectionId === 'overview') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 text-xs sm:text-sm text-[#252525]/90 dark:text-[#E7E1D7] leading-relaxed">
            {ADMISSION_OVERVIEW_DATA.overviewRomanUrdu}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D1A24] dark:text-[#F2C14E]">
                Admission Title
              </p>
              <p className="text-base font-bold text-[#252525] dark:text-[#F4EFE6] mt-1">
                {ADMISSION_OVERVIEW_DATA.title}
              </p>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                {ADMISSION_OVERVIEW_DATA.sessionLabel}
              </p>
            </div>
            <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#176044] dark:text-[#6EE7B7]">
                University &amp; Campuses
              </p>
              <p className="text-base font-bold text-[#252525] dark:text-[#F4EFE6] mt-1">
                {ADMISSION_OVERVIEW_DATA.university}
              </p>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
                Main Campus · KCAMS Khairpur · Umerkot Campus
              </p>
            </div>
            <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D1A24] dark:text-[#F2C14E]">
                Controlling Source
              </p>
              <p className="text-sm font-bold text-[#252525] dark:text-[#F4EFE6] mt-1">
                {ADMISSION_OVERVIEW_DATA.controllingDocument}
              </p>
              <div className="mt-1.5">
                <VerificationLabel status="verified" />
              </div>
            </div>
          </div>

          <OverviewCampusMatrix />
        </div>
      );
    }

    if (sectionId === 'dates') {
      return (
        <div className="space-y-4">
          <div className="space-y-3">
            {IMPORTANT_DATES_DATA.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#6D1A24] dark:text-[#F2C14E] shrink-0" />
                    <h3 className="text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                      {item.label}
                    </h3>
                  </div>
                  <VerificationLabel status={item.status} />
                </div>
                <p className="font-mono text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                  {item.dateText}
                </p>
                <p className="text-xs font-semibold text-[#176044] dark:text-[#6EE7B7]">
                  Scope: {item.scope}
                </p>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#D9D3C7] leading-relaxed">
                  {item.note}
                </p>
                <p className="text-[11px] text-[#252525]/60 dark:text-[#9CA3AF]">
                  Source: {item.source}
                </p>
              </div>
            ))}
          </div>

          <OfficialUpdatesPanel />

          <p className="text-xs text-[#252525]/80 dark:text-[#B8B2A6]">
            Tamam tareekhein aur test centre intezamat Sindh Agriculture University ke official portal{' '}
            <a
              href={OFFICIAL_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#6D1A24] dark:text-[#F2C14E] underline"
            >
              admission.sau.edu.pk
            </a>{' '}
            ke tabey hain.
          </p>
        </div>
      );
    }

    if (sectionId === 'eligibility') {
      const filtered = PROGRAM_ELIGIBILITY_ROWS.filter((row) => {
        if (eligibilityFilter === '2024') return row.examYearWindow.includes('2024');
        if (eligibilityFilter === '2022') return row.examYearWindow.includes('2022');
        return true;
      });

      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-2 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                General Supplementary Rule · Policy Clause III.2 (PDF p. 4)
              </p>
              <VerificationLabel status="verified" />
            </div>
            <p className="text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
              Intermediate <strong>Supplementary Examination 2026</strong> mein baithne ya pass karne wale candidates <strong>eligible NAHI hain</strong>. Sirf <strong>Supplementary 2024 aur 2025</strong> mein pass karne wale candidates consider kiye jayenge.
            </p>
            <p className="text-xs text-[#9F1239] dark:text-[#FDA4AF] font-semibold">
              Zaroori Farq: DVM mein Annual 2024 tak wale apply kar sakte hain, jabke BS Poultry Science, BS Fisheries &amp; Aquaculture, BS Dairy Technology, BS Environmental Science aur BS AIET mein Annual 2022 tak wale apply kar sakte hain.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#FFF9F5] dark:bg-[#141519] border border-[#EAE2D3] dark:border-[#2E3036]">
            {[
              { id: 'all', label: 'All 16 Programs' },
              { id: '2024', label: 'Up to Annual 2024' },
              { id: '2022', label: 'Up to Annual 2022' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEligibilityFilter(tab.id as typeof eligibilityFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  eligibilityFilter === tab.id
                    ? 'bg-[#6D1A24] text-white'
                    : 'text-[#252525]/80 dark:text-[#D9D3C7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filtered.map((row) => (
              <div
                key={row.sr}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                      {String(row.sr).padStart(2, '0')}. {row.program}
                    </h3>
                    <p className="text-xs text-[#176044] dark:text-[#6EE7B7] font-semibold">
                      {row.campuses} · {row.policyPage}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums">
                    {row.minimumMarks}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7]">
                  <strong>Required Subjects:</strong> {row.subjectGroups}
                </p>
                <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                  <strong>Passing-Year Window:</strong> {row.examYearWindow}
                </p>
                {row.ratioNote && (
                  <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                    Verified Subject-Group Ratio: {row.ratioNote}
                  </p>
                )}
                {row.footnote && (
                  <p className="text-xs text-[#252525]/80 dark:text-[#B8B2A6] bg-[#FFF9F5] dark:bg-[#1E2026] rounded-lg px-3 py-2 border border-[#EAE2D3] dark:border-[#2E3036]">
                    {row.footnote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (sectionId === 'comparison') {
      return <ProgrammeComparisonPanel />;
    }

    if (sectionId === 'entry-test') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total MCQs', value: String(ENTRY_TEST_PATTERN_DATA.totalMcqs) },
              { label: 'Total Marks', value: String(ENTRY_TEST_PATTERN_DATA.totalMarks) },
              { label: 'Duration', value: `${ENTRY_TEST_PATTERN_DATA.durationMinutes} min` },
              { label: 'Min. Passing Marks', value: String(ENTRY_TEST_PATTERN_DATA.passingMarks) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-3.5 text-center"
              >
                <p className="text-[11px] font-semibold text-[#252525]/70 dark:text-[#B8B2A6]">{stat.label}</p>
                <p className="font-mono text-2xl font-bold text-[#6D1A24] dark:text-[#F2C14E] tabular-nums mt-0.5">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
              <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                Subject-Wise MCQs Distribution · Policy Clause IV.3 (PDF p. 12)
              </p>
              <VerificationLabel status="verified" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-[#176044] text-white">
                    <th className="px-3.5 py-2.5 text-left">Subject</th>
                    <th className="px-3.5 py-2.5 text-right">Questions</th>
                    <th className="px-3.5 py-2.5 text-right">Marks</th>
                    <th className="px-3.5 py-2.5 text-left">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                  {ENTRY_TEST_PATTERN_DATA.subjectDistribution.map((row) => (
                    <tr key={row.subject}>
                      <td className="px-3.5 py-2.5 font-semibold">{row.subject}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{row.questions}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{row.marks}</td>
                      <td className="px-3.5 py-2.5 text-xs text-[#252525]/75 dark:text-[#B8B2A6]">{row.time}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#6D1A24] text-white font-bold">
                    <td className="px-3.5 py-2.5">Total</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">100</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">100</td>
                    <td className="px-3.5 py-2.5">100 minutes</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-2 text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
            <p>{ENTRY_TEST_PATTERN_DATA.modeNote}</p>
            <p>{ENTRY_TEST_PATTERN_DATA.exemptionNote}</p>
          </div>
        </div>
      );
    }

    if (sectionId === 'merit') {
      return <MeritFormulaExplanationPanel />;
    }

    if (sectionId === 'regular-fee') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">{REGULAR_FEE_TABLE_I.title}</p>
                <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">{REGULAR_FEE_TABLE_I.policyRef}</p>
              </div>
              <VerificationLabel status="verified" />
            </div>
            <p className="px-4 py-2.5 text-xs text-[#252525]/80 dark:text-[#D9D3C7] border-b border-[#EAE2D3] dark:border-[#2E3036]">
              {REGULAR_FEE_TABLE_I.scope}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#176044] text-white">
                    <th className="px-3 py-2.5 text-left sticky left-0 z-10 bg-[#176044] border-r border-white/15">Fee Head (PKR)</th>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                      <th key={s} className="px-2.5 py-2.5 text-right font-mono whitespace-nowrap">Sem {s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                  {REGULAR_FEE_TABLE_I.rows.map((row) => (
                    <tr key={row.head} className="group bg-white dark:bg-[#18191E] hover:bg-[#FFF9F5] dark:hover:bg-[#202228]">
                      <td className="px-3 py-2 font-medium whitespace-nowrap sticky left-0 z-10 bg-white dark:bg-[#18191E] group-hover:bg-[#FFF9F5] dark:group-hover:bg-[#202228] border-r border-[#EAE2D3] dark:border-[#2E3036]">
                        {row.head}
                      </td>
                      {row.semesters.map((v, idx) => (
                        <td key={idx} className="px-2.5 py-2 text-right font-mono tabular-nums">{formatPkr(v)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-[#6D1A24] text-white font-bold">
                    <td className="px-3 py-2.5 whitespace-nowrap sticky left-0 z-10 bg-[#6D1A24] border-r border-white/20">Total (PKR)</td>
                    {REGULAR_FEE_TABLE_I.semesterTotals.map((t, idx) => (
                      <td key={idx} className="px-2.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        Rs. {formatPkr(t)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Separate Fee Heads (Table-I Semester Totals se Alag)
            </h3>
            <ul className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] space-y-1.5 list-disc pl-5">
              {REGULAR_FEE_TABLE_I.additionalCharges.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
              <p className="text-xs font-bold text-[#176044] dark:text-[#6EE7B7]">
                {HOSTEL_FEE_TABLE_IV.title} · {HOSTEL_FEE_TABLE_IV.policyRef}
              </p>
              <VerificationLabel status="verified" />
            </div>
            <table className="w-full text-xs sm:text-sm border-collapse">
              <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                {HOSTEL_FEE_TABLE_IV.rows.map((r) => (
                  <tr key={r.sr}>
                    <td className="px-3.5 py-2">{r.name}</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{r.amount}</td>
                  </tr>
                ))}
                <tr className="bg-[#F4EFE6] dark:bg-[#23252C] font-bold">
                  <td className="px-3.5 py-2.5">Total Annual Hostel Charges</td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{HOSTEL_FEE_TABLE_IV.total}</td>
                </tr>
              </tbody>
            </table>
            <p className="px-3.5 py-2.5 text-xs text-[#252525]/80 dark:text-[#B8B2A6]">{HOSTEL_FEE_TABLE_IV.note}</p>
          </div>
        </div>
      );
    }

    if (sectionId === 'self-finance-fee') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">{SELF_FINANCE_FEE_TABLE_II.title}</p>
                <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">{SELF_FINANCE_FEE_TABLE_II.policyRef}</p>
              </div>
              <VerificationLabel status="verified" />
            </div>
            <p className="px-4 py-2.5 text-xs text-[#252525]/80 dark:text-[#D9D3C7] border-b border-[#EAE2D3] dark:border-[#2E3036]">
              {SELF_FINANCE_FEE_TABLE_II.scope}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#176044] text-white">
                    <th className="px-3 py-2.5 text-left sticky left-0 z-10 bg-[#176044] border-r border-white/15">Fee Head (PKR)</th>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                      <th key={s} className="px-2.5 py-2.5 text-right font-mono whitespace-nowrap">Sem {s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                  {SELF_FINANCE_FEE_TABLE_II.rows.map((row) => (
                    <tr key={row.head} className="group bg-white dark:bg-[#18191E] hover:bg-[#FFF9F5] dark:hover:bg-[#202228]">
                      <td className="px-3 py-2 font-medium whitespace-nowrap sticky left-0 z-10 bg-white dark:bg-[#18191E] group-hover:bg-[#FFF9F5] dark:group-hover:bg-[#202228] border-r border-[#EAE2D3] dark:border-[#2E3036]">
                        {row.head}
                      </td>
                      {row.semesters.map((v, idx) => (
                        <td key={idx} className="px-2.5 py-2 text-right font-mono tabular-nums">{formatPkr(v)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-[#6D1A24] text-white font-bold">
                    <td className="px-3 py-2.5 whitespace-nowrap sticky left-0 z-10 bg-[#6D1A24] border-r border-white/20">Total (PKR)</td>
                    {SELF_FINANCE_FEE_TABLE_II.semesterTotals.map((t, idx) => (
                      <td key={idx} className="px-2.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        Rs. {formatPkr(t)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
            <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#6D1A24] dark:text-[#F2C14E]">{SELF_FINANCE_SEAT_TABLE_III.title}</p>
                <p className="text-[11px] text-[#252525]/70 dark:text-[#B8B2A6]">{SELF_FINANCE_SEAT_TABLE_III.policyRef}</p>
              </div>
              <VerificationLabel status="verified" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#176044] text-white">
                    <th className="px-3 py-2.5 text-left">S#</th>
                    <th className="px-3 py-2.5 text-left">Program(s)</th>
                    <th className="px-3 py-2.5 text-left">Sindh Lump Sum</th>
                    <th className="px-3 py-2.5 text-left">Sindh Installments</th>
                    <th className="px-3 py-2.5 text-left">Other Provinces Lump Sum</th>
                    <th className="px-3 py-2.5 text-left">Other Provinces Installments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
                  {SELF_FINANCE_SEAT_TABLE_III.rows.map((r) => (
                    <tr key={r.sr} className="align-top">
                      <td className="px-3 py-2.5 font-mono">{r.sr}</td>
                      <td className="px-3 py-2.5 font-semibold min-w-[180px]">{r.programs}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">{r.sindhLumpSum}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums min-w-[170px]">{r.sindhInstallments}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums min-w-[170px]">{r.otherProvinceLumpSum}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums min-w-[170px]">{r.otherProvinceInstallments}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-[#F2C14E]/60 bg-[#FFF9F5] dark:bg-[#1E2026] p-4 space-y-2 text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7]">
            <p className="font-bold text-[#6D1A24] dark:text-[#F2C14E]">{SELF_FINANCE_SEAT_TABLE_III.developmentProgram}</p>
            <p>
              <strong>Tax Rule:</strong> {SELF_FINANCE_SEAT_TABLE_III.taxRule}
            </p>
            <p>{SELF_FINANCE_SEAT_TABLE_III.installmentNote}</p>
            <p>{SELF_FINANCE_SEAT_TABLE_III.otherProvinceNote}</p>
          </div>
        </div>
      );
    }

    if (sectionId === 'seats') {
      return <SeatDistributionPanel />;
    }

    if (sectionId === 'categories') {
      return (
        <div className="space-y-3">
          {ADMISSION_CATEGORIES_DATA.map((cat) => (
            <div
              key={cat.name}
              className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">{cat.name}</h3>
                <span className="font-mono text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">{cat.policyRef}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">{cat.summary}</p>
            </div>
          ))}
        </div>
      );
    }

    if (sectionId === 'rural-urban') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FFF9F5] dark:bg-[#1E2026] p-4 sm:p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                {RURAL_URBAN_POLICY_DATA.heading}
              </h3>
              <VerificationLabel status="verified" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#176044] dark:text-[#6EE7B7]">
              {RURAL_URBAN_POLICY_DATA.clarification}
            </p>
            <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">
              {RURAL_URBAN_POLICY_DATA.clauseIII3}
            </p>
          </div>

          <div className="space-y-3">
            {RURAL_URBAN_POLICY_DATA.stages.map((st) => (
              <div
                key={st.stage}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm sm:text-base font-bold text-[#252525] dark:text-[#F4EFE6]">{st.stage}</h4>
                  <span className="font-mono text-[11px] text-[#6D1A24] dark:text-[#F2C14E]">{st.clause}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#D9D3C7] leading-relaxed">{st.detail}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (sectionId === 'documents') {
      return (
        <div className="space-y-4">
          <DocumentsChecklistPanel />

          <div className="space-y-2.5">
            <h3 className="text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Online Application Uploads &amp; Registration Requirements
            </h3>
            {REQUIRED_DOCUMENTS_DATA.onlineRequirements.map((docItem) => (
              <div
                key={docItem.title}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-[#176044] dark:text-[#6EE7B7] shrink-0" />
                    <span>{docItem.title}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#6D1A24] dark:text-[#F2C14E]">{docItem.clause}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#D9D3C7]">{docItem.detail}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-base font-bold text-[#176044] dark:text-[#6EE7B7]">
              Entry Test Day &amp; Interview Original Verification
            </h3>
            {REQUIRED_DOCUMENTS_DATA.interviewAndTestRequirements.map((docItem) => (
              <div
                key={docItem.title}
                className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#252525] dark:text-[#F4EFE6]">{docItem.title}</span>
                  <span className="font-mono text-[11px] text-[#6D1A24] dark:text-[#F2C14E]">{docItem.clause}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#D9D3C7]">{docItem.detail}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#F2C14E]/60 bg-[#FFF9F5] dark:bg-[#1E2026] p-3.5 text-xs text-[#252525]/85 dark:text-[#E7E1D7]">
            {REQUIRED_DOCUMENTS_DATA.portalNote}
          </div>
        </div>
      );
    }

    if (sectionId === 'rules') {
      return (
        <div className="space-y-3">
          {IMPORTANT_ADMISSION_RULES.map((rule) => (
            <div
              key={rule.clauseRef}
              className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
                  {rule.clauseRef} — {rule.title}
                </h3>
                <span className="font-mono text-[11px] text-[#252525]/65 dark:text-[#B8B2A6]">{rule.pageRef}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7] leading-relaxed">{rule.detail}</p>
            </div>
          ))}
        </div>
      );
    }

    // Step 14: Official Sources & Final Preparation
    const links = [
      { label: 'SAU Undergraduate Admission Policy 2027 (Official PDF)', url: OFFICIAL_POLICY_2027_URL },
      { label: 'Official SAU Admission Portal', url: OFFICIAL_PORTAL_URL },
      { label: 'Admissions Schedule & How to Apply', url: OFFICIAL_ADMISSIONS_PAGE_URL },
      { label: 'Entry Test Admit Slip Download', url: OFFICIAL_ADMIT_SLIP_URL },
      { label: 'Entry Test Results & Merit Lists', url: OFFICIAL_RESULTS_URL },
      { label: 'Live Seat Status (Program by Program)', url: OFFICIAL_LIVE_SEATS_URL },
      { label: 'Official SAU Website', url: OFFICIAL_SAU_WEBSITE_URL },
      { label: 'Official SAU Admissions Information Page', url: OFFICIAL_SAU_ADMISSIONS_INFO_URL },
    ];

    return (
      <div className="space-y-5">
        <DownloadGuidePanel />

        <div className="space-y-2.5">
          <h3 className="text-base font-bold text-[#6D1A24] dark:text-[#F2C14E]">
            Official SAU Portals &amp; Controlling Documents
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {links.map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] px-4 py-3 text-xs sm:text-sm font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:border-[#6D1A24] dark:hover:border-[#F2C14E] transition-colors min-h-[46px]"
              >
                <span className="truncate">{item.label}</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            ))}
          </div>
        </div>

        <OfficialUpdatesPanel />

        <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] overflow-hidden bg-white dark:bg-[#18191E]">
          <div className="px-4 py-3 bg-[#FFF9F5] dark:bg-[#1E2026] border-b border-[#EAE2D3] dark:border-[#2E3036] flex flex-wrap justify-between gap-2">
            <h3 className="text-sm font-bold text-[#6D1A24] dark:text-[#F2C14E]">
              Verification Status Matrix (Last Checked: {ADMISSION_VERIFICATION_DATE})
            </h3>
          </div>
          <div className="divide-y divide-[#EAE2D3] dark:divide-[#2E3036]">
            {VERIFICATION_MATRIX.map((row) => (
              <div key={row.topic} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-xs sm:text-sm text-[#252525] dark:text-[#F4EFE6]">{row.topic}</p>
                  <VerificationLabel status={row.classification} />
                </div>
                <p className="text-xs text-[#252525]/85 dark:text-[#D9D3C7]">{row.details}</p>
                <p className="text-[11px] font-mono text-[#252525]/60 dark:text-[#9CA3AF]">Ref: {row.sourceRef}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#9F1239]/30 bg-[#FFF9F5] dark:bg-[#26181B] p-3.5 text-xs text-[#252525]/85 dark:text-[#E7E1D7] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#9F1239] dark:text-[#FDA4AF] shrink-0 mt-0.5" />
          <span>
            Jo maloomat <strong>Awaiting Confirmation</strong> mark ki gayi hain (jaise Umerkot Campus ke alag Entry Test ki tareekh aur venue), unhein kisi bhi qadam se pehle barah-e-rast{' '}
            <a href={OFFICIAL_PORTAL_URL} target="_blank" rel="noopener noreferrer" className="underline font-semibold">
              admission.sau.edu.pk
            </a>{' '}
            par check karna zaroori hai.
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {renderSectionBody()}

      <SectionWarningsPanel sectionId={sectionId} />

      <SectionContextLearningResources
        sectionId={sectionId}
        showAllExplorer={sectionId === 'sources'}
      />

      <SauMentorAdviceCard sectionId={sectionId} />

      <WhatShouldIDoNextCard
        sectionId={sectionId}
        onSelectSection={onSelectSection}
        onBackToOverview={onBackToOverview}
        homeTarget={homeTarget}
      />
    </div>
  );
}
