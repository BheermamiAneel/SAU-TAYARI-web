import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Save } from 'lucide-react';
import { DEFAULT_SITE_SETTINGS } from '../../lib/defaultSeedData';
import { saveAdminSiteSettings } from '../../lib/firestoreService';
import { useApp } from '../../context/AppContext';
import type { SiteSettings } from '../../shared/types';

export function AdminSiteSettingsManager({ mode }: { mode: 'homepage' | 'settings' }) {
  const { siteSettings, refreshSiteData } = useApp();
  const [form, setForm] = useState<SiteSettings>(siteSettings);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setForm(siteSettings);
  }, [siteSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const isUnchanged =
      form.siteName.trim() === siteSettings.siteName.trim() &&
      form.tagline.trim() === siteSettings.tagline.trim() &&
      form.slogan.trim() === siteSettings.slogan.trim() &&
      form.heroHeading.trim() === siteSettings.heroHeading.trim() &&
      form.heroDescription.trim() === siteSettings.heroDescription.trim() &&
      form.campusImageUrl.trim() === siteSettings.campusImageUrl.trim() &&
      form.logoUrl.trim() === siteSettings.logoUrl.trim() &&
      form.footerDescription.trim() === siteSettings.footerDescription.trim() &&
      form.footerDisclaimer.trim() === siteSettings.footerDisclaimer.trim() &&
      form.officialLinks.websiteUrl.trim() === siteSettings.officialLinks.websiteUrl.trim() &&
      form.officialLinks.admissionsInfoUrl.trim() ===
        siteSettings.officialLinks.admissionsInfoUrl.trim() &&
      form.officialLinks.admissionPortalUrl.trim() ===
        siteSettings.officialLinks.admissionPortalUrl.trim() &&
      form.officialLinks.cmsPortalUrl.trim() === siteSettings.officialLinks.cmsPortalUrl.trim();
    if (isUnchanged) {
      setErrorMsg('');
      setStatusMsg('No changes to save — settings are already up to date.');
      return;
    }

    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await saveAdminSiteSettings(form);
      await refreshSiteData();
      setStatusMsg('Settings saved to Firestore and applied across the website.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 sm:p-6 space-y-6"
    >
      <div>
        <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
          {mode === 'homepage'
            ? 'Homepage Banner & Campus Imagery'
            : 'Website Settings & Official SAU Links'}
        </h2>
        <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
          {mode === 'homepage'
            ? 'Update hero text and configure a static asset path or external HTTPS URL for the SAU campus photograph (no Firebase Storage required on Spark free plan).'
            : 'Configure brand logo URL, official Sindh Agriculture University URLs, and footer text.'}
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="rounded-xl bg-emerald-50 dark:bg-[#087443]/25 border border-emerald-200 dark:border-[#5FD09A]/40 px-4 py-3 text-sm text-emerald-900 dark:text-[#A7F3D0]">
          {statusMsg}
        </div>
      )}

      {mode === 'homepage' ? (
        <div className="space-y-4">
          <div>
            <label htmlFor="hero-heading-input" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
              Homepage Hero Heading
            </label>
            <input
              id="hero-heading-input"
              type="text"
              value={form.heroHeading}
              onChange={(e) => setForm({ ...form, heroHeading: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
            />
          </div>
          <div>
            <label htmlFor="hero-desc-input" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
              Homepage Hero Description
            </label>
            <textarea
              id="hero-desc-input"
              rows={2}
              value={form.heroDescription}
              onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="campus-url-input" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                SAU Campus Photograph URL (Static path or HTTPS URL)
              </label>
              <input
                id="campus-url-input"
                type="text"
                value={form.campusImageUrl}
                onChange={(e) => setForm({ ...form, campusImageUrl: e.target.value })}
                placeholder="/images/sau-campus.png"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
              />
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, campusImageUrl: DEFAULT_SITE_SETTINGS.campusImageUrl })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#38633D]/30 dark:border-[#5FD09A]/35 bg-[#F7F1E7] dark:bg-[#202228] text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-[#EFE6D7] dark:hover:bg-[#282B33] cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Use Built-in SAU Campus Photo</span>
              </button>
            </div>
          </div>
          {/^data:/i.test(form.campusImageUrl.trim()) && (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {form.campusImageUrl.trim().length > 500
                ? 'Legacy Base64 campus photo exceeds Firestore’s 500-character limit. Click "Use Built-in SAU Campus Photo" or paste a static/HTTPS URL before saving.'
                : 'Existing legacy inline campus photo will be preserved if left unchanged. New Base64 uploads are disabled.'}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="site-name-input" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Website Name
              </label>
              <input
                id="site-name-input"
                type="text"
                value={form.siteName}
                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              />
            </div>
            <div>
              <label htmlFor="site-slogan-input" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Slogan
              </label>
              <input
                id="site-slogan-input"
                type="text"
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="logo-url-input" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Website Logo URL (Static path or HTTPS URL)
              </label>
              <input
                id="logo-url-input"
                type="text"
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              />
            </div>
            <div>
              <button
                type="button"
                onClick={() => setForm({ ...form, logoUrl: DEFAULT_SITE_SETTINGS.logoUrl })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#38633D]/30 dark:border-[#5FD09A]/35 bg-[#F7F1E7] dark:bg-[#202228] text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-[#EFE6D7] dark:hover:bg-[#282B33] cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Restore Original SAU Tayari Logo</span>
              </button>
            </div>
          </div>
          {/^data:/i.test(form.logoUrl.trim()) && (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {form.logoUrl.trim().length > 500
                ? 'Legacy Base64 logo exceeds Firestore’s 500-character limit. Click "Restore Original SAU Tayari Logo" or paste a static/HTTPS URL before saving.'
                : 'Existing legacy inline logo will be preserved if left unchanged. New Base64 uploads are disabled.'}
            </p>
          )}

          <div className="border-t border-[#E7E0D4] dark:border-[#2E3036] pt-4 space-y-3">
            <h3 className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]">
              Official SAU Links Configuration
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="link-web" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  Official University Website
                </label>
                <input
                  id="link-web"
                  type="url"
                  value={form.officialLinks.websiteUrl}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      officialLinks: { ...form.officialLinks, websiteUrl: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                />
              </div>
              <div>
                <label htmlFor="link-info" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  Official Admissions Information
                </label>
                <input
                  id="link-info"
                  type="url"
                  value={form.officialLinks.admissionsInfoUrl}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      officialLinks: { ...form.officialLinks, admissionsInfoUrl: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                />
              </div>
              <div>
                <label htmlFor="link-portal" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  Primary Official Admission Portal
                </label>
                <input
                  id="link-portal"
                  type="url"
                  value={form.officialLinks.admissionPortalUrl}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      officialLinks: { ...form.officialLinks, admissionPortalUrl: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                />
              </div>
              <div>
                <label htmlFor="link-cms" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  Secondary SAU Online CMS Portal
                </label>
                <input
                  id="link-cms"
                  type="url"
                  value={form.officialLinks.cmsPortalUrl}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      officialLinks: { ...form.officialLinks, cmsPortalUrl: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#E7E0D4] dark:border-[#2E3036] pt-4 space-y-3">
            <div>
              <label htmlFor="footer-desc" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Footer Platform Description
              </label>
              <textarea
                id="footer-desc"
                rows={2}
                value={form.footerDescription}
                onChange={(e) => setForm({ ...form, footerDescription: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              />
            </div>
            <div>
              <label htmlFor="footer-disclaimer" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                Footer Independent Disclaimer
              </label>
              <textarea
                id="footer-disclaimer"
                rows={2}
                value={form.footerDisclaimer}
                onChange={(e) => setForm({ ...form, footerDisclaimer: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>
    </form>
  );
}
