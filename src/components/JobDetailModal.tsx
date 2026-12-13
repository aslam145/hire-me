import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Sparkles,
  X,
} from 'lucide-react';
import { downloadCandidateProfilePdf } from '../lib/pdfExport';
import type {
  ApplicationStatus,
  MatchedJob,
  ResumeRecord,
  SavedJobRecord,
} from '../types/hireme';

interface JobDetailModalProps {
  job: MatchedJob | null;
  savedRecord: SavedJobRecord | undefined;
  resumes: ResumeRecord[];
  activeResume: ResumeRecord | null;
  onClose: () => void;
  onToggleSave: (job: MatchedJob) => void;
  onUpdateStatus: (
    job: MatchedJob,
    status: ApplicationStatus,
    extra?: { resumeIdUsed?: number | null; resumeNameUsed?: string | null }
  ) => void;
  onOpenOptimizer: (job: MatchedJob) => void;
}

export function JobDetailModal({
  job,
  savedRecord,
  resumes,
  activeResume,
  onClose,
  onToggleSave,
  onUpdateStatus,
  onOpenOptimizer,
}: JobDetailModalProps) {
  const [showApplyAssistant, setShowApplyAssistant] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState<number>(activeResume?.id || resumes[0]?.id || 0);
  const [confirmedSubmission, setConfirmedSubmission] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);

  useEffect(() => {
    setShowApplyAssistant(false);
    setConfirmedSubmission(false);
    setSelectedResumeId(savedRecord?.resumeIdUsed || activeResume?.id || resumes[0]?.id || 0);
  }, [job?.id, activeResume?.id, resumes, savedRecord?.resumeIdUsed]);

  if (!job) return null;

  const comp = job.compatibility;
  const isSaved = Boolean(savedRecord?.isSaved);
  const safeApplyUrl = /^https?:\/\//i.test(job.applyUrl) ? job.applyUrl : '#';
  const chosenResume = resumes.find((r) => r.id === selectedResumeId) || activeResume || resumes[0] || null;

  const introNote = chosenResume
    ? `Hello ${job.companyName} Hiring Team,\n\nI am excited to apply for the ${job.title} role. With a background in ${chosenResume.profile.headline || 'software engineering'} and hands-on experience in ${[
        ...(chosenResume.profile.technicalSkills || []),
        ...(chosenResume.profile.programmingLanguages || []),
      ]
        .slice(0, 6)
        .join(', ')}, I look forward to contributing to your team.\n\nBest regards,\n${chosenResume.profile.fullName}\n${chosenResume.profile.email}`
    : '';

  const handleCopyNote = async () => {
    if (!introNote) return;
    await navigator.clipboard.writeText(introNote);
    setCopiedNote(true);
    setTimeout(() => setCopiedNote(false), 2000);
  };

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
              {job.companyName} · {job.location}
              {job.distanceKm != null ? ` (${job.distanceKm} km away)` : ''} · {job.workMode} ·{' '}
              {job.jobType} · {job.sector}
              {job.salaryText ? ` · ${job.salaryText}` : ''} · {job.sourceDetail || job.source}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Posted {new Date(job.publishedAt).toLocaleDateString()}
              {job.applicationDeadline ? ` · Deadline: ${job.applicationDeadline}` : ''}
              {job.isExpired ? ' · Marked Expired' : ''}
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
                <option value="Saved">Status: Saved</option>
                <option value="Interested">Status: Interested</option>
                <option value="Applied">Status: Applied</option>
                <option value="Assessment">Status: Assessment</option>
                <option value="Interview">Status: Interview</option>
                <option value="Selected">Status: Selected</option>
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
                Optimize Resume for Role
              </button>
              <button
                type="button"
                onClick={() => setShowApplyAssistant((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                {showApplyAssistant ? 'Hide Apply Assistant' : 'Apply Now (Assisted)'}
              </button>
            </div>
          </div>

          {/* Direct Job Application Assistance Drawer */}
          {showApplyAssistant && (
            <section className="bg-blue-50/60 border border-blue-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0f2547]">
                    Direct Application Assistant
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Select your resume version, review pre-filled contact details, and apply on the official posting.
                  </p>
                </div>
                {chosenResume && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCandidateProfilePdf(chosenResume.profile, chosenResume.templateId)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-white border border-slate-300 rounded-lg cursor-pointer self-start"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Selected Resume PDF
                  </button>
                )}
              </div>

              {resumes.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Choose Resume Version
                      </label>
                      <select
                        value={chosenResume?.id || ''}
                        onChange={(e) => setSelectedResumeId(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {resumes.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.fileName} (Readiness: {r.analysisScore}%)
                            {r.isActive ? ' — Active' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {chosenResume && (
                      <div className="bg-white border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
                        <p className="font-semibold text-[#0f2547] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-blue-700" />
                          Pre-filled Applicant Summary
                        </p>
                        <p className="text-slate-700">
                          <strong>Name:</strong> {chosenResume.profile.fullName || 'Not set'}
                        </p>
                        <p className="text-slate-700">
                          <strong>Email:</strong> {chosenResume.profile.email || 'Not set'}
                        </p>
                        <p className="text-slate-700">
                          <strong>Phone:</strong> {chosenResume.profile.phone || 'Not set'}
                        </p>
                        <p className="text-slate-700">
                          <strong>Location:</strong> {chosenResume.profile.location || 'Not set'}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        Copyable Application Note
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleCopyNote()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedNote ? 'Copied!' : 'Copy Note'}
                      </button>
                    </div>
                    <textarea
                      readOnly
                      rows={5}
                      value={introNote}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-700">
                  No saved resume yet. You can still apply directly on the employer site below.
                </p>
              )}

              <div className="pt-3 border-t border-blue-200 space-y-3">
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  HireMe AI 2.0 opens the official employer application form in a new tab and never submits forms without your explicit confirmation.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={safeApplyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg"
                  >
                    Step 1: Open Official Application Page
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmedSubmission}
                        onChange={(e) => setConfirmedSubmission(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                      />
                      I submitted my application on the employer site
                    </label>
                    <button
                      type="button"
                      disabled={!confirmedSubmission}
                      onClick={() => {
                        onUpdateStatus(job, 'Applied', {
                          resumeIdUsed: chosenResume?.id ?? null,
                          resumeNameUsed: chosenResume?.fileName ?? null,
                        });
                        setShowApplyAssistant(false);
                      }}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-40 cursor-pointer"
                    >
                      Step 2: Log as Applied
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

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

              {comp.recommendationReasons && comp.recommendationReasons.length > 0 && (
                <div className="pt-2 border-t border-slate-200 text-xs">
                  <p className="font-semibold text-[#0f2547] mb-1">Why This Job Matches Your Profile</p>
                  <ul className="space-y-1 text-slate-700 list-disc pl-4">
                    {comp.recommendationReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}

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
                  <p className="text-xs text-slate-600 mt-1">
                    {comp.experienceCompatibility.explanation}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Qualification ({comp.qualificationCompatibility.status})</span>
                    <span className="font-mono-num">{comp.qualificationCompatibility.score}%</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {comp.qualificationCompatibility.explanation}
                  </p>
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

              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-200">
                {comp.eligibilityDisclaimer}
              </p>
            </section>
          )}

          {/* Eligibility & Required Skills */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-display text-sm font-bold text-[#0f2547] mb-2">
                Eligibility, Education &amp; Experience
              </h4>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                Experience: {job.experienceRequired} ({job.experienceTier}) · Education:{' '}
                {job.educationRequirement}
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
