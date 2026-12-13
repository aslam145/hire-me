import { useState, type ChangeEvent } from 'react';
import {
  Check,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadCandidateProfilePdf } from '../lib/pdfExport';
import type {
  CandidateProfile,
  CustomResumeSection,
  ResumeRecord,
  ResumeTemplateId,
} from '../types/hireme';

interface ResumeStudioViewProps {
  resumes: ResumeRecord[];
  activeResume: ResumeRecord | null;
  onResumesChanged: () => Promise<void>;
}

const TEMPLATE_OPTIONS: Array<{ id: ResumeTemplateId; name: string; desc: string }> = [
  { id: 'executive', name: 'Executive Navy', desc: 'Clean corporate header & navy dividers' },
  { id: 'modern', name: 'Modern Clean', desc: 'Sharp blue accents & spacious readability' },
  { id: 'ats_classic', name: 'ATS Classic', desc: 'Traditional serif centered format' },
];

function normalizeProfileDefaults(profile: CandidateProfile): CandidateProfile {
  return {
    ...profile,
    education: profile.education || [],
    technicalSkills: profile.technicalSkills || [],
    softSkills: profile.softSkills || [],
    programmingLanguages: profile.programmingLanguages || [],
    toolsAndFrameworks: profile.toolsAndFrameworks || [],
    certifications: profile.certifications || [],
    projects: profile.projects || [],
    experience: profile.experience || [],
    internships: profile.internships || [],
    achievements: profile.achievements || [],
    languages: profile.languages || [],
    customSections: profile.customSections || [],
    careerInterests: profile.careerInterests || [],
    strengths: profile.strengths || [],
    missingSkills: profile.missingSkills || [],
    recommendedRoles: profile.recommendedRoles || [],
  };
}

