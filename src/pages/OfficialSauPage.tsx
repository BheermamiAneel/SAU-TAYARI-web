import { OfficialSauSection } from '../components/OfficialSauSection';
import { PublicLayout } from '../components/PublicLayout';

export function OfficialSauPage() {
  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#38633D] dark:text-[#5FD09A]">
            Sindh Agriculture University, Tandojam
          </p>
          <h1 className="font-display text-3xl font-bold text-[#252525] dark:text-[#F4EFE6] mt-1">
            Official SAU Websites & Admission Portals
          </h1>
          <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6] mt-2 max-w-2xl">
            Use these verified official Sindh Agriculture University links to submit admission
            applications, check fee challans, and download admit slips. SAU Tayari does not
            collect CNIC details, documents, or application fees.
          </p>
        </div>

        <OfficialSauSection />
      </div>
    </PublicLayout>
  );
}
