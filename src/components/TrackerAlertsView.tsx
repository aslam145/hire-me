import { useState } from 'react';
import { Bell, Bookmark, ExternalLink, Plus, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  ApplicationStatus,
  JobAlertRecord,
  MatchedJob,
  SavedJobRecord,
} from '../types/hireme';

interface TrackerAlertsViewProps {
  savedJobs: SavedJobRecord[];
  alerts: Array<JobAlertRecord & { matchingCount?: number }>;
  onRefreshSaved: () => Promise<void>;
  onRefreshAlerts: () => Promise<void>;
  onOpenOptimizer: (job: MatchedJob) => void;
  onApplyAlertFilter: (alert: JobAlertRecord) => void;
}

export function TrackerAlertsView({
  savedJobs,
  alerts,
  onRefreshSaved,
  onRefreshAlerts,
  onOpenOptimizer,
  onApplyAlertFilter,
}: TrackerAlertsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Favorites' | ApplicationStatus>('All');
  const [alertTitle, setAlertTitle] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('Any');
  const [minMatchScore, setMinMatchScore] = useState(75);
  const [creatingAlert, setCreatingAlert] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredSaved = savedJobs.filter((item) => {
    if (statusFilter === 'All') return true;
    if (statusFilter === 'Favorites') return item.isSaved;
    return item.status === statusFilter;
  });

  const handleStatusUpdate = async (item: SavedJobRecord, nextStatus: ApplicationStatus) => {
    try {
      await apiRequest('/api/saved-jobs', {
        method: 'POST',
        body: JSON.stringify({
          job: item.jobData,
          status: nextStatus,
        }),
      });
      await onRefreshSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleNotesSave = async (item: SavedJobRecord, notes: string) => {
    try {
      await apiRequest('/api/saved-jobs', {
        method: 'POST',
        body: JSON.stringify({
          job: item.jobData,
          notes,
        }),
      });
      await onRefreshSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save note.');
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
          minMatchScore,
        }),
      });
      setAlertTitle('');
      setRoleQuery('');
      setLocation('');
      await onRefreshAlerts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create job alert.');
    } finally {
      setCreatingAlert(false);
    }
  };

  const handleToggleAlert = async (alert: JobAlertRecord) => {
    try {
      await apiRequest(`/api/alerts/${alert.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !alert.isActive }),
      });
      await onRefreshAlerts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to toggle alert.');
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

      {/* Application Tracker & Saved Jobs */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#0f2547]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#0f2547]">
                Saved Jobs &amp; Application Tracker
              </h2>
              <p className="text-xs text-slate-500">
                Track applications across Interested, Applied, Interview, and Rejected stages.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Favorites', 'Interested', 'Applied', 'Interview', 'Rejected'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === tab
                      ? 'bg-white text-[#0f2547] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        </div>

        {filteredSaved.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No jobs in this tracker view yet. Save or update status on any role in the Job Explorer.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredSaved.map((item) => {
              const safeApplyUrl = /^https?:\/\//i.test(item.jobData.applyUrl)
                ? item.jobData.applyUrl
                : '#';
              return (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#0f2547]">
                        {item.jobData.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.jobData.companyName} · {item.jobData.location} · {item.jobData.workMode}
                        {item.matchScore !== null ? ` · ${item.matchScore}% match` : ''}
                        {item.isSaved ? ' · Saved Favorite' : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${item.jobData.title}`}
                        value={item.status}
                        onChange={(e) =>
                          void handleStatusUpdate(item, e.target.value as ApplicationStatus)
                        }
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-800"
                      >
                        <option value="Saved">Saved</option>
                        <option value="Interested">Interested</option>
                        <option value="Applied">Applied</option>
                        <option value="Interview">Interview</option>
                        <option value="Rejected">Rejected</option>
                      </select>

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
                        Apply <ExternalLink className="w-3 h-3" />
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
                    placeholder="Add personal interview notes, referral contact, or follow-up reminder..."
                    onBlur={(e) => {
                      if (e.target.value !== (item.notes || '')) {
                        void handleNotesSave(item, e.target.value);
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
              Custom Job Alerts
            </h2>
            <p className="text-xs text-slate-500">
              Monitor live job feeds for target roles, locations, work modes, and minimum match scores.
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
            placeholder="Role or skill (e.g., Frontend)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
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
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={100}
              value={minMatchScore}
              onChange={(e) => setMinMatchScore(Number(e.target.value) || 0)}
              aria-label="Minimum match percentage"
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
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0f2547]">{alert.title}</p>
                  <p className="text-xs text-slate-500">
                    Query: {alert.roleQuery} · {alert.location || 'Any location'} · {alert.workMode} · Min match {alert.minMatchScore}% ·{' '}
                    <span className="font-semibold text-blue-700">
                      {alert.matchingCount ?? 0} live matches now
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApplyAlertFilter(alert)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] rounded-lg cursor-pointer"
                  >
                    View Matches
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleAlert(alert)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    {alert.isActive ? 'Active (Pause)' : 'Paused (Resume)'}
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
