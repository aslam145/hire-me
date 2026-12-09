import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Eye,
  FileText,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { MatchedJob, ResumeRecord, SavedJobRecord } from '../types/hireme';

interface DashboardViewProps {
  activeResume: ResumeRecord | null;
  jobs: MatchedJob[];
  savedJobs: SavedJobRecord[];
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
}

export function DashboardView({
  activeResume,
  jobs,
  savedJobs,
  distribution,
  skillGaps,
  loadingJobs,
  onNavigate,
  onSelectJobForDetail,
  onSelectJobForOptimizer,
  onFilterByRole,
}: DashboardViewProps) {
  const totalMatched = activeResume
    ? jobs.filter((j) => (j.compatibility?.overallScore ?? 0) >= 65).length
    : jobs.length;
  const excellentCount = distribution.excellent;
  const strongOrBetter = distribution.excellent + distribution.strong;
  const savedFavorites = savedJobs.filter((j) => j.isSaved);
  const recentlyViewed = [...savedJobs]
    .sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime())
    .slice(0, 4);
  const topRecommendations = jobs.slice(0, 5);

  const distTotal =
    distribution.excellent + distribution.strong + distribution.moderate + distribution.gap || 1;
  const maxGapDemand = Math.max(...skillGaps.map((s) => s.demandCount), 1);

  return (
    <div className="space-y-8">
      {!activeResume && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-xl font-bold text-[#0f2547]">
              Upload your resume to unlock personalized AI job matching
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              HireMe reads your PDF or DOCX resume, builds a structured candidate profile, calculates transparent compatibility percentages for every live opening, and highlights missing skills.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f2547] hover:bg-[#173566] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload Resume
          </button>
        </section>
      )}

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Jobs Matched</span>
            <Briefcase className="w-4 h-4 text-[#0f2547]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {loadingJobs ? '—' : totalMatched}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeResume ? `${strongOrBetter} strong or excellent (80%+)` : 'Upload resume for match scores'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Excellent Matches (95–100%)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {loadingJobs ? '—' : excellentCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {distribution.strong} strong matches (80–94%)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Saved &amp; Tracked Jobs</span>
            <Bookmark className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {savedFavorites.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {savedJobs.filter((j) => j.status === 'Applied').length} applied ·{' '}
            {savedJobs.filter((j) => j.status === 'Interview').length} interviews
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resume Analysis Score</span>
            <FileText className="w-4 h-4 text-[#0f2547]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0f2547] tabular-nums">
            {activeResume ? `${activeResume.analysisScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 truncate">
            {activeResume ? activeResume.fileName : 'No resume uploaded yet'}
          </p>
        </div>
      </section>

      {/* Visual Analytics: Match Distribution + Skill Gaps */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0f2547]">
                Job Match Distribution
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Compatibility breakdown across {jobs.length} live job openings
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
              Upload your resume to calculate compatibility tiers across live roles.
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
                Skills to Improve
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                High-demand skills missing from your active resume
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
                    <span className="font-mono-num text-slate-500">
                      {item.demandCount} roles
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0f2547] rounded-full"
                      style={{ width: `${Math.max(14, (item.demandCount / maxGapDemand) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : activeResume && activeResume.profile.missingSkills.length > 0 ? (
            <ul className="space-y-2 text-sm text-slate-700">
              {activeResume.profile.missingSkills.slice(0, 6).map((skill) => (
                <li key={skill} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                  <span>{skill}</span>
                  <span className="text-xs text-slate-500">Recommended</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-8 text-center text-sm text-slate-500">
              Skill gap insights appear after your resume is matched against open jobs.
            </div>
          )}
        </div>
      </section>

      {/* Bottom Split: Top Job Recommendations + Recently Viewed */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0f2547]">
              Recent Job Recommendations
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View all matches
            </button>
          </div>

          {loadingJobs ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : topRecommendations.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">No live recommendations loaded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topRecommendations.map((job) => (
                <div
                  key={job.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                      {job.salaryText ? ` · ${job.salaryText}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {job.compatibility && (
                      <span
                        className={`font-mono-num text-xs font-semibold ${
                          job.compatibility.overallScore >= 95
                            ? 'text-emerald-700'
                            : job.compatibility.overallScore >= 80
                              ? 'text-blue-700'
                              : job.compatibility.overallScore >= 65
                                ? 'text-amber-700'
                                : 'text-red-700'
                        }`}
                      >
                        {job.compatibility.overallScore}% {job.compatibility.tier}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectJobForOptimizer(job)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Optimize
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0f2547]">
              Recently Viewed Jobs
            </h3>
            <Eye className="w-4 h-4 text-slate-400" />
          </div>

          {recentlyViewed.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              Jobs you open in the Job Explorer will appear here for quick reference.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentlyViewed.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectJobForDetail({
                          ...item.jobData,
                          compatibility: null,
                        })
                      }
                      className="text-left text-sm font-medium text-[#0f2547] hover:text-blue-700 truncate block w-full cursor-pointer"
                    >
                      {item.jobData.title}
                    </button>
                    <p className="text-xs text-slate-500 truncate">
                      {item.jobData.companyName} · {item.status}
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
      </section>
    </div>
  );
}
