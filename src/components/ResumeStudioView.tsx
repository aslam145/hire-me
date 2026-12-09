import { useState, type ChangeEvent } from 'react';
import {
  Check,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { CandidateProfile, ResumeRecord } from '../types/hireme';

interface ResumeStudioViewProps {
  resumes: ResumeRecord[];
  activeResume: ResumeRecord | null;
  onResumesChanged: () => Promise<void>;
}

export function ResumeStudioView({
  resumes,
  activeResume,
  onResumesChanged,
}: ResumeStudioViewProps) {
  const [uploadMode, setUploadMode] = useState<'file' | 'paste'>('file');
  const [rawPasteText, setRawPasteText] = useState('');
  const [pasteName, setPasteName] = useState('My Resume.txt');
  const [uploading, setUploading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [draftProfile, setDraftProfile] = useState<CandidateProfile | null>(
    activeResume ? structuredClone(activeResume.profile) : null
  );
  const [editingResumeId, setEditingResumeId] = useState<number | null>(
    activeResume?.id ?? null
  );

  if (activeResume && editingResumeId !== activeResume.id) {
    setEditingResumeId(activeResume.id);
    setDraftProfile(structuredClone(activeResume.profile));
  } else if (!activeResume && editingResumeId !== null) {
    setEditingResumeId(null);
    setDraftProfile(null);
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      const res = await apiRequest<{ resume: ResumeRecord }>('/api/resumes/upload', {
        method: 'POST',
        body: formData,
      });
      setDraftProfile(structuredClone(res.resume.profile));
      setEditingResumeId(res.resume.id);
      setSuccessMsg(`Analyzed "${res.resume.fileName}" — Readiness Score: ${res.resume.analysisScore}%`);
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Resume upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePasteSubmit = async () => {
    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ resume: ResumeRecord }>('/api/resumes/text', {
        method: 'POST',
        body: JSON.stringify({ rawText: rawPasteText, fileName: pasteName }),
      });
      setDraftProfile(structuredClone(res.resume.profile));
      setEditingResumeId(res.resume.id);
      setRawPasteText('');
      setSuccessMsg(`Analyzed "${res.resume.fileName}" — Readiness Score: ${res.resume.analysisScore}%`);
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!activeResume || !draftProfile) return;
    setSavingProfile(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/resumes/${activeResume.id}/profile`, {
        method: 'PATCH',
        body: JSON.stringify({ profile: draftProfile }),
      });
      setSuccessMsg('Candidate profile saved and applied to job matching.');
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleActivate = async (id: number) => {
    setError(null);
    try {
      await apiRequest(`/api/resumes/${id}/activate`, { method: 'PUT' });
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to switch active resume.');
    }
  };

  const handleDelete = async (id: number) => {
    setError(null);
    try {
      await apiRequest(`/api/resumes/${id}`, { method: 'DELETE' });
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete resume.');
    }
  };

  const splitCommaList = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  return (
    <div className="space-y-8">
      {/* Upload & Analyze Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0f2547]">
              AI Resume Analyzer
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Upload a PDF or DOCX resume to extract skills, education, projects, experience, and career interests.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setUploadMode('file')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                uploadMode === 'file' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
              }`}
            >
              Upload PDF / DOCX
            </button>
            <button
              type="button"
              onClick={() => setUploadMode('paste')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                uploadMode === 'paste' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
              }`}
            >
              Paste Resume Text
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {uploadMode === 'file' ? (
          <label className="block border-2 border-dashed border-slate-300 hover:border-[#0f2547] rounded-xl p-8 text-center transition-colors cursor-pointer bg-slate-50/50">
            <input
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={handleFileChange}
              disabled={uploading}
              className="sr-only"
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 text-[#0f2547] animate-spin" />
                <p className="text-sm font-semibold text-[#0f2547]">
                  Extracting text and running AI resume analysis...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="w-8 h-8 text-[#0f2547]" />
                <p className="text-sm font-semibold text-[#0f2547]">
                  Click to upload your resume (PDF, DOCX, or TXT up to 10 MB)
                </p>
                <p className="text-xs text-slate-500">
                  Stored securely in your personal HireMe account for matching and job-specific tailoring.
                </p>
              </div>
            )}
          </label>
        ) : (
          <div className="space-y-3">
            <input
              type="text"
              value={pasteName}
              onChange={(e) => setPasteName(e.target.value)}
              placeholder="Resume label (e.g., Full Stack Resume 2026)"
              className="w-full max-w-md px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <textarea
              rows={6}
              value={rawPasteText}
              onChange={(e) => setRawPasteText(e.target.value)}
              placeholder="Paste your complete resume text here..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              onClick={handlePasteSubmit}
              disabled={uploading || rawPasteText.trim().length < 60}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f2547] hover:bg-[#173566] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
              {uploading ? 'Analyzing Resume...' : 'Analyze Pasted Resume'}
            </button>
          </div>
        )}
      </section>

      {/* Previous Resume Analyses */}
      {resumes.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0f2547]">
            Uploaded Resumes &amp; Previous Analyses ({resumes.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {resumes.map((r) => (
              <div
                key={r.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-[#0f2547] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0f2547] truncate">
                      {r.fileName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.fileType.toUpperCase()} · Readiness Score: {r.analysisScore}% ·{' '}
                      {new Date(r.createdAt).toLocaleDateString()}
                      {r.isActive ? ' · Active for matching' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!r.isActive && (
                    <button
                      type="button"
                      onClick={() => handleActivate(r.id)}
                      className="px-3 py-1.5 text-xs font-medium text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    aria-label={`Delete ${r.fileName}`}
                    className="p-1.5 text-slate-500 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Structured Editable Candidate Profile */}
      {activeResume && draftProfile && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0f2547]">
                Structured Candidate Profile
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Review and edit extracted details below. Changes immediately refine your job compatibility scores.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f2547] hover:bg-[#173566] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                value={draftProfile.fullName}
                onChange={(e) => setDraftProfile({ ...draftProfile, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Target Headline</label>
              <input
                type="text"
                value={draftProfile.headline}
                onChange={(e) => setDraftProfile({ ...draftProfile, headline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                value={draftProfile.email}
                onChange={(e) => setDraftProfile({ ...draftProfile, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
              <input
                type="text"
                value={draftProfile.location}
                onChange={(e) => setDraftProfile({ ...draftProfile, location: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Total Experience (Years)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={draftProfile.experienceYears}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, experienceYears: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftProfile.isFresher}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, isFresher: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                />
                Fresher / Entry-Level Candidate
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Professional Summary
            </label>
            <textarea
              rows={3}
              value={draftProfile.summary}
              onChange={(e) => setDraftProfile({ ...draftProfile, summary: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Technical Skills (comma-separated)
              </label>
              <input
                type="text"
                value={draftProfile.technicalSkills.join(', ')}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    technicalSkills: splitCommaList(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Programming Languages (comma-separated)
              </label>
              <input
                type="text"
                value={draftProfile.programmingLanguages.join(', ')}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    programmingLanguages: splitCommaList(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tools &amp; Frameworks (comma-separated)
              </label>
              <input
                type="text"
                value={draftProfile.toolsAndFrameworks.join(', ')}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    toolsAndFrameworks: splitCommaList(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Soft Skills (comma-separated)
              </label>
              <input
                type="text"
                value={draftProfile.softSkills.join(', ')}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    softSkills: splitCommaList(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Certifications (comma-separated)
              </label>
              <input
                type="text"
                value={draftProfile.certifications.join(', ')}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    certifications: splitCommaList(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Career Interests (comma-separated)
              </label>
              <input
                type="text"
                value={draftProfile.careerInterests.join(', ')}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    careerInterests: splitCommaList(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Education */}
          <div className="space-y-3 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-[#0f2547]">
                Education Qualifications
              </h4>
              <button
                type="button"
                onClick={() =>
                  setDraftProfile({
                    ...draftProfile,
                    education: [
                      ...draftProfile.education,
                      { degree: '', institution: '', fieldOfStudy: '', graduationYear: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Education
              </button>
            </div>
            {draftProfile.education.map((edu, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                <input
                  type="text"
                  value={edu.degree}
                  placeholder="Degree (e.g. B.Tech)"
                  onChange={(e) => {
                    const next = [...draftProfile.education];
                    next[idx] = { ...next[idx], degree: e.target.value };
                    setDraftProfile({ ...draftProfile, education: next });
                  }}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={edu.fieldOfStudy}
                  placeholder="Field of study"
                  onChange={(e) => {
                    const next = [...draftProfile.education];
                    next[idx] = { ...next[idx], fieldOfStudy: e.target.value };
                    setDraftProfile({ ...draftProfile, education: next });
                  }}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={edu.institution}
                  placeholder="Institution"
                  onChange={(e) => {
                    const next = [...draftProfile.education];
                    next[idx] = { ...next[idx], institution: e.target.value };
                    setDraftProfile({ ...draftProfile, education: next });
                  }}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={edu.graduationYear}
                    placeholder="Year"
                    onChange={(e) => {
                      const next = [...draftProfile.education];
                      next[idx] = { ...next[idx], graduationYear: e.target.value };
                      setDraftProfile({ ...draftProfile, education: next });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = draftProfile.education.filter((_, i) => i !== idx);
                      setDraftProfile({ ...draftProfile, education: next });
                    }}
                    aria-label="Remove education entry"
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Strengths & Missing Skills Insights */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
            <div>
              <h4 className="font-display text-sm font-bold text-[#0f2547] mb-2">
                Identified Strengths
              </h4>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {draftProfile.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-[#0f2547] mb-2">
                Skills &amp; Gaps to Address
              </h4>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {draftProfile.missingSkills.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
