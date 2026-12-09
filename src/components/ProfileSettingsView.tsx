import { useState } from 'react';
import { Check, Download, Loader2, Save } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadTailoredResumePdf } from '../lib/pdfExport';
import type {
  ResumeOptimizationResult,
  TailoredResumeDraft,
  UserProfileRecord,
} from '../types/hireme';

interface OptimizationHistoryItem {
  id: number;
  jobTitle: string;
  companyName: string;
  updatedAt: string;
  optimizationData: ResumeOptimizationResult;
  tailoredResumeDraft: TailoredResumeDraft | null;
}

interface ProfileSettingsViewProps {
  user: UserProfileRecord;
  optimizations: OptimizationHistoryItem[];
  onProfileUpdated: () => Promise<void>;
}

export function ProfileSettingsView({
  user,
  optimizations,
  onProfileUpdated,
}: ProfileSettingsViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [headline, setHeadline] = useState(user.headline || '');
  const [location, setLocation] = useState(user.location || '');
  const [experienceLevel, setExperienceLevel] = useState(user.experienceLevel || 'Mid-Level');
  const [workModePreference, setWorkModePreference] = useState(user.workModePreference || 'Any');
  const [expectedSalaryMin, setExpectedSalaryMin] = useState(
    user.expectedSalaryMin ? String(user.expectedSalaryMin) : ''
  );
  const [preferredRolesText, setPreferredRolesText] = useState(
    (user.preferredRoles || []).join(', ')
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      await apiRequest('/api/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          headline,
          location,
          experienceLevel,
          workModePreference,
          expectedSalaryMin: expectedSalaryMin ? Number(expectedSalaryMin) : null,
          preferredRoles: preferredRolesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setSavedNotice('Account and job matching preferences saved.');
      await onProfileUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0f2547]">
              Profile &amp; Career Preferences
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as {user.email}. Preferences tune your job matching compatibility scores.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Preferences
          </button>
        </div>

        {error && (
          <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Career Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g., Full-Stack TypeScript Engineer"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Singapore, Remote, San Francisco"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Experience Level</label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Fresher">Fresher (0–1 yr)</option>
              <option value="Junior">Junior (0–2 yrs)</option>
              <option value="Mid-Level">Mid-Level (2–5 yrs)</option>
              <option value="Senior">Senior (4+ yrs)</option>
              <option value="Lead">Lead / Principal</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Work Mode Preference</label>
            <select
              value={workModePreference}
              onChange={(e) => setWorkModePreference(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Any">Any Work Mode</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Minimum Expected Annual Salary (USD)
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={expectedSalaryMin}
              onChange={(e) => setExpectedSalaryMin(e.target.value)}
              placeholder="e.g., 85000"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Preferred Job Roles (comma-separated)
          </label>
          <input
            type="text"
            value={preferredRolesText}
            onChange={(e) => setPreferredRolesText(e.target.value)}
            placeholder="e.g., Software Engineer, Backend Developer, AI Engineer"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </section>

      {/* Saved Resume Optimizations History */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#0f2547]">
          Tailored Resume History ({optimizations.length})
        </h3>
        {optimizations.length === 0 ? (
          <p className="text-sm text-slate-500">
            Job-specific resume versions generated in the AI Resume Optimizer will be archived here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {optimizations.map((opt) => (
              <div
                key={opt.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0f2547]">
                    {opt.jobTitle} — {opt.companyName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Updated {new Date(opt.updatedAt).toLocaleDateString()} · +
                    {opt.optimizationData.projectedMatchIncrease}% projected alignment
                  </p>
                </div>
                {opt.tailoredResumeDraft && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadTailoredResumePdf(
                        opt.tailoredResumeDraft!,
                        opt.jobTitle,
                        opt.companyName
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer self-start sm:self-auto"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
