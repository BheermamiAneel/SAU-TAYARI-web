import {
  buildWhatsAppInviteShareUrl,
  WHATSAPP_INVITE_CTA_LABEL,
  WHATSAPP_INVITE_DESCRIPTION,
  WHATSAPP_INVITE_HEADING,
} from '../shared/whatsappLinks';
import { WhatsAppIcon } from './WhatsAppIcon';

export function WhatsAppInviteCard() {
  const shareUrl = buildWhatsAppInviteShareUrl();

  return (
    <section
      aria-labelledby="whatsapp-invite-heading"
      className="rounded-2xl overflow-hidden border border-[#E5DAC8] dark:border-[#3D3133] bg-gradient-to-br from-[#FFFFFF] via-[#FFFDF9] to-[#F7F1E7] dark:from-[#1B1718] dark:via-[#221B1D] dark:to-[#18221D] shadow-xs dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-colors"
    >
      {/* Subtle SAU Tayari Maroon, Gold & Forest Green top accent hairline */}
      <div className="h-1 bg-gradient-to-r from-[#702B32] via-[#C9A45C] to-[#1F5E3B]" />

      <div className="px-4 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
        <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#E7F4EC] dark:bg-[#1F5E3B]/25 border border-[#1F5E3B]/20 dark:border-[#25D366]/30 text-[#1F5E3B] dark:text-[#4ADE80] flex items-center justify-center shrink-0 shadow-xs">
            <WhatsAppIcon className="w-5.5 h-5.5 sm:w-6 sm:h-6" />
          </div>

          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A2127] dark:text-[#C9A45C]">
              SAU Tayari Peer Sharing
            </p>
            <h2
              id="whatsapp-invite-heading"
              className="font-display text-base sm:text-xl font-bold text-[#702B32] dark:text-[#F7F1E7] leading-snug"
            >
              {WHATSAPP_INVITE_HEADING}
            </h2>
            <p className="text-xs sm:text-sm text-[#252525]/80 dark:text-[#E7DDD0]/85 leading-relaxed max-w-2xl">
              {WHATSAPP_INVITE_DESCRIPTION}
            </p>
          </div>
        </div>

        <div className="shrink-0 w-full sm:w-auto">
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[46px] px-5 sm:px-6 py-3 rounded-xl bg-gradient-to-r from-[#1F5E3B] via-[#178259] to-[#1FA855] hover:from-[#194E31] hover:via-[#126B48] hover:to-[#18944A] dark:from-[#1F5E3B] dark:via-[#198754] dark:to-[#22A858] dark:hover:from-[#246D45] dark:hover:to-[#28B862] text-white text-[13px] sm:text-sm font-bold tracking-wide shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5E3B] dark:focus-visible:outline-[#4ADE80] whitespace-nowrap"
          >
            <WhatsAppIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
            <span>{WHATSAPP_INVITE_CTA_LABEL}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
