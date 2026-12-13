import {
  ArrowRight,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CampusImage } from './CampusImage';

export function OfficialSauSection({ compact = false }: { compact?: boolean }) {
  const { siteSettings } = useApp();
  const { officialLinks } = siteSettings;

  return (
    <section
      aria-labelledby="official-sau-heading"
      className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-sm overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#38633D] dark:text-emerald-400 mb-2">
              Verified Official University Resources
            </p>
            <h2
              id="official-sau-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#252525] dark:text-[#F4EFE6]"
            >
              Official SAU Links
            </h2>
            <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] mt-2 max-w-2xl leading-relaxed">
              Visit official Sindh Agriculture University websites for authentic admission policies,
              online application forms, fee challans, and admit slips.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={officialLinks.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#38633D] text-white hover:bg-[#294B2D] transition-colors min-h-[48px]"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <Globe className="w-4 h-4 shrink-0" />
                <span>Go to Official SAU Website</span>
              </span>
              <ExternalLink className="w-4 h-4 shrink-0 opacity-80" />
            </a>

            <a
              href={officialLinks.admissionsInfoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#38633D] text-white hover:bg-[#294B2D] transition-colors min-h-[48px]"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <FileText className="w-4 h-4 shrink-0" />
                <span>View Admission Information</span>
              </span>
              <ExternalLink className="w-4 h-4 shrink-0 opacity-80" />
            </a>

            <a
              href={officialLinks.admissionPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#702B32] text-white hover:bg-[#5A2127] transition-colors min-h-[48px]"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Apply Online</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>

            <a
              href={officialLinks.admissionPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-[#702B32]/30 dark:border-[#C9A45C]/40 bg-[#FAF9F6] dark:bg-[#202228] text-[#702B32] dark:text-[#F5C16C] hover:bg-[#F7F1E7] dark:hover:bg-[#282B33] transition-colors min-h-[48px]"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <ExternalLink className="w-4 h-4 shrink-0" />
                <span>Open Official Admission Portal</span>
              </span>
              <ExternalLink className="w-4 h-4 shrink-0 opacity-80" />
            </a>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E7E0D4] dark:border-[#2E3036]">
            <div className="flex items-start gap-2.5 text-xs text-[#252525]/80 dark:text-[#B8B2A6] leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-[#702B32] dark:text-[#F5C16C] shrink-0 mt-0.5" />
              <span>
                SAU Tayari is an independent preparation platform. Admission applications are
                submitted through the official Sindh Agriculture University portal.
              </span>
            </div>
            <a
              href={officialLinks.cmsPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-[#38633D] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
            >
              <span>Secondary SAU CMS Portal</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {!compact && (
          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#F7F1E7] dark:bg-[#202228]">
            <CampusImage className="w-full h-full object-cover lg:absolute lg:inset-0" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-6">
              <div className="text-white">
                <p className="text-xs uppercase tracking-wider text-[#C9A45C] font-semibold">
                  Sindh Agriculture University
                </p>
                <p className="font-display text-lg font-bold mt-0.5">
                  Main Campus, Tandojam
                </p>
                <p className="text-xs text-white/85 mt-1">{siteSettings.slogan}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
