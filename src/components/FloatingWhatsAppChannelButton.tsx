import { memo } from 'react';
import {
  getWhatsAppChannelUrl,
  WHATSAPP_CHANNEL_TOOLTIP,
} from '../shared/whatsappLinks';
import { WhatsAppIcon } from './WhatsAppIcon';

interface FloatingWhatsAppChannelButtonProps {
  showLabel?: boolean;
}

export const FloatingWhatsAppChannelButton = memo(function FloatingWhatsAppChannelButton({
  showLabel = true,
}: FloatingWhatsAppChannelButtonProps) {
  const channelUrl = getWhatsAppChannelUrl();

  return (
    <div className="pointer-events-none flex flex-col items-end gap-1.5">
      {/* Borderless temporary greeting label ABOVE the WhatsApp hologram (fades smoothly after 5s) */}
      <span
        data-floating-greeting="whatsapp"
        aria-hidden={!showLabel}
        className={`text-[#127446] dark:text-[#6EE7B7] text-[10.5px] sm:text-xs font-extrabold tracking-tight leading-tight text-right max-w-[165px] sm:max-w-none sm:whitespace-nowrap [paint-order:stroke_fill] [-webkit-text-stroke:2.5px_rgba(255,250,242,0.95)] dark:[-webkit-text-stroke:2.5px_rgba(17,18,20,0.92)] transition-opacity duration-500 ease-out select-none ${
          showLabel ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {WHATSAPP_CHANNEL_TOOLTIP}
      </span>

      {/* Stationary clickable hitbox wrapping the floating circular holographic WhatsApp button */}
      <a
        href={channelUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={WHATSAPP_CHANNEL_TOOLTIP}
        title={WHATSAPP_CHANNEL_TOOLTIP}
        className="pointer-events-auto group relative inline-flex items-center justify-center w-11 h-11 sm:w-13 sm:h-13 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F5E3B] dark:focus-visible:outline-[#4ADE80]"
      >
        <span className="sau-wa-float relative inline-flex items-center justify-center w-full h-full rounded-full">
          {/* Lightweight outer holographic ring */}
          <span
            aria-hidden="true"
            className="sau-wa-ring pointer-events-none absolute -inset-1 rounded-full border border-[#25D366]/55 dark:border-[#4ADE80]/60"
          />

          {/* Soft ambient glow */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-[#25D366]/35 blur-md opacity-70 group-hover:opacity-95 transition-opacity duration-200"
          />

          {/* Glassmorphism emerald/green core */}
          <span className="relative inline-flex items-center justify-center w-full h-full rounded-full bg-gradient-to-br from-[#25D366] via-[#128C7E] to-[#1F5E3B] text-white border border-white/55 dark:border-white/35 shadow-[0_8px_24px_rgba(18,140,126,0.38)] backdrop-blur-md group-hover:scale-105 group-active:scale-95 transition-transform duration-200">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[2px] rounded-full bg-gradient-to-b from-white/30 via-transparent to-transparent"
            />
            <WhatsAppIcon className="relative w-5.5 h-5.5 sm:w-6.5 sm:h-6.5 drop-shadow-xs" />
          </span>
        </span>
      </a>
    </div>
  );
});
