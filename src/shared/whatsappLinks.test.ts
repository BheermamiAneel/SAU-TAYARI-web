import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWhatsAppInviteShareUrl,
  getWhatsAppChannelUrl,
  WHATSAPP_CHANNEL_URL,
  WHATSAPP_INVITE_CTA_LABEL,
  WHATSAPP_INVITE_DASHBOARD_URL,
  WHATSAPP_INVITE_DESCRIPTION,
  WHATSAPP_INVITE_HEADING,
  WHATSAPP_INVITE_MESSAGE,
} from './whatsappLinks';

test('buildWhatsAppInviteShareUrl encodes the exact required SAU Tayari invitation message', () => {
  const shareUrl = buildWhatsAppInviteShareUrl();
  assert.equal(shareUrl.startsWith('https://wa.me/?text='), true);

  const encodedPayload = shareUrl.slice('https://wa.me/?text='.length);
  const decoded = decodeURIComponent(encodedPayload);

  assert.equal(decoded, WHATSAPP_INVITE_MESSAGE);
  assert.equal(decoded.includes('SAU TAYARI — Prepare Smart. Achieve More.'), true);
  assert.equal(decoded.includes(WHATSAPP_INVITE_DASHBOARD_URL), true);
  assert.equal(decoded.includes('Invite your friends and prepare together!'), true);
});

test('WhatsApp invitation card copy uses emoji-free CTA label and expected description', () => {
  assert.equal(WHATSAPP_INVITE_HEADING, '🚀 Invite Your Friends & Share Free Learning!');
  assert.equal(
    WHATSAPP_INVITE_DESCRIPTION,
    'Your friends can also prepare for the SAU Entry Test with free mock tests, study notes and past papers. Invite them to SAU Tayari!',
  );
  assert.equal(WHATSAPP_INVITE_CTA_LABEL, 'INVITE FRIENDS ON WHATSAPP');
  assert.equal(WHATSAPP_INVITE_CTA_LABEL.includes('📲'), false);
});

test('getWhatsAppChannelUrl returns exact official SAU Tayari WhatsApp Channel URL', () => {
  assert.equal(
    getWhatsAppChannelUrl(),
    'https://whatsapp.com/channel/0029VbEd4uVChq6EcSloKA1U',
  );
  assert.equal(WHATSAPP_CHANNEL_URL, 'https://whatsapp.com/channel/0029VbEd4uVChq6EcSloKA1U');
});
