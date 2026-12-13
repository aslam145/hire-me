import { useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  Calendar,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  ApplicationStatus,
  JobAlertRecord,
  MatchedJob,
  ResumeRecord,
  SavedJobRecord,
} from '../types/hireme';

const TRACKER_STATUSES: ApplicationStatus[] = [
  'Saved',
  'Interested',
  'Applied',
  'Assessment',
  'Interview',
  'Selected',
  'Rejected',
];

interface TrackerAlertsViewProps {
  savedJobs: SavedJobRecord[];
  alerts: Array<JobAlertRecord & { matchingCount?: number }>;
  resumes: ResumeRecord[];
  onRefreshSaved: () => Promise<void>;
  onRefreshAlerts: () => Promise<void>;
  onOpenOptimizer: (job: MatchedJob) => void;
  onApplyAlertFilter: (alert: JobAlertRecord) => void;
}

export function TrackerAlertsView({
  savedJobs,
  alerts,
  resumes,
  onRefreshSaved,
  onRefreshAlerts,
  onOpenOptimizer,
  onApplyAlertFilter,
}: TrackerAlertsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Favorites' | ApplicationStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // New Alert Form State
  const [alertTitle, setAlertTitle] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('Any');
  const [experienceLevel, setExperienceLevel] = useState('All');
  const [employmentType, setEmploymentType] = useState('All');
  const [skillsText, setSkillsText] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [notificationMethod, setNotificationMethod] = useState<'in_app_digest' | 'in_app_only' | 'muted'>('in_app_digest');
  const [minMatchScore, setMinMatchScore] = useState(70);
  const [creatingAlert, setCreatingAlert] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stageCounts = useMemo(() => {
    const counts: Record<ApplicationStatus, number> = {
      Saved: 0,
      Interested: 0,
      Applied: 0,
      Assessment: 0,
      Interview: 0,
      Selected: 0,
      Rejected: 0,
    };
    for (const item of savedJobs) {
      if (counts[item.status] !== undefined) {
        counts[item.status]++;
      }
    }
    return counts;
  }, [savedJobs]);

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedJobs.filter((item) => {
      if (statusFilter === 'Favorites' && !item.isSaved) return false;
      if (statusFilter !== 'All' && statusFilter !== 'Favorites' && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.jobData.title} ${item.jobData.companyName} ${item.notes || ''} ${item.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [savedJobs, statusFilter, searchQuery]);

  const updateSavedFields = async (
    item: SavedJobRecord,
    patch: {
      status?: ApplicationStatus;
      notes?: string | null;
      resumeIdUsed?: number | null;
      resumeNameUsed?: string | null;
      followUpDate?: string | null;
    }
  ) => {
    try {
      await apiRequest('/api/saved-jobs', {
        method: 'POST',
        body: JSON.stringify({
          job: item.jobData,
          ...patch,
        }),
      });
      await onRefreshSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update application tracker.');
    }
  };

  const handleRemove = async (externalJobId: string) => {
    try {
      await apiRequest(`/api/saved-jobs/${encodeURIComponent(externalJobId)}`, {
        method: 'DELETE',
      });
      await onRefreshSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to remove job.');
    }
  };

  const handleCreateAlert = async () => {
    if (!roleQuery.trim()) return;
    setCreatingAlert(true);
    setError(null);
    try {
      await apiRequest('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({
          title: alertTitle.trim() || `${roleQuery.trim()} Alert`,
          roleQuery: roleQuery.trim(),
          location: location.trim(),
          workMode,
          experienceLevel,
          employmentType,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          salaryMin: salaryMin ? Number(salaryMin) : null,
          notificationMethod,
          minMatchScore,
        }),
      });
      setAlertTitle('');
      setRoleQuery('');
      setLocation('');
      setSkillsText('');
      setSalaryMin('');
      await onRefreshAlerts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create job alert.');
    } finally {
      setCreatingAlert(false);
    }
  };

  const handleUpdateAlert = async (
    alert: JobAlertRecord,
    updates: { isActive?: boolean; notificationMethod?: string }
  ) => {
    try {
      await apiRequest(`/api/alerts/${alert.id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      await onRefreshAlerts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update alert.');
    }
  };

  const handleDeleteAlert = async (id: number) => {
    try {
      await apiRequest(`/api/alerts/${id}`, { method: 'DELETE' });
      await onRefreshAlerts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete alert.');
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* 7-Stage Application Tracker & Saved Jobs */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bookmark className="w-5 h-5 text-[#0f2547] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#0f2547]">
                Saved Jobs &amp; 7-Stage Application Tracker
              </h2>
              <p className="text-xs text-slate-500">
                Track applications across Saved, Interested, Applied, Assessment, Interview, Selected, and Rejected stages.
              </p>
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, role, notes..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {/* Filter Tabs with Stage Counts */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          {(['All', 'Favorites', ...TRACKER_STATUSES] as const).map((tab) => {
            const count =
              tab === 'All'
                ? savedJobs.length
                : tab === 'Favorites'
                  ? savedJobs.filter((j) => j.isSaved).length
                  : stageCounts[tab];
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === tab
                    ? 'bg-white text-[#0f2547] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>

        {filteredSaved.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No applications match this stage or search query yet. Save or apply to any role in Job Explorer.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredSaved.map((item) => {
              const safeApplyUrl = /^https?:\/\//i.test(item.jobData.applyUrl)
                ? item.jobData.applyUrl
                : '#';
              return (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#0f2547]">
                        {item.jobData.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.jobData.companyName} · {item.jobData.location} · {item.jobData.workMode} ·{' '}
                        {item.source}
                        {item.matchScore !== null ? ` · ${item.matchScore}% match` : ''}
                        {item.appliedAt
                          ? ` · Applied ${new Date(item.appliedAt).toLocaleDateString()}`
                          : ''}
                        {item.resumeNameUsed ? ` · Resume: ${item.resumeNameUsed}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${item.jobData.title}`}
                        value={item.status}
                        onChange={(e) =>
                          void updateSavedFields(item, {
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-800"
                      >
                        {TRACKER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      {resumes.length > 0 && (
                        <select
                          aria-label={`Resume version used for ${item.jobData.title}`}
                          value={item.resumeIdUsed || ''}
                          onChange={(e) => {
                            const id = e.target.value ? Number(e.target.value) : null;
                            const found = resumes.find((r) => r.id === id);
                            void updateSavedFields(item, {
                              resumeIdUsed: id,
                              resumeNameUsed: found ? found.fileName : null,
                            });
                          }}
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 max-w-[160px]"
                        >
                          <option value="">Resume version...</option>
                          {resumes.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fileName}
                            </option>
                          ))}
                        </select>
                      )}

                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white text-slate-600">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="date"
                          aria-label={`Follow-up date for ${item.jobData.title}`}
                          value={item.followUpDate || ''}
                          onChange={(e) =>
                            void updateSavedFields(item, {
                              followUpDate: e.target.value || null,
                            })
                          }
                          className="text-xs bg-transparent focus:outline-none tabular-nums"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenOptimizer({ ...item.jobData, compatibility: null })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Optimize
                      </button>

                      <a
                        href={safeApplyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] rounded-lg"
                      >
                        Posting <ExternalLink className="w-3 h-3" />
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleRemove(item.externalJobId)}
                        aria-label={`Remove ${item.jobData.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    defaultValue={item.notes || ''}
                    placeholder="Personal notes: recruiter contact, assessment link, interview prep..."
                    onBlur={(e) => {
                      if (e.target.value !== (item.notes || '')) {
                        void updateSavedFields(item, { notes: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-700 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Job Alerts Manager */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#0f2547]" />
          <div>
            <h2 className="font-display text-lg font-bold text-[#0f2547]">
              Custom Job Alerts &amp; Notifications
            </h2>
            <p className="text-xs text-slate-500">
              Monitor live feeds by job title, location, experience level, skills, salary, employment type, and minimum match score.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={alertTitle}
            onChange={(e) => setAlertTitle(e.target.value)}
            placeholder="Alert name (optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={roleQuery}
            onChange={(e) => setRoleQuery(e.target.value)}
            placeholder="Role or title (e.g., Data Analyst)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (e.g., Hyderabad, Remote)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Skills (e.g., Python, SQL)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            min={0}
            step={10000}
            value={salaryMin}
            onChange={(e) => setSalaryMin(e.target.value)}
            placeholder="Min salary (optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
          />

          <select
            aria-label="Alert work mode"
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Any">Work Mode: Any</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </select>

          <select
            aria-label="Alert experience level"
            value={experienceLevel}
            onChange={(e) => setExperienceLevel(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="All">Experience: All</option>
            <option value="Fresher">Fresher</option>
            <option value="Junior">Junior</option>
            <option value="Mid-Level">Mid-Level</option>
            <option value="Senior">Senior</option>
            <option value="Lead">Lead</option>
          </select>

          <select
            aria-label="Alert employment type"
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="All">Type: All</option>
            <option value="Full-time">Full-time</option>
            <option value="Internship">Internship</option>
            <option value="Contract">Contract</option>
            <option value="Part-time">Part-time</option>
          </select>

          <select
            aria-label="Notification preference"
            value={notificationMethod}
            onChange={(e) =>
              setNotificationMethod(
                e.target.value as 'in_app_digest' | 'in_app_only' | 'muted'
              )
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="in_app_digest">In-App + Digest</option>
            <option value="in_app_only">In-App Only</option>
            <option value="muted">Silent Count</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={100}
              value={minMatchScore}
              onChange={(e) => setMinMatchScore(Number(e.target.value) || 0)}
              aria-label="Minimum match percentage"
              title="Minimum Match %"
              className="w-20 px-2.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
            />
            <button
              type="button"
              onClick={() => void handleCreateAlert()}
              disabled={creatingAlert || !roleQuery.trim()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Create Alert
            </button>
          </div>
        </div>

        {alerts.length > 0 && (
          <div className="divide-y divide-slate-100 pt-2">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0f2547]">{alert.title}</p>
                  <p className="text-xs text-slate-500">
                    Role: {alert.roleQuery} · {alert.location || 'Any location'} · {alert.workMode} ·{' '}
                    {alert.experienceLevel || 'All'} · {alert.employmentType || 'All'}
                    {alert.skills?.length ? ` · Skills: ${alert.skills.join(', ')}` : ''}
                    {alert.salaryMin ? ` · Salary ≥ $${alert.salaryMin.toLocaleString()}` : ''} · Min
                    match {alert.minMatchScore}% ·{' '}
                    <span className="font-semibold text-blue-700">
                      {alert.matchingCount ?? 0} live matches now
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Notification preference for ${alert.title}`}
                    value={alert.notificationMethod || 'in_app_digest'}
                    onChange={(e) =>
                      void handleUpdateAlert(alert, { notificationMethod: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
                  >
                    <option value="in_app_digest">In-App + Digest</option>
                    <option value="in_app_only">In-App Only</option>
                    <option value="muted">Silent</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onApplyAlertFilter(alert)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] rounded-lg cursor-pointer"
                  >
                    View Matches
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdateAlert(alert, { isActive: !alert.isActive })
                    }
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    {alert.isActive ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAlert(alert.id)}
                    aria-label={`Delete alert ${alert.title}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
