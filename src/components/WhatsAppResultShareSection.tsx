import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import type { TestAttempt } from '../shared/types';
import {
  buildAttemptSharePayload,
  copyTextWithFallback,
  formatScoreValue,
  INVITE_FRIENDS_CTA_LABEL,
  SHARE_RESULT_CTA_LABEL,
} from '../shared/whatsappResultShare';
import { WhatsAppIcon } from './WhatsAppIcon';

type ShareMode = 'challenge' | 'invite';

interface WhatsAppResultShareSectionProps {
  attempt: Pick<
    TestAttempt,
    'testId' | 'testKind' | 'testTitle' | 'obtainedMarks' | 'totalQuestions'
  >;
}

export function WhatsAppResultShareSection({ attempt }: WhatsAppResultShareSectionProps) {
  const [copiedMode, setCopiedMode] = useState<ShareMode | null>(null);
  const [fallbackMode, setFallbackMode] = useState<ShareMode>('challenge');
  const [showFallbackBox, setShowFallbackBox] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const payload = useMemo(
    () =>
      buildAttemptSharePayload({
        testId: attempt.testId,
        testKind: attempt.testKind,
        testTitle: attempt.testTitle,
        obtainedMarks: attempt.obtainedMarks,
        totalQuestions: attempt.totalQuestions,
      }),
    [
      attempt.testId,
      attempt.testKind,
      attempt.testTitle,
      attempt.obtainedMarks,
      attempt.totalQuestions,
    ],
  );

  const scoreLabel = `${formatScoreValue(attempt.obtainedMarks)}/${formatScoreValue(
    attempt.totalQuestions,
  )}`;

  const activeFallbackText =
    fallbackMode === 'challenge' ? payload.challengeMessage : payload.inviteMessage;

  const handleCopy = async (mode: ShareMode) => {
    const text = mode === 'challenge' ? payload.challengeMessage : payload.inviteMessage;
    setFallbackMode(mode);
    const copied = await copyTextWithFallback(text);
    if (copied) {
      setCopyFailed(false);
      setCopiedMode(mode);
      window.setTimeout(() => {
        setCopiedMode((current) => (current === mode ? null : current));
      }, 2800);
    } else {
      setCopiedMode(null);
      setCopyFailed(true);
      setShowFallbackBox(true);
    }
  };

  return (
    <section
      aria-labelledby="whatsapp-result-share-heading"
      data-testid="whatsapp-result-share-section"
      className="rounded-3xl overflow-hidden border border-[#E5DAC8] dark:border-[#2E3036] bg-gradient-to-br from-[#FFFFFF] via-[#FFFDF9] to-[#F7F1E7] dark:from-[#18191E] dark:via-[#1D1B1D] dark:to-[#17211C] shadow-xs transition-colors"
    >
      <div className="h-1 bg-gradient-to-r from-[#702B32] via-[#C9A45C] to-[#1F5E3B]" />

      <div className="p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 text-center sm:text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#E7F4EC] dark:bg-[#1F5E3B]/25 border border-[#1F5E3B]/20 dark:border-[#25D366]/30 text-[#1F5E3B] dark:text-[#4ADE80] flex items-center justify-center shrink-0 mx-auto sm:mx-0">
            <WhatsAppIcon className="w-5.5 h-5.5" />
          </div>

          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#702B32] dark:text-[#C9A45C]">
              WhatsApp Result Sharing
            </p>
            <h2
              id="whatsapp-result-share-heading"
              className="font-display text-lg sm:text-xl font-bold text-[#252525] dark:text-[#F4EFE6]"
            >
              Challenge Friends or Invite Classmates
            </h2>
            <p className="text-xs sm:text-sm text-[#252525]/75 dark:text-[#B8B2A6]">
              Send your score ({scoreLabel}) as a friendly challenge, or share the exact test link without showing your score.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={payload.challengeShareHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="whatsapp-share-result-btn"
            className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 sm:px-5 py-3 rounded-xl bg-gradient-to-r from-[#1F5E3B] via-[#178259] to-[#1FA855] hover:from-[#194E31] hover:via-[#126B48] hover:to-[#18944A] dark:from-[#1F5E3B] dark:via-[#198754] dark:to-[#22A858] dark:hover:from-[#246D45] dark:hover:to-[#28B862] text-white text-sm font-bold shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5E3B] dark:focus-visible:outline-[#4ADE80] text-center"
          >
            <WhatsAppIcon className="w-[18px] h-[18px] shrink-0" />
            <span>{SHARE_RESULT_CTA_LABEL}</span>
          </a>

          <a
            href={payload.inviteShareHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="whatsapp-invite-friends-btn"
            className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 sm:px-5 py-3 rounded-xl border border-[#1F5E3B]/35 dark:border-[#4ADE80]/35 bg-[#E7F4EC]/75 hover:bg-[#D8EFE0] dark:bg-[#1F5E3B]/20 dark:hover:bg-[#1F5E3B]/35 text-[#14472B] dark:text-[#7CE4B0] text-sm font-bold shadow-xs hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5E3B] dark:focus-visible:outline-[#4ADE80] text-center"
          >
            <WhatsAppIcon className="w-[18px] h-[18px] shrink-0" />
            <span>{INVITE_FRIENDS_CTA_LABEL}</span>
          </a>
        </div>

        <div className="pt-3 border-t border-[#EAE2D3] dark:border-[#2E3036] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <span className="text-[#252525]/70 dark:text-[#B8B2A6]">
              WhatsApp not opening on your device? Copy the ready message:
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy('challenge')}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#202228] text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#272A32] transition-colors cursor-pointer"
              >
                {copiedMode === 'challenge' ? (
                  <Check className="w-3.5 h-3.5 text-[#1F5E3B] dark:text-[#5FD09A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#702B32] dark:text-[#C9A45C]" />
                )}
                <span>
                  {copiedMode === 'challenge' ? 'Result Message Copied' : 'Copy Result Message'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopy('invite')}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#202228] text-xs font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#272A32] transition-colors cursor-pointer"
              >
                {copiedMode === 'invite' ? (
                  <Check className="w-3.5 h-3.5 text-[#1F5E3B] dark:text-[#5FD09A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#702B32] dark:text-[#C9A45C]" />
                )}
                <span>
                  {copiedMode === 'invite' ? 'Invite Message Copied' : 'Copy Invite Message'}
                </span>
              </button>

              <button
                type="button"
                aria-expanded={showFallbackBox}
                onClick={() => setShowFallbackBox((open) => !open)}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#702B32] dark:text-[#C9A45C] hover:bg-[#FAF6EE] dark:hover:bg-[#202228] transition-colors cursor-pointer"
              >
                <span>{showFallbackBox ? 'Hide Preview' : 'Preview Message'}</span>
                {showFallbackBox ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <p aria-live="polite" className="text-xs font-medium text-[#1F5E3B] dark:text-[#5FD09A] min-h-4">
            {copiedMode === 'challenge'
              ? 'Challenge message copied — paste it into WhatsApp or any chat app.'
              : copiedMode === 'invite'
                ? 'Score-free friend invitation copied — paste it into WhatsApp or any chat app.'
                : copyFailed
                  ? 'Automatic clipboard copy was blocked by this browser. Select and copy the text below manually.'
                  : ''}
          </p>

          {showFallbackBox && (
            <div className="rounded-2xl border border-[#EAE2D3] dark:border-[#2E3036] bg-[#FAF6EE] dark:bg-[#202228] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFallbackMode('challenge')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      fallbackMode === 'challenge'
                        ? 'bg-[#702B32] text-white'
                        : 'bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] border border-[#EAE2D3] dark:border-[#2E3036]'
                    }`}
                  >
                    With Score (Challenge)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFallbackMode('invite')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      fallbackMode === 'invite'
                        ? 'bg-[#702B32] text-white'
                        : 'bg-white dark:bg-[#18191E] text-[#252525] dark:text-[#E7E1D7] border border-[#EAE2D3] dark:border-[#2E3036]'
                    }`}
                  >
                    Without Score (Invite)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(fallbackMode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1F5E3B] text-white text-xs font-semibold hover:bg-[#194E31] transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Shown Text</span>
                </button>
              </div>

              <textarea
                readOnly
                aria-label="WhatsApp message fallback text"
                value={activeFallbackText}
                rows={8}
                onFocus={(event) => event.currentTarget.select()}
                className="w-full rounded-xl border border-[#EAE2D3] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-3 text-xs leading-relaxed text-[#252525] dark:text-[#F4EFE6] font-sans focus:outline-none focus:ring-2 focus:ring-[#1F5E3B]/40"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
