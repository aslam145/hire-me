import { Bookmark, CheckCircle2, ExternalLink, Sparkles, X } from 'lucide-react';
import type { ApplicationStatus, MatchedJob, SavedJobRecord } from '../types/hireme';

interface JobDetailModalProps {
  job: MatchedJob | null;
  savedRecord: SavedJobRecord | undefined;
  onClose: () => void;
  onToggleSave: (job: MatchedJob) => void;
  onUpdateStatus: (job: MatchedJob, status: ApplicationStatus) => void;
  onOpenOptimizer: (job: MatchedJob) => void;
}

export function JobDetailModal({
  job,
  savedRecord,
  onClose,
  onToggleSave,
  onUpdateStatus,
  onOpenOptimizer,
}: JobDetailModalProps) {
  if (!job) return null;

  const comp = job.compatibility;
  const isSaved = Boolean(savedRecord?.isSaved);
  const safeApplyUrl = /^https?:\/\//i.test(job.applyUrl) ? job.applyUrl : '#';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#0f2547] leading-snug">
              {job.title}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {job.companyName} · {job.location} · {job.workMode} · {job.jobType}
              {job.salaryText ? ` · ${job.salaryText}` : ''}
              {job.applicationDeadline ? ` · Deadline: ${job.applicationDeadline}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close job details"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleSave(job)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  isSaved
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {isSaved ? 'Saved' : 'Save Job'}
              </button>
              <select
                aria-label="Update application status"
                value={savedRecord?.status || 'Interested'}
                onChange={(e) => onUpdateStatus(job, e.target.value as ApplicationStatus)}
                className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="Interested">Status: Interested</option>
                <option value="Saved">Status: Saved</option>
                <option value="Applied">Status: Applied</option>
                <option value="Interview">Status: Interview</option>
                <option value="Rejected">Status: Rejected</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOptimizer(job);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Optimize Resume for This Role
              </button>
              <a
                href={safeApplyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors"
              >
                Apply on Original Posting
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Transparent Compatibility Breakdown */}
          {comp && (
            <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0f2547]">
                    AI Compatibility Breakdown
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">{comp.summaryExplanation}</p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span
                    className={`font-display text-3xl font-bold tabular-nums ${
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
                  </span>
                  <p className="text-xs font-semibold text-slate-700">{comp.tier}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Skills Fit</span>
                    <span className="font-mono-num">{comp.skillsCompatibility.score}%</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{comp.skillsCompatibility.explanation}</p>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Experience ({comp.experienceCompatibility.status})</span>
                    <span className="font-mono-num">{comp.experienceCompatibility.score}%</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{comp.experienceCompatibility.explanation}</p>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Qualification ({comp.qualificationCompatibility.status})</span>
                    <span className="font-mono-num">{comp.qualificationCompatibility.score}%</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{comp.qualificationCompatibility.explanation}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <p className="font-semibold text-emerald-700 mb-1">
                    Matching Skills ({comp.matchingSkills.length})
                  </p>
                  <p className="text-slate-700">
                    {comp.matchingSkills.length > 0
                      ? comp.matchingSkills.join(' · ')
                      : 'Role & domain overlap'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-amber-700 mb-1">
                    Missing Skills ({comp.missingSkills.length})
                  </p>
                  <p className="text-slate-700">
                    {comp.missingSkills.length > 0
                      ? comp.missingSkills.join(' · ')
                      : 'No major skill gaps detected'}
                  </p>
                </div>
              </div>

              {comp.additionalRequirements.length > 0 && (
                <div className="pt-2 border-t border-slate-200 text-xs">
                  <p className="font-semibold text-slate-700 mb-1">Additional Requirements</p>
                  <ul className="space-y-1 text-slate-600">
                    {comp.additionalRequirements.map((req, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Eligibility & Required Skills */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-display text-sm font-bold text-[#0f2547] mb-2">
                Eligibility &amp; Experience
              </h4>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                Experience Required: {job.experienceRequired} ({job.experienceTier})
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600">
                {job.eligibilityCriteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-[#0f2547] mb-2">
                Required Skills
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">
                {job.requiredSkills.length > 0 ? job.requiredSkills.join(' · ') : job.category}
              </p>
            </div>
          </section>

          {/* Job Description */}
          <section className="pt-4 border-t border-slate-200 space-y-2">
            <h4 className="font-display text-sm font-bold text-[#0f2547]">
              Full Job Description
            </h4>
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {job.description}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
