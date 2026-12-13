import {
  ArrowRight,
  Bell,
  Bookmark,
  Briefcase,
  Clock,
  Eye,
  FileText,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type {
  ApplicationStatus,
  JobAlertRecord,
  MatchedJob,
  ResumeRecord,
  SavedJobRecord,
} from '../types/hireme';

interface DashboardViewProps {
  activeResume: ResumeRecord | null;
  jobs: MatchedJob[];
  totalAvailable: number;
  savedJobs: SavedJobRecord[];
  alerts: Array<JobAlertRecord & { matchingCount?: number }>;
  distribution: {
    excellent: number;
    strong: number;
    moderate: number;
    gap: number;
  };
  skillGaps: Array<{ skill: string; demandCount: number }>;
  loadingJobs: boolean;
  onNavigate: (tab: 'dashboard' | 'resume' | 'jobs' | 'optimizer' | 'tracker' | 'settings') => void;
  onSelectJobForDetail: (job: MatchedJob) => void;
  onSelectJobForOptimizer: (job: MatchedJob) => void;
  onFilterByRole: (role: string) => void;
  onApplyAlertFilter: (alert: JobAlertRecord) => void;
}

const STAGES: ApplicationStatus[] = [
  'Saved',
  'Interested',
  'Applied',
  'Assessment',
  'Interview',
  'Selected',
  'Rejected',
];

export function DashboardView({
  activeResume,
  jobs,
  totalAvailable,
  savedJobs,
  alerts,
  distribution,
  skillGaps,
  loadingJobs,
  onNavigate,
  onSelectJobForDetail,
  onSelectJobForOptimizer,
  onFilterByRole,
  onApplyAlertFilter,
}: DashboardViewProps) {
  const strongOrBetter = distribution.excellent + distribution.strong;
  const profileMatchesCount = activeResume
    ? distribution.excellent + distribution.strong + distribution.moderate
    : totalAvailable;

  const savedFavoritesCount = savedJobs.filter((j) => j.isSaved).length;
  const appliedCount = savedJobs.filter((j) =>
    ['Applied', 'Assessment', 'Interview', 'Selected'].includes(j.status)
  ).length;

  const activeAlerts = alerts.filter((a) => a.isActive);
  const totalAlertHits = activeAlerts.reduce((acc, a) => acc + (a.matchingCount || 0), 0);

  const stageCounts = STAGES.reduce<Record<ApplicationStatus, number>>(
    (acc, st) => {
      acc[st] = savedJobs.filter((j) => j.status === st).length;
      return acc;
    },
    {
      Saved: 0,
      Interested: 0,
      Applied: 0,
      Assessment: 0,
      Interview: 0,
      Selected: 0,
      Rejected: 0,
    }
  );

  const recommendedJobs = jobs.slice(0, 5);
  const recentlyPostedJobs = [...jobs]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 5);

  const recentActivity = [...savedJobs]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const distTotal =
    distribution.excellent + distribution.strong + distribution.moderate + distribution.gap || 1;
  const maxGapDemand = Math.max(...skillGaps.map((s) => s.demandCount), 1);

  return (
    <div className="space-y-7">
      {!activeResume && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-xl font-bold text-[#0f2547]">
              Build or upload your resume to unlock HireMe AI 2.0 matching
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Create a resume from scratch or parse a PDF/DOCX file to score live openings across regional and global sources, uncover missing skills, and tailor applications with one click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f2547] hover:bg-[#173566] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Open Resume Studio
          </button>
        </section>
      )}

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Jobs Matching Your Profile</span>
            <Briefcase className="w-4 h-4 text-[#0f2547]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {loadingJobs ? '—' : profileMatchesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeResume
              ? `${strongOrBetter} strong/excellent (80%+) out of ${totalAvailable}`
              : `${totalAvailable} live jobs indexed`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Saved &amp; Applied Jobs</span>
            <Bookmark className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {savedFavoritesCount} / {appliedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stageCounts.Interview} interviews · {stageCounts.Selected} selected
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resume Completion Status</span>
            <FileText className="w-4 h-4 text-[#0f2547]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {activeResume ? `${activeResume.analysisScore}%` : '0%'}
          </p>
          <p className="mt-1 text-xs text-slate-500 truncate">
            {activeResume
              ? `${activeResume.fileName} (${activeResume.templateId || 'executive'})`
              : 'Create or upload in Resume Studio'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Job Alerts</span>
            <Bell className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {activeAlerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalAlertHits} live opportunities matching alert criteria
          </p>
        </div>
      </section>

      {/* 7-Stage Application Statistics */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-sm font-bold text-[#0f2547]">
            7-Stage Application Pipeline Statistics
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('tracker')}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
          >
            Manage Tracker <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {STAGES.map((stage) => (
            <div
              key={stage}
              className="border border-slate-200 rounded-lg px-3.5 py-2.5 bg-slate-50/50"
            >
              <p className="text-[11px] font-medium text-slate-500">{stage}</p>
              <p className="font-mono-num text-xl font-bold text-[#0f2547] mt-0.5">
                {stageCounts[stage]}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Match Distribution + Skill Gaps */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0f2547]">
                Job Match Distribution
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Compatibility breakdown across {totalAvailable} verified live openings
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore all jobs
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeResume ? (
            <div className="space-y-4">
              <div className="h-4 w-full rounded-md overflow-hidden bg-slate-100 flex">
                {distribution.excellent > 0 && (
                  <div
                    style={{ width: `${(distribution.excellent / distTotal) * 100}%` }}
                    className="bg-emerald-600 h-full"
                    title={`Excellent Match: ${distribution.excellent}`}
                  />
                )}
                {distribution.strong > 0 && (
                  <div
                    style={{ width: `${(distribution.strong / distTotal) * 100}%` }}
                    className="bg-blue-600 h-full"
                    title={`Strong Match: ${distribution.strong}`}
                  />
                )}
                {distribution.moderate > 0 && (
                  <div
                    style={{ width: `${(distribution.moderate / distTotal) * 100}%` }}
                    className="bg-amber-500 h-full"
                    title={`Moderate Match: ${distribution.moderate}`}
                  />
                )}
                {distribution.gap > 0 && (
                  <div
                    style={{ width: `${(distribution.gap / distTotal) * 100}%` }}
                    className="bg-slate-300 h-full"
                    title={`Skills Gap: ${distribution.gap}`}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <p className="text-xs font-medium text-emerald-700">95–100% Excellent</p>
                  <p className="font-mono-num text-xl font-semibold text-[#0f2547] mt-1">
                    {distribution.excellent}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-blue-700">80–94% Strong</p>
                  <p className="font-mono-num text-xl font-semibold text-[#0f2547] mt-1">
                    {distribution.strong}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-amber-700">65–79% Moderate</p>
                  <p className="font-mono-num text-xl font-semibold text-[#0f2547] mt-1">
                    {distribution.moderate}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-600">&lt;65% Skills Gap</p>
                  <p className="font-mono-num text-xl font-semibold text-[#0f2547] mt-1">
                    {distribution.gap}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-slate-500">
              Complete or upload a resume to compute compatibility percentages across open jobs.
            </div>
          )}

          {activeResume && activeResume.profile.recommendedRoles.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">Recommended Job Roles</p>
              <div className="flex flex-wrap gap-2">
                {activeResume.profile.recommendedRoles.slice(0, 6).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => onFilterByRole(role)}
                    className="px-3 py-1.5 text-xs font-medium text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-[#0f2547]">
                Top Skills to Build
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Frequently requested skills missing from your active resume
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>

          {skillGaps.length > 0 ? (
            <div className="space-y-3">
              {skillGaps.slice(0, 6).map((item) => (
                <div key={item.skill} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{item.skill}</span>
                    <span className="font-mono-num text-slate-500">{item.demandCount} roles</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0f2547] rounded-full"
                      style={{
                        width: `${Math.max(14, (item.demandCount / maxGapDemand) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-slate-500">
              Skill gap insights appear after your resume is matched against live roles.
            </div>
          )}
        </div>
      </section>

      {/* Recommended Jobs & Recently Posted Jobs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0f2547]">
              Recommended Jobs for You
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              View all
            </button>
          </div>

          {loadingJobs ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recommendedJobs.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">No live recommendations loaded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recommendedJobs.map((job) => (
                <div
                  key={job.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectJobForDetail(job)}
                      className="text-left font-semibold text-sm text-[#0f2547] hover:text-blue-700 truncate block w-full cursor-pointer"
                    >
                      {job.title}
                    </button>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {job.companyName} · {job.location} · {job.workMode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {job.compatibility && (
                      <span className="font-mono-num text-xs font-bold text-blue-700">
                        {job.compatibility.overallScore}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectJobForOptimizer(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Optimize
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0f2547] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-500" />
              Recently Posted Jobs
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Explore newest
            </button>
          </div>

          {recentlyPostedJobs.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">No recent postings loaded.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentlyPostedJobs.map((job) => (
                <div
                  key={job.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectJobForDetail(job)}
                      className="text-left font-semibold text-sm text-[#0f2547] hover:text-blue-700 truncate block w-full cursor-pointer"
                    >
                      {job.title}
                    </button>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {job.companyName} · {job.source} ·{' '}
                      {new Date(job.publishedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">{job.workMode}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Activity & Active Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0f2547] flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-slate-500" />
              Recent Application Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Open Tracker
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Jobs you inspect, save, or apply to will appear here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((item) => (
                <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectJobForDetail({ ...item.jobData, compatibility: null })}
                      className="text-left text-sm font-medium text-[#0f2547] hover:text-blue-700 truncate block w-full cursor-pointer"
                    >
                      {item.jobData.title}
                    </button>
                    <p className="text-xs text-slate-500 truncate">
                      {item.jobData.companyName} · Status: {item.status} ·{' '}
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  {item.matchScore !== null && (
                    <span className="font-mono-num text-xs font-semibold text-slate-700 shrink-0">
                      {item.matchScore}%
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0f2547] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-slate-500" />
              Your Job Alerts
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Manage Alerts
            </button>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Create custom alerts in Tracker &amp; Alerts to monitor roles matching your skills and location.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.slice(0, 4).map((alert) => (
                <div key={alert.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0f2547] truncate">{alert.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {alert.roleQuery} · {alert.location || 'Any location'} ·{' '}
                      <span className="font-semibold text-blue-700">
                        {alert.matchingCount ?? 0} matches
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyAlertFilter(alert)}
                    className="px-3 py-1 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-md shrink-0 cursor-pointer"
                  >
                    Explore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
