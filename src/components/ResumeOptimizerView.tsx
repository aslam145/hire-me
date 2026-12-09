import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadTailoredResumePdf } from '../lib/pdfExport';
import type {
  MatchedJob,
  ResumeOptimizationResult,
  ResumeRecord,
  SuggestionItem,
  TailoredResumeDraft,
} from '../types/hireme';

interface OptimizationRecordResponse {
  id: number;
  resumeId: number;
  externalJobId: string;
  jobTitle: string;
  companyName: string;
  optimizationData: ResumeOptimizationResult;
  tailoredResumeDraft: TailoredResumeDraft | null;
}

interface ResumeOptimizerViewProps {
  activeResume: ResumeRecord | null;
  jobs: MatchedJob[];
  selectedJob: MatchedJob | null;
  onSelectJob: (job: MatchedJob) => void;
  onGoToResumeUpload: () => void;
}

export function ResumeOptimizerView({
  activeResume,
  jobs,
  selectedJob,
  onSelectJob,
  onGoToResumeUpload,
}: ResumeOptimizerViewProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [optimization, setOptimization] = useState<ResumeOptimizationResult | null>(null);
  const [draft, setDraft] = useState<TailoredResumeDraft | null>(null);
  const [editingSugId, setEditingSugId] = useState<string | null>(null);
  const [editSugText, setEditSugText] = useState('');

  const targetJob = selectedJob || jobs[0] || null;

  const runAnalysis = async (job: MatchedJob, forceRegenerate = false) => {
    if (!activeResume) return;
    setLoading(true);
    setError(null);
    setSaveNotice(null);
    try {
      const res = await apiRequest<{ optimization: OptimizationRecordResponse }>(
        '/api/optimizer/analyze',
        {
          method: 'POST',
          body: JSON.stringify({ job, forceRegenerate }),
        }
      );
      setOptimization(res.optimization.optimizationData);
      if (res.optimization.tailoredResumeDraft) {
        setDraft(res.optimization.tailoredResumeDraft);
      } else {
        setDraft({
          fullName: activeResume.profile.fullName,
          email: activeResume.profile.email,
          phone: activeResume.profile.phone,
          location: activeResume.profile.location,
          headline: activeResume.profile.headline,
          summary:
            res.optimization.optimizationData.summaryComparison.suggested ||
            activeResume.profile.summary,
          highlightedSkills: res.optimization.optimizationData.skillsToHighlight,
          experience: activeResume.profile.experience,
          projects: activeResume.profile.projects,
          education: activeResume.profile.education,
          certifications: activeResume.profile.certifications,
        });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to analyze resume for this job.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeResume && targetJob) {
      void runAnalysis(targetJob, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeResume?.id, targetJob?.id]);

  const applySuggestionStatus = (
    sug: SuggestionItem,
    status: 'accepted' | 'rejected',
    customText?: string
  ) => {
    if (!optimization || !draft) return;
    const textToApply = customText ?? sug.editedContent ?? sug.suggestedContent;

    const updatedSuggestions = optimization.suggestions.map((item) =>
      item.id === sug.id
        ? { ...item, status, editedContent: customText ?? item.editedContent }
        : item
    );
    setOptimization({ ...optimization, suggestions: updatedSuggestions });

    if (status === 'accepted') {
      if (sug.category === 'summary') {
        setDraft({ ...draft, summary: textToApply });
      } else if (sug.category === 'project') {
        const updatedProjects = draft.projects.map((p) =>
          sug.title.toLowerCase().includes(p.name.toLowerCase()) ||
          sug.originalContent === p.description
            ? { ...p, description: textToApply }
            : p
        );
        setDraft({ ...draft, projects: updatedProjects });
      }
    } else if (status === 'rejected' && sug.originalContent) {
      if (sug.category === 'summary') {
        setDraft({ ...draft, summary: sug.originalContent });
      }
    }
  };

  const handleSaveTailored = async () => {
    if (!activeResume || !targetJob || !optimization || !draft) return;
    setSaving(true);
    setError(null);
    setSaveNotice(null);
    try {
      await apiRequest('/api/optimizer/save', {
        method: 'PUT',
        body: JSON.stringify({
          resumeId: activeResume.id,
          externalJobId: targetJob.id,
          jobTitle: targetJob.title,
          companyName: targetJob.companyName,
          optimizationData: optimization,
          tailoredResumeDraft: draft,
        }),
      });
      setSaveNotice('Tailored resume saved to your account.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save tailored resume.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeResume) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0f2547]">
          AI Resume Optimizer
        </h2>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Upload and analyze your resume first so HireMe can compare your background against specific job descriptions and generate truthful tailoring suggestions.
        </p>
        <button
          type="button"
          onClick={onGoToResumeUpload}
          className="px-5 py-2.5 bg-[#0f2547] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          Go to Resume Analyzer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Job Selector & Export Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 flex-1 min-w-0">
          <label htmlFor="optimizer-job-select" className="block text-xs font-semibold text-slate-500">
            Target Job Opening
          </label>
          <select
            id="optimizer-job-select"
            value={targetJob?.id || ''}
            onChange={(e) => {
              const found = jobs.find((j) => j.id === e.target.value);
              if (found) onSelectJob(found);
            }}
            className="w-full max-w-2xl px-3.5 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-[#0f2547]"
          >
            {jobs.slice(0, 60).map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.companyName}
                {j.compatibility ? ` (${j.compatibility.overallScore}%)` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {targetJob && (
            <button
              type="button"
              onClick={() => void runAnalysis(targetJob, true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Re-Analyze
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveTailored}
            disabled={saving || !draft}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0f2547] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Draft
          </button>
          <button
            type="button"
            onClick={() =>
              draft && downloadTailoredResumePdf(draft, targetJob?.title, targetJob?.companyName)
            }
            disabled={!draft}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF Resume
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}
      {saveNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 text-sm flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{saveNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#0f2547] animate-spin mx-auto" />
          <p className="text-sm font-semibold text-[#0f2547]">
            Comparing your resume against {targetJob?.title} at {targetJob?.companyName}...
          </p>
          <p className="text-xs text-slate-500">
            Identifying missing keywords, ATS alignment, and truthful phrasing improvements.
          </p>
        </div>
      ) : optimization && draft ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Recommendations, Comparisons & Interactive Accept/Reject */}
          <div className="lg:col-span-7 space-y-6">
            {/* Keyword & Skill Highlights */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0f2547] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  Keyword &amp; ATS Gap Analysis
                </h3>
                <span className="font-mono-num text-xs font-semibold text-emerald-700">
                  +{optimization.projectedMatchIncrease}% projected alignment
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div>
                  <p className="text-xs font-semibold text-amber-700 mb-1.5">
                    Missing Keywords from Job Description
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {optimization.missingKeywords.join(' · ') || 'No major missing keywords'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-emerald-700 mb-1.5">
                    Verified Skills to Highlight
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {optimization.skillsToHighlight.join(' · ') || 'Core technical stack'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
                <div>
                  <p className="font-semibold text-[#0f2547] mb-1.5">
                    Certifications / Skills to Learn
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {optimization.recommendedCertificationsOrSkills.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-[#0f2547] mb-1.5">ATS Compatibility</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {optimization.atsCompatibilityTips.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-[#0f2547] mb-1.5">Grammar &amp; Formatting</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {optimization.grammarAndFormattingTips.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Original vs Suggested Summary Comparison */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#0f2547]">
                  Professional Summary Comparison
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      summary: optimization.summaryComparison.suggested,
                    })
                  }
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Apply Suggested Summary
                </button>
              </div>
              <p className="text-xs text-slate-500">{optimization.summaryComparison.rationale}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">Original Content</p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {optimization.summaryComparison.original || 'No summary on original resume.'}
                  </p>
                </div>
                <div className="p-3.5 bg-blue-50/50 border border-blue-200 rounded-lg">
                  <p className="text-xs font-semibold text-blue-800 mb-1.5">Suggested Truthful Version</p>
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {optimization.summaryComparison.suggested}
                  </p>
                </div>
              </div>
            </section>

            {/* Interactive Suggestions: Accept / Reject / Edit */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0f2547]">
                Actionable Resume Improvements
              </h3>
              <div className="divide-y divide-slate-200">
                {optimization.suggestions.map((sug) => {
                  const isEditing = editingSugId === sug.id;
                  return (
                    <div key={sug.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#0f2547]">{sug.title}</p>
                          <p className="text-xs text-slate-500">
                            {sug.category.toUpperCase()} · Status: {sug.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => applySuggestionStatus(sug, 'accepted')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                              sug.status === 'accepted'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => applySuggestionStatus(sug, 'rejected')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                              sug.status === 'rejected'
                                ? 'bg-red-600 text-white'
                                : 'bg-red-50 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSugId(isEditing ? null : sug.id);
                              setEditSugText(sug.editedContent ?? sug.suggestedContent);
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                          >
                            {isEditing ? 'Cancel' : 'Edit'}
                          </button>
                        </div>
                      </div>

                      {sug.originalContent && (
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold">Original: </span>
                          {sug.originalContent}
                        </p>
                      )}

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={3}
                            value={editSugText}
                            onChange={(e) => setEditSugText(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              applySuggestionStatus(sug, 'accepted', editSugText);
                              setEditingSugId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] rounded-md cursor-pointer"
                          >
                            Save &amp; Accept Edit
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3">
                          {sug.editedContent ?? sug.suggestedContent}
                        </p>
                      )}
                      <p className="text-xs text-slate-500">{sug.rationale}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Live Tailored Resume Editor & PDF Preview */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 sticky top-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0f2547]">
                    Job-Specific Resume Editor
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tailored for {targetJob?.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadTailoredResumePdf(draft, targetJob?.title, targetJob?.companyName)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0f2547] text-white rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Resume Headline
                  </label>
                  <input
                    type="text"
                    value={draft.headline}
                    onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tailored Professional Summary
                  </label>
                  <textarea
                    rows={5}
                    value={draft.summary}
                    onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Highlighted Verified Skills (comma-separated)
                  </label>
                  <textarea
                    rows={2}
                    value={draft.highlightedSkills.join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        highlightedSkills: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                {draft.projects.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-600">
                      Tailored Project Descriptions
                    </p>
                    {draft.projects.slice(0, 3).map((proj, idx) => (
                      <div key={idx} className="space-y-1">
                        <p className="text-xs font-semibold text-[#0f2547]">{proj.name}</p>
                        <textarea
                          rows={2}
                          value={proj.description}
                          onChange={(e) => {
                            const next = [...draft.projects];
                            next[idx] = { ...next[idx], description: e.target.value };
                            setDraft({ ...draft, projects: next });
                          }}
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
