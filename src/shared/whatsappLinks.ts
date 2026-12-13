export const WHATSAPP_INVITE_DASHBOARD_URL = 'https://sau-tayari.ai.studio/dashboard';

export const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbEd4uVChq6EcSloKA1U';

export const WHATSAPP_INVITE_HEADING = '🚀 Invite Your Friends & Share Free Learning!';

export const WHATSAPP_INVITE_DESCRIPTION =
  'Your friends can also prepare for the SAU Entry Test with free mock tests, study notes and past papers. Invite them to SAU Tayari!';

export const WHATSAPP_INVITE_CTA_LABEL = 'INVITE FRIENDS ON WHATSAPP';

export const WHATSAPP_CHANNEL_TOOLTIP = 'Join SAU Tayari WhatsApp Channel';

export const WHATSAPP_INVITE_MESSAGE = `🚀 Hey! I found a FREE platform for SAU Entry Test preparation!

🎓 SAU TAYARI — Prepare Smart. Achieve More.

✅ Free Mock Tests & Practice MCQs
📚 Study Notes & Learning Resources
📂 Past Papers
📊 Detailed Results & Performance Analysis

💚 Everything FREE for students!

Start your preparation here:
https://sau-tayari.ai.studio/dashboard

Invite your friends and prepare together!`;

export function buildWhatsAppInviteShareUrl(message: string = WHATSAPP_INVITE_MESSAGE): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function getWhatsAppChannelUrl(): string {
  return WHATSAPP_CHANNEL_URL;
}
