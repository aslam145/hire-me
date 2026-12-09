import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { updateUserPreferences } from './src/db/users.ts';
import {
  activateUserResume,
  createResumeAndActivate,
  createUserJobAlert,
  deleteUserJobAlert,
  deleteUserResume,
  getActiveResumeForUser,
  getOptimizationForJob,
  listUserJobAlerts,
  listUserOptimizations,
  listUserResumes,
  listUserSavedJobs,
  removeSavedJob,
  saveOptimizationForJob,
  toggleUserJobAlert,
  updateResumeProfileForUser,
  upsertSavedOrViewedJob,
} from './src/db/repositories.ts';
import { extractTextFromResumeBuffer } from './src/server/resumeParser.ts';
import {
  analyzeResumeWithGemini,
  optimizeResumeForJobWithGemini,
} from './src/server/geminiService.ts';
import { getLiveJobs } from './src/server/jobFeedService.ts';
import { calculateCompatibility } from './src/server/matchingEngine.ts';
import type {
  ApplicationStatus,
  CandidateProfile,
  MatchedJob,
  NormalizedJob,
  ResumeOptimizationResult,
  TailoredResumeDraft,
} from './src/types/hireme.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function buildInitialDraft(
  profile: CandidateProfile,
  optimization: ResumeOptimizationResult
): TailoredResumeDraft {
  const highlighted = Array.from(
    new Set([
      ...optimization.skillsToHighlight,
      ...profile.technicalSkills,
      ...profile.programmingLanguages,
      ...profile.toolsAndFrameworks,
    ])
  ).slice(0, 18);

  const projectMap = new Map(
    optimization.projectComparisons.map((pc) => [pc.projectName.toLowerCase(), pc.suggested])
  );

  return {
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    headline: profile.headline,
    summary: optimization.summaryComparison.suggested || profile.summary,
    highlightedSkills: highlighted,
    experience: profile.experience,
    projects: profile.projects.map((p) => ({
      ...p,
      description: projectMap.get(p.name.toLowerCase()) || p.description,
    })),
    education: profile.education,
    certifications: profile.certifications,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'hireme' });
});

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const [activeResume, allResumes, trackedJobs, alerts] = await Promise.all([
      getActiveResumeForUser(dbUser.id),
      listUserResumes(dbUser.id),
      listUserSavedJobs(dbUser.id),
      listUserJobAlerts(dbUser.id),
    ]);

    res.json({
      user: dbUser,
      activeResume,
      resumeCount: allResumes.length,
      savedCount: trackedJobs.filter((j) => j.isSaved).length,
      alertsCount: alerts.filter((a) => a.isActive).length,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load account profile.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/me/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body as Record<string, unknown>;
    const updated = await updateUserPreferences(dbUser.id, {
      displayName: typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : undefined,
      headline: typeof body.headline === 'string' ? body.headline.trim().slice(0, 160) : undefined,
      location: typeof body.location === 'string' ? body.location.trim().slice(0, 120) : undefined,
      experienceLevel: typeof body.experienceLevel === 'string' ? body.experienceLevel.trim().slice(0, 40) : undefined,
      workModePreference:
        typeof body.workModePreference === 'string' ? body.workModePreference.trim().slice(0, 30) : undefined,
      expectedSalaryMin:
        body.expectedSalaryMin === null
          ? null
          : typeof body.expectedSalaryMin === 'number' && Number.isFinite(body.expectedSalaryMin)
            ? Math.max(0, Math.round(body.expectedSalaryMin))
            : undefined,
      preferredRoles: Array.isArray(body.preferredRoles)
        ? body.preferredRoles.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 12)
        : undefined,
    });
    res.json({ user: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update preferences.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/resumes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await listUserResumes(req.dbUser!.id);
    res.json({ resumes: list });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load resumes.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/resumes/upload', requireAuth, upload.single('resume'), async (req: AuthRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a PDF, DOCX, or TXT resume file to upload.' });
      return;
    }

    const parsed = await extractTextFromResumeBuffer(file.buffer, file.originalname, file.mimetype);
    const analysis = await analyzeResumeWithGemini(parsed.rawText);

    const saved = await createResumeAndActivate({
      userId: req.dbUser!.id,
      fileName: file.originalname,
      fileType: parsed.fileType,
      fileSize: file.size,
      rawText: parsed.rawText,
      analysisScore: analysis.analysisScore,
      profile: analysis.profile,
    });

    res.status(201).json({ resume: saved });
  } catch (error: unknown) {
    console.error('Resume upload error:', error);
    const message = error instanceof Error ? error.message : 'Failed to parse and analyze resume.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/resumes/text', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body as { rawText?: unknown; fileName?: unknown };
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    if (rawText.length < 60) {
      res.status(400).json({ error: 'Please provide at least 60 characters of resume text.' });
      return;
    }
    const fileName =
      typeof body.fileName === 'string' && body.fileName.trim()
        ? body.fileName.trim().slice(0, 120)
        : 'Pasted Resume.txt';

    const analysis = await analyzeResumeWithGemini(rawText);
    const saved = await createResumeAndActivate({
      userId: req.dbUser!.id,
      fileName,
      fileType: 'txt',
      fileSize: Buffer.byteLength(rawText, 'utf8'),
      rawText,
      analysisScore: analysis.analysisScore,
      profile: analysis.profile,
    });

    res.status(201).json({ resume: saved });
  } catch (error: unknown) {
    console.error('Resume text analysis error:', error);
    const message = error instanceof Error ? error.message : 'Failed to analyze resume text.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/resumes/:id/activate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const resumeId = Number(req.params.id);
    if (!Number.isInteger(resumeId) || resumeId <= 0) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    const updated = await activateUserResume(req.dbUser!.id, resumeId);
    if (!updated) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.json({ resume: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to activate resume.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/resumes/:id/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const resumeId = Number(req.params.id);
    if (!Number.isInteger(resumeId) || resumeId <= 0) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    const body = req.body as { profile?: CandidateProfile };
    if (!body.profile || typeof body.profile !== 'object') {
      res.status(400).json({ error: 'Missing candidate profile payload.' });
      return;
    }
    const updated = await updateResumeProfileForUser(req.dbUser!.id, resumeId, body.profile);
    if (!updated) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.json({ resume: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update candidate profile.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/resumes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const resumeId = Number(req.params.id);
    if (!Number.isInteger(resumeId) || resumeId <= 0) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    const deleted = await deleteUserResume(req.dbUser!.id, resumeId);
    if (!deleted) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
    res.json({ deletedId: resumeId });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete resume.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/jobs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const refresh = req.query.refresh === '1';
    const [liveJobs, activeResume] = await Promise.all([
      getLiveJobs(refresh),
      getActiveResumeForUser(dbUser.id),
    ]);

    const profile = activeResume?.profile || null;
    const matchedJobs: MatchedJob[] = liveJobs.map((job) => ({
      ...job,
      compatibility: profile
        ? calculateCompatibility(profile, job, {
            workModePreference: dbUser.workModePreference,
            location: dbUser.location,
            expectedSalaryMin: dbUser.expectedSalaryMin,
          })
        : null,
    }));

    const q = String(req.query.q || '').trim().toLowerCase();
    const location = String(req.query.location || '').trim().toLowerCase();
    const company = String(req.query.company || '').trim().toLowerCase();
    const workMode = String(req.query.workMode || 'All');
    const jobType = String(req.query.jobType || 'All');
    const experienceLevel = String(req.query.experienceLevel || 'All');
    const fresherOnly = req.query.fresherOnly === '1';
    const requiredSkill = String(req.query.requiredSkill || '').trim().toLowerCase();
    const minSalary = req.query.minSalary ? Number(req.query.minSalary) : 0;
    const sortBy = String(req.query.sort || (profile ? 'best_match' : 'newest'));

    const filtered = matchedJobs.filter((job) => {
      if (q) {
        const hay = `${job.title} ${job.companyName} ${job.category} ${job.requiredSkills.join(' ')} ${job.description.slice(0, 600)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (location && !job.location.toLowerCase().includes(location)) {
        return false;
      }
      if (company && !job.companyName.toLowerCase().includes(company)) {
        return false;
      }
      if (workMode !== 'All' && job.workMode !== workMode) {
        return false;
      }
      if (jobType !== 'All' && job.jobType !== jobType) {
        return false;
      }
      if (experienceLevel !== 'All' && job.experienceTier !== experienceLevel) {
        return false;
      }
      if (fresherOnly && !job.isFresherFriendly) {
        return false;
      }
      if (requiredSkill) {
        const hasSkill = job.requiredSkills.some((s) => s.toLowerCase().includes(requiredSkill));
        if (!hasSkill && !job.description.toLowerCase().includes(requiredSkill)) return false;
      }
      if (minSalary > 0 && (!job.salaryMax || job.salaryMax < minSalary)) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'best_match' && a.compatibility && b.compatibility) {
        if (b.compatibility.overallScore !== a.compatibility.overallScore) {
          return b.compatibility.overallScore - a.compatibility.overallScore;
        }
      }
      if (sortBy === 'salary') {
        return (b.salaryMax || b.salaryMin || 0) - (a.salaryMax || a.salaryMin || 0);
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

    const distribution = {
      excellent: matchedJobs.filter((j) => (j.compatibility?.overallScore ?? 0) >= 95).length,
      strong: matchedJobs.filter((j) => {
        const s = j.compatibility?.overallScore ?? 0;
        return s >= 80 && s < 95;
      }).length,
      moderate: matchedJobs.filter((j) => {
        const s = j.compatibility?.overallScore ?? 0;
        return s >= 65 && s < 80;
      }).length,
      gap: matchedJobs.filter((j) => j.compatibility && j.compatibility.overallScore < 65).length,
    };

    const topMissingMap = new Map<string, number>();
    for (const j of matchedJobs.slice(0, 80)) {
      for (const ms of j.compatibility?.missingSkills || []) {
        topMissingMap.set(ms, (topMissingMap.get(ms) || 0) + 1);
      }
    }
    const skillGaps = Array.from(topMissingMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, demandCount]) => ({ skill, demandCount }));

    res.json({
      jobs: filtered,
      totalAvailable: matchedJobs.length,
      distribution,
      skillGaps,
      hasActiveResume: Boolean(activeResume),
    });
  } catch (error: unknown) {
    console.error('Jobs feed error:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch live job openings.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/saved-jobs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listUserSavedJobs(req.dbUser!.id);
    res.json({ items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch saved jobs.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/jobs/view', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body as { job?: NormalizedJob; matchScore?: number | null };
    if (!body.job?.id) {
      res.status(400).json({ error: 'Job payload is required.' });
      return;
    }
    const record = await upsertSavedOrViewedJob({
      userId: req.dbUser!.id,
      job: body.job,
      matchScore: typeof body.matchScore === 'number' ? body.matchScore : null,
    });
    res.json({ item: record });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to record job view.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/saved-jobs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body as {
      job?: NormalizedJob;
      isSaved?: boolean;
      status?: ApplicationStatus;
      matchScore?: number | null;
      notes?: string | null;
    };
    if (!body.job?.id) {
      res.status(400).json({ error: 'Job payload is required.' });
      return;
    }
    const allowedStatuses: ApplicationStatus[] = ['Saved', 'Interested', 'Applied', 'Interview', 'Rejected'];
    const safeStatus = body.status && allowedStatuses.includes(body.status) ? body.status : undefined;

    const record = await upsertSavedOrViewedJob({
      userId: req.dbUser!.id,
      job: body.job,
      isSaved: body.isSaved,
      status: safeStatus,
      matchScore: typeof body.matchScore === 'number' ? body.matchScore : undefined,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 2000) : body.notes === null ? null : undefined,
    });
    res.json({ item: record });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save job.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/saved-jobs/:externalJobId', requireAuth, async (req: AuthRequest, res) => {
  try {
    await removeSavedJob(req.dbUser!.id, String(req.params.externalJobId));
    res.json({ removed: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to remove saved job.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/alerts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const [alerts, jobs, activeResume] = await Promise.all([
      listUserJobAlerts(dbUser.id),
      getLiveJobs(false),
      getActiveResumeForUser(dbUser.id),
    ]);

    const enriched = alerts.map((alert) => {
      const q = alert.roleQuery.toLowerCase();
      const loc = (alert.location || '').toLowerCase();
      let matchingCount = 0;
      for (const job of jobs) {
        const hay = `${job.title} ${job.category} ${job.requiredSkills.join(' ')}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        if (loc && !job.location.toLowerCase().includes(loc)) continue;
        if (alert.workMode && alert.workMode !== 'Any' && job.workMode !== alert.workMode) continue;
        if (activeResume) {
          const score = calculateCompatibility(activeResume.profile, job).overallScore;
          if (score < (alert.minMatchScore || 0)) continue;
        }
        matchingCount++;
      }
      return { ...alert, matchingCount };
    });

    res.json({ alerts: enriched });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch job alerts.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/alerts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const roleQuery = typeof body.roleQuery === 'string' ? body.roleQuery.trim().slice(0, 120) : '';
    if (!roleQuery) {
      res.status(400).json({ error: 'Role or keyword is required for a job alert.' });
      return;
    }
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : `${roleQuery} Alerts`;
    const alert = await createUserJobAlert({
      userId: req.dbUser!.id,
      title,
      roleQuery,
      location: typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '',
      workMode: typeof body.workMode === 'string' ? body.workMode.trim().slice(0, 30) : 'Any',
      minMatchScore:
        typeof body.minMatchScore === 'number'
          ? Math.max(0, Math.min(100, Math.round(body.minMatchScore)))
          : 70,
    });
    res.status(201).json({ alert });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create job alert.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/alerts/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const alertId = Number(req.params.id);
    const body = req.body as { isActive?: boolean };
    if (!Number.isInteger(alertId) || typeof body.isActive !== 'boolean') {
      res.status(400).json({ error: 'Invalid alert update payload.' });
      return;
    }
    const updated = await toggleUserJobAlert(req.dbUser!.id, alertId, body.isActive);
    if (!updated) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    res.json({ alert: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update alert.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/alerts/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const alertId = Number(req.params.id);
    if (!Number.isInteger(alertId)) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }
    await deleteUserJobAlert(req.dbUser!.id, alertId);
    res.json({ deleted: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete alert.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/optimizations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listUserOptimizations(req.dbUser!.id);
    res.json({ optimizations: items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load optimization history.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/optimizer/analyze', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body as { job?: NormalizedJob; forceRegenerate?: boolean };
    if (!body.job?.id) {
      res.status(400).json({ error: 'Target job is required.' });
      return;
    }
    const activeResume = await getActiveResumeForUser(dbUser.id);
    if (!activeResume) {
      res.status(400).json({ error: 'Please upload and analyze a resume before running the AI Resume Optimizer.' });
      return;
    }

    if (!body.forceRegenerate) {
      const existing = await getOptimizationForJob(dbUser.id, activeResume.id, body.job.id);
      if (existing) {
        res.json({ optimization: existing });
        return;
      }
    }

    const result = await optimizeResumeForJobWithGemini(
      activeResume.profile,
      activeResume.rawText,
      body.job
    );
    const initialDraft = buildInitialDraft(activeResume.profile, result);

    const saved = await saveOptimizationForJob({
      userId: dbUser.id,
      resumeId: activeResume.id,
      externalJobId: body.job.id,
      jobTitle: body.job.title,
      companyName: body.job.companyName,
      optimizationData: result,
      tailoredResumeDraft: initialDraft,
    });

    res.json({ optimization: saved });
  } catch (error: unknown) {
    console.error('Optimizer error:', error);
    const message = error instanceof Error ? error.message : 'Failed to optimize resume for this job.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/optimizer/save', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body as {
      resumeId?: number;
      externalJobId?: string;
      jobTitle?: string;
      companyName?: string;
      optimizationData?: ResumeOptimizationResult;
      tailoredResumeDraft?: TailoredResumeDraft;
    };
    if (!body.resumeId || !body.externalJobId || !body.optimizationData) {
      res.status(400).json({ error: 'Missing required optimization save fields.' });
      return;
    }

    const saved = await saveOptimizationForJob({
      userId: dbUser.id,
      resumeId: body.resumeId,
      externalJobId: body.externalJobId,
      jobTitle: body.jobTitle || 'Target Role',
      companyName: body.companyName || 'Company',
      optimizationData: body.optimizationData,
      tailoredResumeDraft: body.tailoredResumeDraft || null,
    });

    res.json({ optimization: saved });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save tailored resume.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`HireMe server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
