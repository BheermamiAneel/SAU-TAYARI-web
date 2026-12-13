import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MeritCalculatorPanel } from '../components/MeritCalculatorPanel';
import { PublicLayout } from '../components/PublicLayout';

export function AggregateCalculatorPage() {
  const { user } = useApp();
  const homeTarget = user ? '/dashboard' : '/';

  return (
    <PublicLayout showFooter={false}>
      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 pb-24 sm:pb-12 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={homeTarget}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#EAE2D3] dark:border-[#2E3036] text-xs sm:text-sm font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:bg-[#FFF9F5] dark:hover:bg-[#22242B] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Homepage</span>
          </Link>
        </div>

        <MeritCalculatorPanel showPolicyCard={false} />
      </div>
    </PublicLayout>
  );
}
