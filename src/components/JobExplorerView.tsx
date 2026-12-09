import { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ApplicationStatus,
  MatchedJob,
  SavedJobRecord,
} from '../types/hireme';

export interface JobFiltersState {
  q: string;
  location: string;
  company: string;
  requiredSkill: string;
  workMode: string;
  jobType: string;
  experienceLevel: string;
  fresherOnly: boolean;
  minSalary: number;
  sort: 'best_match' | 'newest' | 'salary';
}

interface JobExplorerViewProps {
  jobs: MatchedJob[];
  loading: boolean;
  error: string | null;
  hasActiveResume: boolean;
  savedJobsMap: Map<string, SavedJobRecord>;
  filters: JobFiltersState;
  onChangeFilters: (next: JobFiltersState) => void;
  onRefreshFeeds: () => void;
  onOpenJobDetail: (job: MatchedJob) => void;
  onToggleSave: (job: MatchedJob) => void;
  onUpdateStatus: (job: MatchedJob, status: ApplicationStatus) => void;
  onOpenOptimizer: (job: MatchedJob) => void;
}

function CompanyMark({ name, logo }: { name: string; logo: string | null }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'CO';

  if (logo && !imgFailed) {
    return (
      <img
        src={logo}
        alt={`${name} logo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-11 h-11 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
      />
    );
  }

  return (
    <div className="w-11 h-11 rounded-lg bg-[#0f2547] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
      {initials}
    </div>
  );
}

export function JobExplorerView({
  jobs,
  loading,
  error,
  hasActiveResume,
  savedJobsMap,
  filters,
  onChangeFilters,
  onRefreshFeeds,
  onOpenJobDetail,
  onToggleSave,
  onUpdateStatus,
  onOpenOptimizer,
}: JobExplorerViewProps) {
  const [showFilters, setShowFilters] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const filteredJobs = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const loc = filters.location.trim().toLowerCase();
    const comp = filters.company.trim().toLowerCase();
    const reqSkill = filters.requiredSkill.trim().toLowerCase();

    const list = jobs.filter((job) => {
      if (q) {
        const hay = `${job.title} ${job.companyName} ${job.category} ${job.requiredSkills.join(' ')} ${job.description.slice(0, 600)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (loc && !job.location.toLowerCase().includes(loc)) return false;
      if (comp && !job.companyName.toLowerCase().includes(comp)) return false;
      if (filters.workMode !== 'All' && job.workMode !== filters.workMode) return false;
      if (filters.jobType !== 'All' && job.jobType !== filters.jobType) return false;
      if (filters.experienceLevel !== 'All' && job.experienceTier !== filters.experienceLevel) {
        return false;
      }
      if (filters.fresherOnly && !job.isFresherFriendly) return false;
      if (reqSkill) {
        const matchSkill = job.requiredSkills.some((s) => s.toLowerCase().includes(reqSkill));
        if (!matchSkill && !job.description.toLowerCase().includes(reqSkill)) return false;
      }
      if (filters.minSalary > 0 && (!job.salaryMax || job.salaryMax < filters.minSalary)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (filters.sort === 'best_match' && a.compatibility && b.compatibility) {
        if (b.compatibility.overallScore !== a.compatibility.overallScore) {
          return b.compatibility.overallScore - a.compatibility.overallScore;
        }
      }
      if (filters.sort === 'salary') {
        return (b.salaryMax || b.salaryMin || 0) - (a.salaryMax || a.salaryMin || 0);
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [jobs, filters]);

  const comparedJobs = useMemo(
    () => jobs.filter((j) => compareIds.includes(j.id)),
    [jobs, compareIds]
  );

  const toggleCompare = (jobId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(jobId)) return prev.filter((id) => id !== jobId);
      if (prev.length >= 3) return [...prev.slice(1), jobId];
      return [...prev, jobId];
    });
  };

  const resetFilters = () => {
    onChangeFilters({
      q: '',
      location: '',
      company: '',
      requiredSkill: '',
      workMode: 'All',
      jobType: 'All',
      experienceLevel: 'All',
      fresherOnly: false,
      minSalary: 0,
      sort: hasActiveResume ? 'best_match' : 'newest',
    });
  };

  return (
    <div className="space-y-6">
      {/* Search & Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => onChangeFilters({ ...filters, q: e.target.value })}
              placeholder="Search job role, title, company, or technology..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort jobs"
              value={filters.sort}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sort: e.target.value as JobFiltersState['sort'],
                })
              }
              className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="best_match">Sort: Best Match</option>
              <option value="newest">Sort: Newest Jobs</option>
              <option value="salary">Sort: Highest Salary</option>
            </select>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {showFilters ? 'Hide Filters' : 'Show Filters'}
            </button>
            <button
              type="button"
              onClick={onRefreshFeeds}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Live Jobs
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={filters.location}
              onChange={(e) => onChangeFilters({ ...filters, location: e.target.value })}
              placeholder="Location (e.g., Remote, USA, Berlin)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <input
              type="text"
              value={filters.company}
              onChange={(e) => onChangeFilters({ ...filters, company: e.target.value })}
              placeholder="Company name"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <input
              type="text"
              value={filters.requiredSkill}
              onChange={(e) => onChangeFilters({ ...filters, requiredSkill: e.target.value })}
              placeholder="Required skill (e.g., React, Python)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <select
              aria-label="Minimum salary"
              value={filters.minSalary}
              onChange={(e) =>
                onChangeFilters({ ...filters, minSalary: Number(e.target.value) })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value={0}>Salary: Any</option>
              <option value={50000}>Salary: $50,000+</option>
              <option value={80000}>Salary: $80,000+</option>
              <option value={100000}>Salary: $100,000+</option>
              <option value={130000}>Salary: $130,000+</option>
            </select>

            <select
              aria-label="Work mode"
              value={filters.workMode}
              onChange={(e) => onChangeFilters({ ...filters, workMode: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="All">Work Mode: All</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>

            <select
              aria-label="Job type"
              value={filters.jobType}
              onChange={(e) => onChangeFilters({ ...filters, jobType: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="All">Job Type: All</option>
              <option value="Full-time">Full-time</option>
              <option value="Internship">Internship</option>
              <option value="Contract">Contract</option>
              <option value="Part-time">Part-time</option>
            </select>

            <select
              aria-label="Experience level"
              value={filters.experienceLevel}
              onChange={(e) => onChangeFilters({ ...filters, experienceLevel: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="All">Experience: All Levels</option>
              <option value="Fresher">Fresher (0–1 yr)</option>
              <option value="Junior">Junior (0–2 yrs)</option>
              <option value="Mid-Level">Mid-Level (2–5 yrs)</option>
              <option value="Senior">Senior (4+ yrs)</option>
              <option value="Lead">Lead / Principal</option>
            </select>

            <div className="flex items-center justify-between gap-3 px-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.fresherOnly}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, fresherOnly: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                />
                Fresher jobs only
              </label>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Compare Bar */}
      {comparedJobs.length > 0 && (
        <div className="bg-[#0f2547] text-white rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm font-medium">
            Selected {comparedJobs.length} of 3 jobs for side-by-side comparison
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              disabled={comparedJobs.length < 2}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-white text-[#0f2547] rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5" />
              Compare ({comparedJobs.length})
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          Showing {filteredJobs.length} live job openings{hasActiveResume ? ' ranked by AI compatibility' : ''}
        </span>
        <span>Sources: Remotive, Arbeitnow, RemoteOK, Jobicy, Himalayas</span>
      </div>

      {/* Job List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-base font-bold text-[#0f2547]">
            No matching live jobs found for these filters
          </p>
          <p className="text-sm text-slate-500">
            Try clearing your salary or location constraints, or refresh the live job feeds.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0f2547] rounded-lg cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredJobs.slice(0, 60).map((job) => {
            const savedRecord = savedJobsMap.get(job.id);
            const isSaved = Boolean(savedRecord?.isSaved);
            const isCompared = compareIds.includes(job.id);
            const comp = job.compatibility;
            const safeApplyUrl = /^https?:\/\//i.test(job.applyUrl) ? job.applyUrl : '#';

            return (
              <article
                key={job.id}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <CompanyMark name={job.companyName} logo={job.companyLogo} />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <button
                          type="button"
                          onClick={() => onOpenJobDetail(job)}
                          className="font-display text-base font-bold text-[#0f2547] hover:text-blue-700 text-left cursor-pointer"
                        >
                          {job.title}
                        </button>
                        <span className="text-sm font-medium text-slate-700">
                          {job.companyName}
                        </span>
                      </div>

                      {/* Zero-pill clean metadata */}
                      <p className="text-xs text-slate-500">
                        {job.location} · {job.workMode} · {job.jobType} · {job.experienceRequired}
                        {job.salaryText ? ` · ${job.salaryText}` : ''}
                        {job.applicationDeadline ? ` · Apply by ${job.applicationDeadline}` : ''} · {job.source}
                      </p>

                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {job.description}
                      </p>

                      <div className="pt-1 text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Skills: </span>
                        <span>{job.requiredSkills.slice(0, 7).join(' · ') || job.category}</span>
                      </div>

                      {comp && (
                        <div className="pt-1 text-xs text-slate-600">
                          <span className="font-semibold text-emerald-700">
                            Matching ({comp.matchingSkills.length}):{' '}
                          </span>
                          <span>
                            {comp.matchingSkills.slice(0, 4).join(', ') || 'Role alignment'}
                          </span>
                          {comp.missingSkills.length > 0 && (
                            <>
                              <span className="mx-2 text-slate-300">|</span>
                              <span className="font-semibold text-amber-700">
                                Missing ({comp.missingSkills.length}):{' '}
                              </span>
                              <span>{comp.missingSkills.slice(0, 4).join(', ')}</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Action Column */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0 lg:min-w-[200px]">
                    {comp ? (
                      <div className="text-left lg:text-right">
                        <p
                          className={`font-display text-2xl font-bold tabular-nums ${
                            comp.overallScore >= 95
                              ? 'text-emerald-700'
                              : comp.overallScore >= 80
                                ? 'text-blue-700'
                                : comp.overallScore >= 65
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                          }`}
                        >
                          {comp.overallScore}%
                        </p>
                        <p className="text-xs font-semibold text-slate-600">{comp.tier}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Upload resume for score</span>
                    )}

                    <div className="flex flex-wrap items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => toggleCompare(job.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          isCompared
                            ? 'border-[#0f2547] bg-[#0f2547] text-white'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSave(job)}
                        aria-label={isSaved ? 'Remove from saved jobs' : 'Save job'}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          isSaved
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenOptimizer(job)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Optimize Resume
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenJobDetail(job)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Match
                      </button>
                    </div>

                    <div className="hidden lg:flex items-center gap-3 text-xs">
                      <select
                        aria-label={`Application status for ${job.title}`}
                        value={savedRecord?.status || 'Interested'}
                        onChange={(e) =>
                          onUpdateStatus(job, e.target.value as ApplicationStatus)
                        }
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700"
                      >
                        <option value="Interested">Status: Interested</option>
                        <option value="Saved">Status: Saved</option>
                        <option value="Applied">Status: Applied</option>
                        <option value="Interview">Status: Interview</option>
                        <option value="Rejected">Status: Rejected</option>
                      </select>
                      <a
                        href={safeApplyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800"
                      >
                        Apply
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Job Comparison Modal */}
      {showCompareModal && comparedJobs.length >= 2 && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0f2547]">
                Job Opportunity Comparison
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-auto p-6">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 pr-4 font-semibold text-slate-500 w-40">Criteria</th>
                    {comparedJobs.map((j) => (
                      <th key={j.id} className="py-3 px-4 font-display font-bold text-[#0f2547]">
                        {j.title}
                        <div className="text-xs font-normal text-slate-500 mt-0.5">{j.companyName}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">AI Match Score</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 font-mono-num font-bold text-[#0f2547]">
                        {j.compatibility ? `${j.compatibility.overallScore}% (${j.compatibility.tier})` : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Work Mode &amp; Location</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-slate-700">
                        {j.workMode} · {j.location}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Salary</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 font-mono-num text-slate-700">
                        {j.salaryText || 'Not listed'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Experience Required</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-slate-700">
                        {j.experienceRequired} ({j.experienceTier})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Matching Skills</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-emerald-700 text-xs">
                        {j.compatibility?.matchingSkills.join(', ') || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Missing Skills</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-amber-700 text-xs">
                        {j.compatibility?.missingSkills.join(', ') || 'None'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Actions</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowCompareModal(false);
                              onOpenOptimizer(j);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-[#0f2547] rounded-md cursor-pointer"
                          >
                            Optimize Resume
                          </button>
                          <a
                            href={/^https?:\/\//i.test(j.applyUrl) ? j.applyUrl : '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0f2547] text-white rounded-md"
                          >
                            Apply <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
