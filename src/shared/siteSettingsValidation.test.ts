import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_SITE_IMAGE_FIELD_LENGTH, validateSiteImageUrl } from './siteSettingsValidation';

test('validateSiteImageUrl accepts valid static paths and https/http URLs up to 500 chars', () => {
  assert.equal(validateSiteImageUrl(''), '');
  assert.equal(validateSiteImageUrl('  /images/sau-campus.png  '), '/images/sau-campus.png');
  assert.equal(
    validateSiteImageUrl('https://example.com/assets/campus-hero.webp'),
    'https://example.com/assets/campus-hero.webp',
  );

  assert.throws(
    () => validateSiteImageUrl('javascript:alert(1)'),
    /must start with \/ or https:\/\//i,
  );
  assert.throws(
    () => validateSiteImageUrl(`https://example.com/${'a'.repeat(MAX_SITE_IMAGE_FIELD_LENGTH)}`),
    /500 characters or fewer/i,
  );
});

test('validateSiteImageUrl preserves unchanged legacy data:image/* values <= 500 chars and rejects new/modified data URLs', () => {
  const shortLegacyData =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const otherLegacyData =
    'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';

  assert.equal(validateSiteImageUrl(shortLegacyData, shortLegacyData), shortLegacyData);

  assert.throws(
    () => validateSiteImageUrl(shortLegacyData, ''),
    /Base64 data URLs are not supported/i,
  );
  assert.throws(
    () => validateSiteImageUrl(otherLegacyData, shortLegacyData),
    /Base64 data URLs are not supported/i,
  );

  const oversizedLegacyData = `data:image/png;base64,${'A'.repeat(MAX_SITE_IMAGE_FIELD_LENGTH)}`;
  assert.throws(
    () => validateSiteImageUrl(oversizedLegacyData, oversizedLegacyData),
    /500-character limit/i,
  );
});