export function ResumeStudioView({
  resumes,
  activeResume,
  onResumesChanged,
}: ResumeStudioViewProps) {
  const [creationMode, setCreationMode] = useState<'scratch' | 'file' | 'paste'>('file');
  const [newResumeTitle, setNewResumeTitle] = useState('My Custom Resume');
  const [newResumeTemplate, setNewResumeTemplate] = useState<ResumeTemplateId>('executive');

  const [rawPasteText, setRawPasteText] = useState('');
  const [pasteName, setPasteName] = useState('My Resume.txt');
  const [uploading, setUploading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editingResumeId, setEditingResumeId] = useState<number | null>(activeResume?.id ?? null);
  const [draftProfile, setDraftProfile] = useState<CandidateProfile | null>(
    activeResume ? normalizeProfileDefaults(structuredClone(activeResume.profile)) : null
  );
  const [draftFileName, setDraftFileName] = useState<string>(activeResume?.fileName || '');
  const [draftTemplateId, setDraftTemplateId] = useState<ResumeTemplateId>(
    (activeResume?.templateId as ResumeTemplateId) || 'executive'
  );
  const [newCustomSectionTitle, setNewCustomSectionTitle] = useState('');

  if (activeResume && editingResumeId !== activeResume.id) {
    setEditingResumeId(activeResume.id);
    setDraftProfile(normalizeProfileDefaults(structuredClone(activeResume.profile)));
    setDraftFileName(activeResume.fileName);
    setDraftTemplateId((activeResume.templateId as ResumeTemplateId) || 'executive');
  } else if (!activeResume && editingResumeId !== null) {
    setEditingResumeId(null);
    setDraftProfile(null);
    setDraftFileName('');
  }

  const handleCreateBlank = async () => {
    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ resume: ResumeRecord }>('/api/resumes/blank', {
        method: 'POST',
        body: JSON.stringify({
          title: newResumeTitle.trim() || 'Custom Resume',
          templateId: newResumeTemplate,
        }),
      });
      setDraftProfile(normalizeProfileDefaults(structuredClone(res.resume.profile)));
      setEditingResumeId(res.resume.id);
      setDraftFileName(res.resume.fileName);
      setDraftTemplateId((res.resume.templateId as ResumeTemplateId) || 'executive');
      setSuccessMsg(`Created blank resume "${res.resume.fileName}". Edit all sections below.`);
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create resume.');
    } finally {
      setUploading(false);
    }
  };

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
      setDraftProfile(normalizeProfileDefaults(structuredClone(res.resume.profile)));
      setEditingResumeId(res.resume.id);
      setDraftFileName(res.resume.fileName);
      setDraftTemplateId((res.resume.templateId as ResumeTemplateId) || 'executive');
      setSuccessMsg(
        `Analyzed "${res.resume.fileName}" — Readiness Score: ${res.resume.analysisScore}%`
      );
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
      setDraftProfile(normalizeProfileDefaults(structuredClone(res.resume.profile)));
      setEditingResumeId(res.resume.id);
      setDraftFileName(res.resume.fileName);
      setRawPasteText('');
      setSuccessMsg(
        `Analyzed "${res.resume.fileName}" — Readiness Score: ${res.resume.analysisScore}%`
      );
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
        body: JSON.stringify({
          profile: draftProfile,
          templateId: draftTemplateId,
          fileName: draftFileName.trim() || activeResume.fileName,
        }),
      });
      setSuccessMsg('Resume saved and synced with live job matching.');
      await onResumesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save resume.');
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

  const splitLines = (val: string) =>
    val
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  const addCustomSection = () => {
    if (!draftProfile || !newCustomSectionTitle.trim()) return;
    const nextSec: CustomResumeSection = {
      id: `sec-${Date.now()}`,
      title: newCustomSectionTitle.trim(),
      items: [''],
    };
    setDraftProfile({
      ...draftProfile,
      customSections: [...draftProfile.customSections, nextSec],
    });
    setNewCustomSectionTitle('');
  };

  return (
    <div className="space-y-8">
      {/* Create / Upload / Paste Resume Studio Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0f2547]">
              Resume Builder &amp; AI Analyzer
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Build a fresh ATS resume from scratch or upload a PDF/DOCX/TXT resume to auto-extract and edit all 11+ sections.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setCreationMode('scratch')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                creationMode === 'scratch' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
              }`}
            >
              Create from Scratch
            </button>
            <button
              type="button"
              onClick={() => setCreationMode('file')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                creationMode === 'file' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
              }`}
            >
              Upload PDF / DOCX
            </button>
            <button
              type="button"
              onClick={() => setCreationMode('paste')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                creationMode === 'paste' ? 'bg-white text-[#0f2547] shadow-sm' : 'text-slate-600'
              }`}
            >
              Paste Text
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

        {creationMode === 'scratch' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end bg-slate-50 border border-slate-200 rounded-xl p-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Resume Version Name
              </label>
              <input
                type="text"
                value={newResumeTitle}
                onChange={(e) => setNewResumeTitle(e.target.value)}
                placeholder="e.g., Data Analyst Resume 2026"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ATS-Friendly Template
              </label>
              <select
                value={newResumeTemplate}
                onChange={(e) => setNewResumeTemplate(e.target.value as ResumeTemplateId)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {TEMPLATE_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.desc}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleCreateBlank()}
              disabled={uploading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0f2547] hover:bg-[#173566] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4" />}
              Create Blank Resume
            </button>
          </div>
        ) : creationMode === 'file' ? (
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
                  Saves as a version in your HireMe account with full editable sections &amp; live preview.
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
              onClick={() => void handlePasteSubmit()}
              disabled={uploading || rawPasteText.trim().length < 60}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0f2547] hover:bg-[#173566] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
              {uploading ? 'Analyzing Resume...' : 'Analyze Pasted Resume'}
            </button>
          </div>
        )}
      </section>

      {/* Saved Resume Versions */}
      {resumes.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0f2547]">
            Saved Resume Versions ({resumes.length})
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
                    <p className="text-sm font-semibold text-[#0f2547] truncate">{r.fileName}</p>
                    <p className="text-xs text-slate-500">
                      {r.fileType.toUpperCase()} · Template: {r.templateId || 'executive'} ·
                      Completion Score: {r.analysisScore}% ·{' '}
                      {new Date(r.createdAt).toLocaleDateString()}
                      {r.isActive ? ' · Active Version' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!r.isActive && (
                    <button
                      type="button"
                      onClick={() => void handleActivate(r.id)}
                      className="px-3 py-1.5 text-xs font-medium text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                    >
                      Edit &amp; Set Active
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadCandidateProfilePdf(
                        normalizeProfileDefaults(r.profile),
                        (r.templateId as ResumeTemplateId) || 'executive'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(r.id)}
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

      {/* Full Resume Editor & Live ATS Preview */}
      {activeResume && draftProfile && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Editor Column */}
          <section
            className={`${showLivePreview ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white border border-slate-200 rounded-xl p-6 space-y-6`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0f2547]">
                  Full Resume Editor (11 Sections + Custom)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Edit every section, choose an ATS template, preview live, and export to PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLivePreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showLivePreview ? 'Hide Preview' : 'Show Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadCandidateProfilePdf(draftProfile, draftTemplateId)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0f2547] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveProfile()}
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0f2547] hover:bg-[#173566] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {savingProfile ? 'Saving...' : 'Save Resume'}
                </button>
              </div>
            </div>

            {/* Version Name & Template Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Resume Version Name
                </label>
                <input
                  type="text"
                  value={draftFileName}
                  onChange={(e) => setDraftFileName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ATS Template Style
                </label>
                <select
                  value={draftTemplateId}
                  onChange={(e) => setDraftTemplateId(e.target.value as ResumeTemplateId)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {TEMPLATE_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 1. Personal Info */}
            <div className="space-y-3">
              <h4 className="font-display text-sm font-bold text-[#0f2547]">
                1. Personal Information
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={draftProfile.fullName}
                  onChange={(e) => setDraftProfile({ ...draftProfile, fullName: e.target.value })}
                  placeholder="Full Name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={draftProfile.headline}
                  onChange={(e) => setDraftProfile({ ...draftProfile, headline: e.target.value })}
                  placeholder="Target Headline"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="email"
                  value={draftProfile.email}
                  onChange={(e) => setDraftProfile({ ...draftProfile, email: e.target.value })}
                  placeholder="Email Address"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={draftProfile.phone}
                  onChange={(e) => setDraftProfile({ ...draftProfile, phone: e.target.value })}
                  placeholder="Phone Number"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={draftProfile.location}
                  onChange={(e) => setDraftProfile({ ...draftProfile, location: e.target.value })}
                  placeholder="City, State, Country"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={draftProfile.experienceYears}
                    onChange={(e) =>
                      setDraftProfile({ ...draftProfile, experienceYears: Number(e.target.value) || 0 })
                    }
                    placeholder="Years exp"
                    className="w-28 px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProfile.isFresher}
                      onChange={(e) =>
                        setDraftProfile({ ...draftProfile, isFresher: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                    />
                    Fresher / Entry-Level
                  </label>
                </div>
              </div>
            </div>

            {/* 2. Professional Summary */}
            <div>
              <h4 className="font-display text-sm font-bold text-[#0f2547] mb-1.5">
                2. Professional Summary
              </h4>
              <textarea
                rows={3}
                value={draftProfile.summary}
                onChange={(e) => setDraftProfile({ ...draftProfile, summary: e.target.value })}
                placeholder="Write a concise summary highlighting your background, technical stack, and goals..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {/* 3 & 4. Skills, Languages, Certifications */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  3. Technical Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftProfile.technicalSkills.join(', ')}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, technicalSkills: splitCommaList(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Programming Languages &amp; Tools (comma-separated)
                </label>
                <input
                  type="text"
                  value={[...draftProfile.programmingLanguages, ...draftProfile.toolsAndFrameworks].join(', ')}
                  onChange={(e) =>
                    setDraftProfile({
                      ...draftProfile,
                      programmingLanguages: splitCommaList(e.target.value),
                      toolsAndFrameworks: [],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  4. Soft Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftProfile.softSkills.join(', ')}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, softSkills: splitCommaList(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  5. Certifications (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftProfile.certifications.join(', ')}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, certifications: splitCommaList(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  6. Spoken / Written Languages (comma-separated)
                </label>
                <input
                  type="text"
                  value={draftProfile.languages.join(', ')}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, languages: splitCommaList(e.target.value) })
                  }
                  placeholder="English, Hindi, Telugu"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Career Interests / Target Roles
                </label>
                <input
                  type="text"
                  value={draftProfile.careerInterests.join(', ')}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, careerInterests: splitCommaList(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* 7. Work Experience */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-[#0f2547]">
                  7. Work Experience
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraftProfile({
                      ...draftProfile,
                      experience: [
                        ...draftProfile.experience,
                        { role: '', company: '', duration: '', isInternship: false, location: '', highlights: [] },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Work Experience
                </button>
              </div>
              {draftProfile.experience.map((exp, idx) => (
                <div key={idx} className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={exp.role}
                      placeholder="Role / Title"
                      onChange={(e) => {
                        const next = [...draftProfile.experience];
                        next[idx] = { ...next[idx], role: e.target.value };
                        setDraftProfile({ ...draftProfile, experience: next });
                      }}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      placeholder="Company Name"
                      onChange={(e) => {
                        const next = [...draftProfile.experience];
                        next[idx] = { ...next[idx], company: e.target.value };
                        setDraftProfile({ ...draftProfile, experience: next });
                      }}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={exp.duration}
                        placeholder="Duration (e.g., 2023–Present)"
                        onChange={(e) => {
                          const next = [...draftProfile.experience];
                          next[idx] = { ...next[idx], duration: e.target.value };
                          setDraftProfile({ ...draftProfile, experience: next });
                        }}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftProfile({
                            ...draftProfile,
                            experience: draftProfile.experience.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={(exp.highlights || []).join('\n')}
                    placeholder="Key achievements & impact (one bullet per line)..."
                    onChange={(e) => {
                      const next = [...draftProfile.experience];
                      next[idx] = { ...next[idx], highlights: splitLines(e.target.value) };
                      setDraftProfile({ ...draftProfile, experience: next });
                    }}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>

            {/* 8. Internships */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-[#0f2547]">
                  8. Internships
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraftProfile({
                      ...draftProfile,
                      internships: [
                        ...draftProfile.internships,
                        { role: '', company: '', duration: '', isInternship: true, location: '', highlights: [] },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Internship
                </button>
              </div>
              {draftProfile.internships.map((intern, idx) => (
                <div key={idx} className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={intern.role}
                      placeholder="Intern Role"
                      onChange={(e) => {
                        const next = [...draftProfile.internships];
                        next[idx] = { ...next[idx], role: e.target.value };
                        setDraftProfile({ ...draftProfile, internships: next });
                      }}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={intern.company}
                      placeholder="Organization"
                      onChange={(e) => {
                        const next = [...draftProfile.internships];
                        next[idx] = { ...next[idx], company: e.target.value };
                        setDraftProfile({ ...draftProfile, internships: next });
                      }}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={intern.duration}
                        placeholder="Duration (e.g., Summer 2025)"
                        onChange={(e) => {
                          const next = [...draftProfile.internships];
                          next[idx] = { ...next[idx], duration: e.target.value };
                          setDraftProfile({ ...draftProfile, internships: next });
                        }}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftProfile({
                            ...draftProfile,
                            internships: draftProfile.internships.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={(intern.highlights || []).join('\n')}
                    placeholder="Internship responsibilities and deliverables (one per line)..."
                    onChange={(e) => {
                      const next = [...draftProfile.internships];
                      next[idx] = { ...next[idx], highlights: splitLines(e.target.value) };
                      setDraftProfile({ ...draftProfile, internships: next });
                    }}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>

            {/* 9. Projects */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-[#0f2547]">
                  9. Projects
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraftProfile({
                      ...draftProfile,
                      projects: [
                        ...draftProfile.projects,
                        { name: '', description: '', technologies: [], highlights: [] },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Project
                </button>
              </div>
              {draftProfile.projects.map((proj, idx) => (
                <div key={idx} className="border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={proj.name}
                      placeholder="Project Name"
                      onChange={(e) => {
                        const next = [...draftProfile.projects];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setDraftProfile({ ...draftProfile, projects: next });
                      }}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={(proj.technologies || []).join(', ')}
                        placeholder="Technologies (React, PostgreSQL...)"
                        onChange={(e) => {
                          const next = [...draftProfile.projects];
                          next[idx] = { ...next[idx], technologies: splitCommaList(e.target.value) };
                          setDraftProfile({ ...draftProfile, projects: next });
                        }}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftProfile({
                            ...draftProfile,
                            projects: draftProfile.projects.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={proj.description}
                    placeholder="Concise project overview and measurable outcomes..."
                    onChange={(e) => {
                      const next = [...draftProfile.projects];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setDraftProfile({ ...draftProfile, projects: next });
                    }}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>

            {/* 10. Education */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-[#0f2547]">
                  10. Education Qualifications
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraftProfile({
                      ...draftProfile,
                      education: [
                        ...draftProfile.education,
                        { degree: '', institution: '', fieldOfStudy: '', graduationYear: '', gpaOrHonors: '' },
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
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                  <input
                    type="text"
                    value={edu.degree}
                    placeholder="Degree (B.Tech)"
                    onChange={(e) => {
                      const next = [...draftProfile.education];
                      next[idx] = { ...next[idx], degree: e.target.value };
                      setDraftProfile({ ...draftProfile, education: next });
                    }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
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
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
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
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={edu.gpaOrHonors || ''}
                    placeholder="GPA / Honors"
                    onChange={(e) => {
                      const next = [...draftProfile.education];
                      next[idx] = { ...next[idx], gpaOrHonors: e.target.value };
                      setDraftProfile({ ...draftProfile, education: next });
                    }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={edu.graduationYear}
                      placeholder="Year"
                      onChange={(e) => {
                        const next = [...draftProfile.education];
                        next[idx] = { ...next[idx], graduationYear: e.target.value };
                        setDraftProfile({ ...draftProfile, education: next });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = draftProfile.education.filter((_, i) => i !== idx);
                        setDraftProfile({ ...draftProfile, education: next });
                      }}
                      aria-label="Remove education entry"
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 11. Achievements */}
            <div className="space-y-2 pt-4 border-t border-slate-200">
              <h4 className="font-display text-sm font-bold text-[#0f2547]">
                11. Achievements &amp; Awards (one per line)
              </h4>
              <textarea
                rows={3}
                value={draftProfile.achievements.join('\n')}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, achievements: splitLines(e.target.value) })
                }
                placeholder="e.g., Winner of Smart India Hackathon 2025&#10;Published research paper on NLP..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {/* User-Defined Custom Sections */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[#0f2547]">
                  Custom Resume Sections
                </h4>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCustomSectionTitle}
                    onChange={(e) => setNewCustomSectionTitle(e.target.value)}
                    placeholder="Section name (e.g., Publications)"
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={addCustomSection}
                    disabled={!newCustomSectionTitle.trim()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] rounded-lg disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Section
                  </button>
                </div>
              </div>

              {draftProfile.customSections.map((sec, sIdx) => (
                <div key={sec.id} className="border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) => {
                        const next = [...draftProfile.customSections];
                        next[sIdx] = { ...next[sIdx], title: e.target.value };
                        setDraftProfile({ ...draftProfile, customSections: next });
                      }}
                      className="text-xs font-bold text-[#0f2547] px-2 py-1 border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftProfile({
                          ...draftProfile,
                          customSections: draftProfile.customSections.filter((_, i) => i !== sIdx),
                        })
                      }
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Delete Section
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={sec.items.join('\n')}
                    onChange={(e) => {
                      const next = [...draftProfile.customSections];
                      next[sIdx] = { ...next[sIdx], items: e.target.value.split('\n') };
                      setDraftProfile({ ...draftProfile, customSections: next });
                    }}
                    placeholder="Enter items (one bullet per line)..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Live Template Preview Column */}
          {showLivePreview && (
            <aside className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 sticky top-20">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#0f2547]">
                    Live Resume Preview
                  </h4>
                  <p className="text-xs text-slate-500">
                    Template: {TEMPLATE_OPTIONS.find((t) => t.id === draftTemplateId)?.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadCandidateProfilePdf(draftProfile, draftTemplateId)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>

              <div
                className={`border border-slate-200 rounded-lg p-6 bg-white text-slate-800 space-y-4 text-xs leading-relaxed ${
                  draftTemplateId === 'ats_classic' ? 'font-serif' : ''
                }`}
              >
                <div
                  className={
                    draftTemplateId === 'ats_classic'
                      ? 'text-center border-b border-slate-300 pb-3'
                      : draftTemplateId === 'executive'
                        ? 'border-t-4 border-[#0f2547] pt-3 pb-2 border-b border-slate-200'
                        : 'border-b-2 border-blue-600 pb-3'
                  }
                >
                  <h5 className="text-lg font-bold text-[#0f2547]">
                    {draftProfile.fullName || 'Your Name'}
                  </h5>
                  {draftProfile.headline && (
                    <p
                      className={`font-semibold ${
                        draftTemplateId === 'ats_classic' ? 'text-slate-700 italic' : 'text-blue-700'
                      }`}
                    >
                      {draftProfile.headline}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1">
                    {[draftProfile.email, draftProfile.phone, draftProfile.location]
                      .filter(Boolean)
                      .join(' · ') || 'email@example.com · City, Country'}
                  </p>
                </div>

                {draftProfile.summary && (
                  <div>
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                      Summary
                    </p>
                    <p className="text-slate-700">{draftProfile.summary}</p>
                  </div>
                )}

                {(draftProfile.technicalSkills.length > 0 ||
                  draftProfile.programmingLanguages.length > 0) && (
                  <div>
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                      Skills
                    </p>
                    <p className="text-slate-700">
                      {Array.from(
                        new Set([
                          ...draftProfile.technicalSkills,
                          ...draftProfile.programmingLanguages,
                          ...draftProfile.toolsAndFrameworks,
                        ])
                      ).join(' · ')}
                    </p>
                  </div>
                )}

                {draftProfile.experience.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5">
                      Work Experience
                    </p>
                    {draftProfile.experience.map((e, i) => (
                      <div key={i}>
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>
                            {e.role || 'Role'} — {e.company || 'Company'}
                          </span>
                          <span className="text-slate-500 font-normal">{e.duration}</span>
                        </div>
                        <ul className="list-disc pl-4 text-slate-600">
                          {(e.highlights || []).map((h, hi) => (
                            <li key={hi}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {draftProfile.internships.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5">
                      Internships
                    </p>
                    {draftProfile.internships.map((e, i) => (
                      <div key={i}>
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>
                            {e.role || 'Intern'} — {e.company || 'Company'}
                          </span>
                          <span className="text-slate-500 font-normal">{e.duration}</span>
                        </div>
                        <ul className="list-disc pl-4 text-slate-600">
                          {(e.highlights || []).map((h, hi) => (
                            <li key={hi}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {draftProfile.projects.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5">
                      Projects
                    </p>
                    {draftProfile.projects.map((p, i) => (
                      <div key={i}>
                        <p className="font-semibold text-slate-900">
                          {p.name || 'Project'}{' '}
                          {p.technologies?.length ? `(${p.technologies.join(', ')})` : ''}
                        </p>
                        {p.description && <p className="text-slate-600">{p.description}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {draftProfile.education.length > 0 && (
                  <div>
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                      Education
                    </p>
                    {draftProfile.education.map((ed, i) => (
                      <p key={i} className="text-slate-700">
                        {ed.degree} {ed.fieldOfStudy ? `in ${ed.fieldOfStudy}` : ''} —{' '}
                        {ed.institution} {ed.graduationYear ? `(${ed.graduationYear})` : ''}
                      </p>
                    ))}
                  </div>
                )}

                {draftProfile.certifications.length > 0 && (
                  <div>
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                      Certifications
                    </p>
                    <p className="text-slate-700">{draftProfile.certifications.join(' · ')}</p>
                  </div>
                )}

                {draftProfile.achievements.length > 0 && (
                  <div>
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                      Achievements
                    </p>
                    <ul className="list-disc pl-4 text-slate-700">
                      {draftProfile.achievements.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {draftProfile.languages.length > 0 && (
                  <div>
                    <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                      Languages
                    </p>
                    <p className="text-slate-700">{draftProfile.languages.join(' · ')}</p>
                  </div>
                )}

                {draftProfile.customSections.map((sec) =>
                  sec.title.trim() ? (
                    <div key={sec.id}>
                      <p className="font-bold uppercase tracking-wide text-[11px] text-[#0f2547] border-b border-slate-200 pb-0.5 mb-1">
                        {sec.title}
                      </p>
                      <ul className="list-disc pl-4 text-slate-700">
                        {sec.items
                          .map((i) => i.trim())
                          .filter(Boolean)
                          .map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                      </ul>
                    </div>
                  ) : null
                )}
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
