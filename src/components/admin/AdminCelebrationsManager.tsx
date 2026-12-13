import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarHeart,
  Loader2,
  PartyPopper,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  areCelebrationSettingsEqual,
  normalizeCelebrationSettings,
  validateCelebrationSettingsInput,
} from '../../shared/celebrations';
import type { CelebrationSettings } from '../../shared/types';

export function AdminCelebrationsManager() {
  const { siteSettings, refreshSiteSettings, saveCelebrationSettings } = useApp();
  const savedCelebrations = normalizeCelebrationSettings(siteSettings.celebrations);
  const [form, setForm] = useState<CelebrationSettings>(savedCelebrations);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [loadingRemote, setLoadingRemote] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadLiveSettings = useCallback(async () => {
    setLoadingRemote(true);
    setLoadError('');
    try {
      const latest = await refreshSiteSettings(true);
      setForm(normalizeCelebrationSettings(latest.celebrations));
      setHasUnsavedEdits(false);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load current celebration settings from Firestore.',
      );
    } finally {
      setLoadingRemote(false);
    }
  }, [refreshSiteSettings]);

  useEffect(() => {
    void loadLiveSettings();
  }, [loadLiveSettings]);

  useEffect(() => {
    if (!hasUnsavedEdits && !saving) {
      setForm(normalizeCelebrationSettings(siteSettings.celebrations));
    }
  }, [hasUnsavedEdits, saving, siteSettings.celebrations]);

  const hasChanges = !areCelebrationSettingsEqual(form, savedCelebrations);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loadingRemote || saving) return;

    setErrorMsg('');
    setStatusMsg('');

    const validation = validateCelebrationSettingsInput(form);
    if (!validation.ok) {
      setErrorMsg(validation.error);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveCelebrationSettings(validation.value);
      setForm(saved);
      setHasUnsavedEdits(false);
      setStatusMsg('Celebration settings saved to Firestore and verified.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save celebration settings.');
    } finally {
      setSaving(false);
    }
  };

  const prioritySummary =
    form.welcomeEnabled && form.newYearEnabled
      ? 'Both ON — New Year takes priority first; eligible students see Welcome on their next verified login when New Year is not active.'
      : form.newYearEnabled
        ? 'New Year Only ON — Welcome is paused; active campaign displays once per activation revision.'
        : form.welcomeEnabled
          ? 'New Student Welcome ON — Verified students see the welcome screen on each successful login.'
          : 'Both OFF — No celebrations will be displayed until re-enabled.';

  return (
    <form
      onSubmit={handleSave}
      className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E7E0D4] dark:border-[#2E3036] pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
            <PartyPopper className="w-5 h-5 text-[#702B32] dark:text-[#F5B51F]" />
            <span>Celebration Management</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
            Independently control the Student Welcome experience and New Year 2027 celebration without redeployment.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F1E7] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] text-xs font-semibold text-[#702B32] dark:text-[#F5C16C] shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Admin-Only Control</span>
        </div>
      </div>

      {loadingRemote && (
        <div
          role="status"
          className="rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] px-4 py-3 text-sm text-[#702B32] dark:text-[#F5C16C] flex items-center gap-2.5"
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Loading live celebration settings from Firestore...</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>Failed to load latest celebration settings: {loadError}</span>
          <button
            type="button"
            onClick={() => void loadLiveSettings()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 dark:bg-[#087443]/25 border border-emerald-200 dark:border-[#5FD09A]/40 px-4 py-3 text-sm text-emerald-900 dark:text-[#A7F3D0]"
        >
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Control A: New Student Welcome Celebration */}
        <section
          aria-labelledby="welcome-celebration-heading"
          className="rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#141519] p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#702B32]/10 dark:bg-[#702B32]/30 text-[#702B32] dark:text-[#F5C16C] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div>
                  <h3
                    id="welcome-celebration-heading"
                    className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]"
                  >
                    A. New Student Welcome Celebration
                  </h3>
                  <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                    Default: ON · Shown on each verified student login
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                disabled={loadingRemote || saving}
                aria-checked={form.welcomeEnabled}
                aria-label="Toggle New Student Welcome Celebration"
                onClick={() => {
                  setStatusMsg('');
                  setErrorMsg('');
                  setHasUnsavedEdits(true);
                  setForm((prev) => ({ ...prev, welcomeEnabled: !prev.welcomeEnabled }));
                }}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                  form.welcomeEnabled
                    ? 'bg-[#087443] border-[#087443]'
                    : 'bg-[#D8D0C2] dark:bg-[#343740] border-[#C9C0B0] dark:border-[#444854]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    form.welcomeEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold ${
                  form.welcomeEnabled
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-[#087443]/30 dark:text-[#7CE4B0]'
                    : 'bg-neutral-200 text-neutral-700 dark:bg-[#262830] dark:text-[#B8B2A6]'
                }`}
              >
                {form.welcomeEnabled ? 'Status: ON' : 'Status: OFF'}
              </span>
              <span className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                Email-verified active students
              </span>
            </div>

            <ul className="space-y-1.5 text-xs text-[#252525]/80 dark:text-[#B8B2A6] pt-1">
              <li>• Displays on every verified student login (first login, re-login, or another device) when enabled.</li>
              <li>• Personalized with the student’s profile name and closes cleanly on “Let’s Get Started”.</li>
              <li>• Never repeats during page refreshes, navigation, logout, or active mock tests.</li>
              <li>• Turning OFF stops future logins from showing it; re-enabling applies on the next login.</li>
            </ul>
          </div>
        </section>

        {/* Control B: New Year Celebration 2027 */}
        <section
          aria-labelledby="new-year-celebration-heading"
          className="rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#141519] p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#C9A45C]/20 dark:bg-[#F5B51F]/15 text-[#702B32] dark:text-[#F5B51F] flex items-center justify-center shrink-0">
                <CalendarHeart className="w-5 h-5" />
              </span>
              <div>
                <h3
                  id="new-year-celebration-heading"
                  className="font-display font-bold text-base text-[#252525] dark:text-[#F4EFE6]"
                >
                  B. New Year Celebration 2027
                </h3>
                <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
                  Default: OFF · Once per student/device per activation
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              disabled={loadingRemote || saving}
              aria-checked={form.newYearEnabled}
              aria-label="Toggle New Year Celebration 2027"
              onClick={() => {
                setStatusMsg('');
                setErrorMsg('');
                setHasUnsavedEdits(true);
                setForm((prev) => ({ ...prev, newYearEnabled: !prev.newYearEnabled }));
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                form.newYearEnabled
                  ? 'bg-[#702B32] border-[#702B32]'
                  : 'bg-[#D8D0C2] dark:bg-[#343740] border-[#C9C0B0] dark:border-[#444854]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  form.newYearEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold ${
                form.newYearEnabled
                  ? 'bg-[#702B32]/15 text-[#702B32] dark:bg-[#702B32]/40 dark:text-[#F5C16C]'
                  : 'bg-neutral-200 text-neutral-700 dark:bg-[#262830] dark:text-[#B8B2A6]'
              }`}
            >
              {form.newYearEnabled ? 'Status: ON' : 'Status: OFF'}
            </span>
            <span className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
              Auto-closes after 7 seconds
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="celebration-campaign-name"
                className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1"
              >
                Campaign Name
              </label>
              <input
                id="celebration-campaign-name"
                type="text"
                maxLength={100}
                disabled={loadingRemote || saving}
                value={form.newYearCampaignName}
                onChange={(e) => {
                  setStatusMsg('');
                  setErrorMsg('');
                  setHasUnsavedEdits(true);
                  setForm((prev) => ({ ...prev, newYearCampaignName: e.target.value }));
                }}
                placeholder="New Year 2027"
                className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="celebration-campaign-id"
                className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1"
              >
                Campaign ID (Extensible)
              </label>
              <input
                id="celebration-campaign-id"
                type="text"
                maxLength={128}
                disabled={loadingRemote || saving}
                value={form.newYearCampaignId}
                onChange={(e) => {
                  setStatusMsg('');
                  setErrorMsg('');
                  setHasUnsavedEdits(true);
                  setForm((prev) => ({ ...prev, newYearCampaignId: e.target.value }));
                }}
                placeholder="new-year-2027"
                className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm font-mono text-[#252525] dark:text-[#F4EFE6] disabled:opacity-60"
              />
            </div>
          </div>

          <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
            Disabling and re-enabling (or changing Campaign ID, e.g. <code className="font-mono text-[11px]">new-year-2028</code>) cleanly displays the campaign again to eligible students.
          </p>
        </section>
      </div>

      {/* Priority & Conflict Prevention Rule Banner */}
      <div className="rounded-xl border border-[#C9A45C]/45 bg-[#FFF8EF] dark:bg-[#202228] px-4 py-3 text-xs sm:text-sm text-[#252525]/85 dark:text-[#E7E1D7]">
        <span className="font-bold text-[#702B32] dark:text-[#F5B51F]">Active Policy: </span>
        <span>{prioritySummary}</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
        <p className="text-xs text-[#252525]/65 dark:text-[#B8B2A6]">
          Saved inside existing <code className="font-mono text-[11px]">websiteSettings/global</code> (no extra Firestore collection or listeners).
          {hasChanges ? ' Unsaved changes pending.' : ''}
        </p>
        <button
          type="submit"
          disabled={loadingRemote || saving}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] transition-colors cursor-pointer disabled:opacity-60 shrink-0"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{saving ? 'Saving to Firestore...' : 'Save Celebration Settings'}</span>
        </button>
      </div>
    </form>
  );
}

