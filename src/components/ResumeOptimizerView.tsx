import { useEffect, useState } from 'react';
import {
  Check,
  Columns,
  Download,
  FileText,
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
  ResumeTemplateId,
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
  resumes: ResumeRecord[];
  activeResume: ResumeRecord | null;
  jobs: MatchedJob[];
  selectedJob: MatchedJob | null;
  onSelectJob: (job: MatchedJob) => void;
  onGoToResumeUpload: () => void;
}

export function ResumeOptimizerView({
  resumes,
  activeResume,
  jobs,
  selectedJob,
  onSelectJob,
  onGoToResumeUpload,
}: ResumeOptimizerViewProps) {
  const [selectedResumeId, setSelectedResumeId] = useState<number>(
    activeResume?.id || resumes[0]?.id || 0
  );
  const [targetMode, setTargetMode] = useState<'live' | 'custom'>('live');
  const [customTitle, setCustomTitle] = useState('');
  const [customCompany, setCustomCompany] = useState('');
  const [customJD, setCustomJD] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [optimization, setOptimization] = useState<ResumeOptimizationResult | null>(null);
  const [draft, setDraft] = useState<TailoredResumeDraft | null>(null);
  const [activeExternalId, setActiveExternalId] = useState<string>('');
  const [activeTargetTitle, setActiveTargetTitle] = useState<string>('');
  const [activeTargetCompany, setActiveTargetCompany] = useState<string>('');

  const [editingSugId, setEditingSugId] = useState<string | null>(null);
  const [editSugText, setEditSugText] = useState('');
  const [showCompareView, setShowCompareView] = useState(false);

  const chosenResume =
    resumes.find((r) => r.id === selectedResumeId) || activeResume || resumes[0] || null;
  const targetJob = selectedJob || jobs[0] || null;

  useEffect(() => {
    if (activeResume && !selectedResumeId) {
      setSelectedResumeId(activeResume.id);
    }
  }, [activeResume, selectedResumeId]);

  const applyRecordResponse = (res: OptimizationRecordResponse, fallbackResume: ResumeRecord) => {
    setOptimization(res.optimizationData);
    setActiveExternalId(res.externalJobId);
    setActiveTargetTitle(res.jobTitle);
    setActiveTargetCompany(res.companyName);

    if (res.tailoredResumeDraft) {
      setDraft({
        ...res.tailoredResumeDraft,
        templateId: res.tailoredResumeDraft.templateId || (fallbackResume.templateId as ResumeTemplateId) || 'executive',
      });
    } else {
      setDraft({
        templateId: (fallbackResume.templateId as ResumeTemplateId) || 'executive',
        fullName: fallbackResume.profile.fullName,
        email: fallbackResume.profile.email,
        phone: fallbackResume.profile.phone,
        location: fallbackResume.profile.location,
        headline: fallbackResume.profile.headline,
        summary:
          res.optimizationData.summaryComparison.suggested || fallbackResume.profile.summary,
        highlightedSkills: res.optimizationData.skillsToHighlight,
        experience: fallbackResume.profile.experience,
        internships: fallbackResume.profile.internships,
        projects: fallbackResume.profile.projects,
        education: fallbackResume.profile.education,
        certifications: fallbackResume.profile.certifications,
        achievements: fallbackResume.profile.achievements,
        languages: fallbackResume.profile.languages,
        customSections: fallbackResume.profile.customSections,
      });
    }
  };

  const runLiveJobAnalysis = async (job: MatchedJob, forceRegenerate = false) => {
    if (!chosenResume) return;
    setLoading(true);
    setError(null);
    setSaveNotice(null);
    try {
      const res = await apiRequest<{ optimization: OptimizationRecordResponse }>(
        '/api/optimizer/analyze',
        {
          method: 'POST',
          body: JSON.stringify({
            resumeId: chosenResume.id,
            job,
            forceRegenerate,
          }),
        }
      );
      applyRecordResponse(res.optimization, chosenResume);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to analyze resume for this job.');
    } finally {
      setLoading(false);
    }
  };

  const runCustomJdAnalysis = async (forceRegenerate = true) => {
    if (!chosenResume) return;
    if (customJD.trim().length < 40) {
      setError('Please paste at least 40 characters of the target job description.');
      return;
    }
    setLoading(true);
    setError(null);
    setSaveNotice(null);
    try {
      const res = await apiRequest<{ optimization: OptimizationRecordResponse }>(
        '/api/optimizer/analyze',
        {
          method: 'POST',
          body: JSON.stringify({
            resumeId: chosenResume.id,
            customJobTitle: customTitle.trim() || 'Target Role',
            customCompanyName: customCompany.trim() || 'Target Company',
            customJobDescription: customJD.trim(),
            forceRegenerate,
          }),
        }
      );
      applyRecordResponse(res.optimization, chosenResume);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to optimize against custom JD.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (targetMode === 'live' && chosenResume && targetJob) {
      void runLiveJobAnalysis(targetJob, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenResume?.id, targetJob?.id, targetMode]);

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
    if (!chosenResume || !activeExternalId || !optimization || !draft) return;
    setSaving(true);
    setError(null);
    setSaveNotice(null);
    try {
      await apiRequest('/api/optimizer/save', {
        method: 'PUT',
        body: JSON.stringify({
          resumeId: chosenResume.id,
          externalJobId: activeExternalId,
          jobTitle: activeTargetTitle || targetJob?.title || 'Target Role',
          companyName: activeTargetCompany || targetJob?.companyName || 'Company',
          optimizationData: optimization,
          tailoredResumeDraft: draft,
        }),
      });
      setSaveNotice('Tailored resume saved to your history.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save tailored resume.');
    } finally {
      setSaving(false);
    }
  };

  if (!chosenResume) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0f2547]">
          AI Resume Optimizer
        </h2>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Build or upload a resume first so HireMe can compare your background against live jobs or custom job descriptions and generate truthful improvements.
        </p>
        <button
          type="button"
          onClick={onGoToResumeUpload}
          className="px-5 py-2.5 bg-[#0f2547] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          Go to Resume Studio
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Resume Selector + Target Mode (Live Job or Custom JD) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div>
              <label
                htmlFor="optimizer-resume-select"
                className="block text-xs font-semibold text-slate-500 mb-1"
              >
                Resume Version to Optimize
              </label>
              <select
                id="optimizer-resume-select"
                value={chosenResume.id}
                onChange={(e) => setSelectedResumeId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-[#0f2547]"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName} ({r.analysisScore}%)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-500 mb-1">
                Target Source Mode
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTargetMode('live')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    targetMode === 'live' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Select Live Job
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('custom')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    targetMode === 'custom' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Paste Custom Job Description
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {draft && (
              <button
                type="button"
                onClick={() => setShowCompareView((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Columns className="w-3.5 h-3.5" />
                {showCompareView ? 'Editor View' : 'Compare Original vs Improved'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSaveTailored()}
              disabled={saving || !draft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0f2547] border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Draft
            </button>
            <button
              type="button"
              onClick={() =>
                draft &&
                downloadTailoredResumePdf(draft, activeTargetTitle, activeTargetCompany)
              }
              disabled={!draft}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Tailored PDF
            </button>
          </div>
        </div>

        {targetMode === 'live' ? (
          <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
            <select
              aria-label="Target live job opening"
              value={targetJob?.id || ''}
              onChange={(e) => {
                const found = jobs.find((j) => j.id === e.target.value);
                if (found) onSelectJob(found);
              }}
              className="flex-1 px-3.5 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-[#0f2547]"
            >
              {jobs.slice(0, 60).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.companyName}
                  {j.compatibility ? ` (${j.compatibility.overallScore}%)` : ''}
                </option>
              ))}
            </select>
            {targetJob && (
              <button
                type="button"
                onClick={() => void runLiveJobAnalysis(targetJob, true)}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Re-Analyze Role
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Target Job Title (e.g., Data Analyst)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                placeholder="Company Name (e.g., Infosys, Stripe)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <textarea
              rows={4}
              value={customJD}
              onChange={(e) => setCustomJD(e.target.value)}
              placeholder="Paste any job description text from LinkedIn, Naukri, Indeed, or a company careers page..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => void runCustomJdAnalysis(true)}
              disabled={loading || customJD.trim().length < 40}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Analyze Against Custom Job Description
            </button>
          </div>
        )}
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
            Evaluating keyword alignment, grammar, action verbs, and ATS fit...
          </p>
        </div>
      ) : optimization && draft ? (
        showCompareView ? (
          /* Side-by-Side Original vs Improved Resume Comparison */
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0f2547]">
                  Original vs Improved Resume Comparison
                </h3>
                <p className="text-xs text-slate-500">
                  Target: {activeTargetTitle} — {activeTargetCompany} · Review every change before exporting
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareView(false)}
                className="px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 rounded-lg cursor-pointer"
              >
                Back to Recommendations
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="border border-slate-200 rounded-xl p-5 bg-slate-50 space-y-4">
                <p className="font-display text-sm font-bold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4" />
                  Original Resume ({chosenResume.fileName})
                </p>
                <div>
                  <p className="font-semibold text-slate-500 mb-1">Headline</p>
                  <p className="text-slate-700">{chosenResume.profile.headline || '—'}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 mb-1">Professional Summary</p>
                  <p className="text-slate-700 leading-relaxed">
                    {chosenResume.profile.summary || 'No summary on original resume.'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 mb-1">Technical Skills</p>
                  <p className="text-slate-700">
                    {chosenResume.profile.technicalSkills.join(' · ') || '—'}
                  </p>
                </div>
                {chosenResume.profile.projects.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold text-slate-500">Projects</p>
                    {chosenResume.profile.projects.map((p, i) => (
                      <div key={i}>
                        <p className="font-semibold text-slate-800">{p.name}</p>
                        <p className="text-slate-600">{p.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-blue-200 rounded-xl p-5 bg-blue-50/40 space-y-4">
                <p className="font-display text-sm font-bold text-[#0f2547] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  Improved Tailored Version (Editable Draft)
                </p>
                <div>
                  <p className="font-semibold text-blue-800 mb-1">Headline</p>
                  <p className="text-slate-900 font-medium">{draft.headline || '—'}</p>
                </div>
                <div>
                  <p className="font-semibold text-blue-800 mb-1">Professional Summary</p>
                  <p className="text-slate-800 leading-relaxed">{draft.summary || '—'}</p>
                </div>
                <div>
                  <p className="font-semibold text-blue-800 mb-1">Highlighted Skills</p>
                  <p className="text-slate-800">{draft.highlightedSkills.join(' · ') || '—'}</p>
                </div>
                {draft.projects.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold text-blue-800">Tailored Projects</p>
                    {draft.projects.map((p, i) => (
                      <div key={i}>
                        <p className="font-semibold text-[#0f2547]">{p.name}</p>
                        <p className="text-slate-800">{p.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Diagnostics, Comparisons & Interactive Suggestions */}
            <div className="lg:col-span-7 space-y-6">
              {/* Relevance Score + Keywords + Grammar & Action Verbs */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0f2547] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-700" />
                      Relevance, Keyword &amp; Grammar Diagnostics
                    </h3>
                    <p className="text-xs text-slate-500">
                      Target: {activeTargetTitle} — {activeTargetCompany}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-display text-xl font-bold text-[#0f2547] tabular-nums">
                      {optimization.relevanceScore}% Relevance
                    </span>
                    <p className="font-mono-num text-xs font-semibold text-emerald-700">
                      +{optimization.projectedMatchIncrease}% projected lift
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                  <div>
                    <p className="text-xs font-semibold text-amber-700 mb-1.5">
                      Missing Skills &amp; Keywords from JD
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
                      Grammar &amp; Spelling Review
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {(optimization.grammarAndSpellingIssues.length > 0
                        ? optimization.grammarAndSpellingIssues
                        : optimization.grammarAndFormattingTips
                      ).map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0f2547] mb-1.5">Stronger Action Verbs</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {optimization.actionVerbSuggestions.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0f2547] mb-1.5">ATS Compatibility Tips</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {optimization.atsCompatibilityTips.map((item, i) => (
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
                    <p className="text-xs font-semibold text-slate-500 mb-1.5">Original Summary</p>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {optimization.summaryComparison.original || 'No summary on original resume.'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-blue-50/50 border border-blue-200 rounded-lg">
                    <p className="text-xs font-semibold text-blue-800 mb-1.5">
                      Suggested Truthful Rewrite
                    </p>
                    <p className="text-xs text-slate-800 leading-relaxed">
                      {optimization.summaryComparison.suggested}
                    </p>
                  </div>
                </div>
              </section>

              {/* Experience Comparisons */}
              {optimization.experienceComparisons.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-[#0f2547]">
                    Experience Bullet Improvements
                  </h3>
                  <div className="space-y-4">
                    {optimization.experienceComparisons.map((ec, idx) => (
                      <div key={idx} className="border border-slate-200 rounded-lg p-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0f2547]">
                            {ec.roleTitle} — {ec.company}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextExp = draft.experience.map((e) =>
                                e.role.toLowerCase() === ec.roleTitle.toLowerCase() &&
                                e.company.toLowerCase() === ec.company.toLowerCase()
                                  ? { ...e, highlights: [ec.suggested, ...(e.highlights || []).slice(1)] }
                                  : e
                              );
                              setDraft({ ...draft, experience: nextExp });
                            }}
                            className="font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            Apply Rewrite
                          </button>
                        </div>
                        <p className="text-slate-500">Original: {ec.original}</p>
                        <p className="text-slate-800 bg-blue-50/40 p-2.5 rounded border border-blue-100">
                          Improved: {ec.suggested}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Interactive Suggestions: Accept / Reject / Edit */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#0f2547]">
                  Review &amp; Approve Individual Improvements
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

            {/* Right Column: Live Tailored Resume Editor & Template PDF Export */}
            <div className="lg:col-span-5 space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 sticky top-20">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0f2547]">
                      Tailored Resume Editor
                    </h3>
                    <p className="text-xs text-slate-500">
                      For {activeTargetTitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTailoredResumePdf(draft, activeTargetTitle, activeTargetCompany)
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
                      PDF Template
                    </label>
                    <select
                      value={draft.templateId || 'executive'}
                      onChange={(e) =>
                        setDraft({ ...draft, templateId: e.target.value as ResumeTemplateId })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="executive">Executive Navy</option>
                      <option value="modern">Modern Clean</option>
                      <option value="ats_classic">ATS Classic</option>
                    </select>
                  </div>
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
                      {draft.projects.slice(0, 4).map((proj, idx) => (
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
        )
      ) : null}
    </div>
  );
}
