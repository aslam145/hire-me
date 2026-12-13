import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Response } from 'express';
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
  parseConversationalJobQueryWithGemini,
} from './src/server/geminiService.ts';
import { getLiveJobs, getSourceDirectory } from './src/server/jobFeedService.ts';
import { calculateCompatibility } from './src/server/matchingEngine.ts';
import {
  LOCATION_CATALOG,
  haversineDistanceKm,
  reverseGeocode,
  searchGeocode,
} from './src/server/geoService.ts';
import type {
  ApplicationStatus,
  CandidateProfile,
  MatchedJob,
  NormalizedJob,
  ResumeOptimizationResult,
  ResumeTemplateId,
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

// Lightweight in-memory sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(bucketName: string, maxRequests: number, windowMs = 60_000) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const actor = req.dbUser?.id ? `u:${req.dbUser.id}` : req.ip || 'anon';
    const key = `${bucketName}:${actor}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait a few seconds before trying again.',
      });
      return;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}

function buildDefaultCandidateProfile(seed?: {
  fullName?: string | null;
  email?: string | null;
  location?: string | null;
  headline?: string | null;
}): CandidateProfile {
  return {
    fullName: seed?.fullName || 'Your Full Name',
    email: seed?.email || '',
    phone: '',
    location: seed?.location || '',
    headline: seed?.headline || 'Aspiring Software & Technology Professional',
    summary: '',
    experienceYears: 0,
    isFresher: true,
    education: [],
    technicalSkills: [],
    softSkills: [],
    programmingLanguages: [],
    toolsAndFrameworks: [],
    certifications: [],
    projects: [],
    experience: [],
    internships: [],
    achievements: [],
    languages: [],
    customSections: [],
    careerInterests: [],
    strengths: [],
    missingSkills: [],
    recommendedRoles: [],
  };
}

function buildInitialDraft(
  profile: CandidateProfile,
  optimization: ResumeOptimizationResult,
  templateId: ResumeTemplateId = 'executive'
): TailoredResumeDraft {
  const highlighted = Array.from(
    new Set([
      ...(optimization.skillsToHighlight || []),
      ...(profile.technicalSkills || []),
      ...(profile.programmingLanguages || []),
      ...(profile.toolsAndFrameworks || []),
    ])
  ).slice(0, 20);

  const projectMap = new Map(
    (optimization.projectComparisons || []).map((pc) => [pc.projectName.toLowerCase(), pc.suggested])
  );

  const expMap = new Map(
    (optimization.experienceComparisons || []).map((ec) => [
      `${ec.roleTitle.toLowerCase()}::${ec.company.toLowerCase()}`,
      ec.suggested,
    ])
  );

  return {
    templateId,
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    headline: profile.headline,
    summary: optimization.summaryComparison.suggested || profile.summary,
    highlightedSkills: highlighted,
    technicalSkills: profile.technicalSkills || [],
    softSkills: profile.softSkills || [],
    experience: (profile.experience || []).map((exp) => {
      const revised = expMap.get(`${exp.role.toLowerCase()}::${exp.company.toLowerCase()}`);
      return revised
        ? { ...exp, highlights: [revised, ...(exp.highlights || []).slice(1)] }
        : exp;
    }),
    internships: profile.internships || [],
    projects: (profile.projects || []).map((p) => ({
      ...p,
      description: projectMap.get(p.name.toLowerCase()) || p.description,
    })),
    education: profile.education || [],
    certifications: profile.certifications || [],
    achievements: profile.achievements || [],
    languages: profile.languages || [],
    customSections: profile.customSections || [],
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

// Geo & Regional Location Hierarchy APIs
app.get('/api/geo/catalog', requireAuth, (_req, res) => {
  res.json({ catalog: LOCATION_CATALOG });
});

app.get('/api/geo/search', requireAuth, rateLimit('geo', 40), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 120);
    if (!q) {
      res.json({ suggestions: [] });
      return;
    }
    const suggestions = await searchGeocode(q);
    res.json({ suggestions });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to geocode location.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/geo/reverse', requireAuth, rateLimit('geo', 40), async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }
    const location = await reverseGeocode(lat, lon);
    res.json({ location });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to reverse-geocode coordinates.';
    res.status(500).json({ error: message });
  }
});

// Conversational AI Job Search Assistant
app.post(
  '/api/assistant/search',
  requireAuth,
  rateLimit('assistant', 20),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body as {
        query?: unknown;
        history?: Array<{ role: string; text: string }>;
        currentFilters?: Record<string, unknown>;
      };
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 500) : '';
      if (!query) {
        res.status(400).json({ error: 'Please enter a job search question or instruction.' });
        return;
      }
      const parsed = await parseConversationalJobQueryWithGemini(
        query,
        Array.isArray(body.history) ? body.history : [],
        body.currentFilters
      );
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Assistant search error:', error);
      const message = error instanceof Error ? error.message : 'Unable to process AI search query.';
      res.status(500).json({ error: message });
    }
  }
);

// Resume Builder, Upload, and Editor APIs
app.get('/api/resumes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await listUserResumes(req.dbUser!.id);
    res.json({ resumes: list });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load resumes.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/resumes/blank', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body as {
      title?: unknown;
      templateId?: unknown;
      profile?: Partial<CandidateProfile>;
    };
    const fileName =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : `Custom Resume ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    const validTemplates: ResumeTemplateId[] = ['executive', 'modern', 'ats_classic'];
    const templateId: ResumeTemplateId = validTemplates.includes(body.templateId as ResumeTemplateId)
      ? (body.templateId as ResumeTemplateId)
      : 'executive';

    const baseProfile = buildDefaultCandidateProfile({
      fullName: dbUser.displayName,
      email: dbUser.email,
      location: dbUser.location,
      headline: dbUser.headline,
    });
    const mergedProfile: CandidateProfile = {
      ...baseProfile,
      ...(body.profile || {}),
    };

    const saved = await createResumeAndActivate({
      userId: dbUser.id,
      fileName,
      fileType: 'builder',
      fileSize: 0,
      rawText: JSON.stringify(mergedProfile),
      analysisScore: 35,
      templateId,
      profile: mergedProfile,
    });

    res.status(201).json({ resume: saved });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create blank resume.';
    res.status(500).json({ error: message });
  }
});

app.post(
  '/api/resumes/upload',
  requireAuth,
  rateLimit('resume-ai', 10),
  upload.single('resume'),
  async (req: AuthRequest, res) => {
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
        templateId: 'executive',
        profile: analysis.profile,
      });

      res.status(201).json({ resume: saved });
    } catch (error: unknown) {
      console.error('Resume upload error:', error);
      const message = error instanceof Error ? error.message : 'Failed to parse and analyze resume.';
      res.status(400).json({ error: message });
    }
  }
);

app.post(
  '/api/resumes/text',
  requireAuth,
  rateLimit('resume-ai', 10),
  async (req: AuthRequest, res) => {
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
        templateId: 'executive',
        profile: analysis.profile,
      });

      res.status(201).json({ resume: saved });
    } catch (error: unknown) {
      console.error('Resume text analysis error:', error);
      const message = error instanceof Error ? error.message : 'Failed to analyze resume text.';
      res.status(500).json({ error: message });
    }
  }
);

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
    const body = req.body as {
      profile?: CandidateProfile;
      templateId?: ResumeTemplateId;
      fileName?: string;
    };
    if (!body.profile || typeof body.profile !== 'object') {
      res.status(400).json({ error: 'Missing candidate profile payload.' });
      return;
    }
    const validTemplates: ResumeTemplateId[] = ['executive', 'modern', 'ats_classic'];
    const safeTemplate =
      body.templateId && validTemplates.includes(body.templateId) ? body.templateId : undefined;
    const safeFileName =
      typeof body.fileName === 'string' && body.fileName.trim()
        ? body.fileName.trim().slice(0, 120)
        : undefined;

    const updated = await updateResumeProfileForUser(req.dbUser!.id, resumeId, body.profile, {
      templateId: safeTemplate,
      fileName: safeFileName,
    });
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

// Advanced & Region-Specific Job Discovery Feed
app.get('/api/jobs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const refresh = req.query.refresh === '1';
    const [liveJobs, activeResume] = await Promise.all([
      getLiveJobs(refresh),
      getActiveResumeForUser(dbUser.id),
    ]);

    const q = String(req.query.q || '').trim().toLowerCase();
    const country = String(req.query.country || '').trim().toLowerCase();
    const state = String(req.query.state || '').trim().toLowerCase();
    const city = String(req.query.city || '').trim().toLowerCase();
    const locality = String(req.query.locality || '').trim().toLowerCase();
    const locationText = String(req.query.location || '').trim().toLowerCase();

    const userLat = req.query.lat ? Number(req.query.lat) : null;
    const userLon = req.query.lon ? Number(req.query.lon) : null;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : 0;
    const hasOriginCoords =
      userLat !== null && userLon !== null && Number.isFinite(userLat) && Number.isFinite(userLon);

    const company = String(req.query.company || '').trim().toLowerCase();
    const source = String(req.query.source || 'All');
    const sector = String(req.query.sector || 'All');
    const workMode = String(req.query.workMode || 'All');
    const employmentType = String(req.query.employmentType || req.query.jobType || 'All');
    const experienceLevel = String(req.query.experienceLevel || 'All');
    const fresherOnly = req.query.fresherOnly === '1';
    const internshipOnly = req.query.internshipOnly === '1';
    const requiredSkill = String(req.query.requiredSkill || '').trim().toLowerCase();
    const education = String(req.query.education || 'All').trim().toLowerCase();
    const minSalary = req.query.minSalary ? Number(req.query.minSalary) : 0;
    const maxSalary = req.query.maxSalary ? Number(req.query.maxSalary) : 0;
    const datePosted = String(req.query.datePosted || 'all');
    const hideExpired = req.query.hideExpired !== '0';

    const profile = activeResume?.profile || null;
    const sortBy = String(req.query.sort || (profile ? 'best_match' : 'newest'));
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize || 25)));

    const matchedJobs: MatchedJob[] = liveJobs.map((job) => {
      const distanceKm =
        hasOriginCoords && job.latitude !== null && job.longitude !== null
          ? haversineDistanceKm(userLat!, userLon!, job.latitude, job.longitude)
          : null;

      return {
        ...job,
        distanceKm,
        compatibility: profile
          ? calculateCompatibility(profile, job, {
              workModePreference: dbUser.workModePreference,
              location: dbUser.location,
              expectedSalaryMin: dbUser.expectedSalaryMin,
            })
          : null,
      };
    });

    const nowMs = Date.now();
    const dateCutoffs: Record<string, number> = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
    };

    const filtered = matchedJobs.filter((job) => {
      if (hideExpired && job.isExpired) return false;

      if (q) {
        const hay = `${job.title} ${job.companyName} ${job.category} ${job.requiredSkills.join(' ')} ${job.description.slice(0, 700)}`.toLowerCase();
        const terms = q.split(/\s+/).filter(Boolean);
        if (!terms.every((t) => hay.includes(t))) return false;
      }

      if (source !== 'All' && job.source !== source) return false;
      if (sector !== 'All' && job.sector !== sector) return false;

      if (hasOriginCoords && radiusKm > 0) {
        if (job.distanceKm === null || job.distanceKm === undefined || job.distanceKm > radiusKm) {
          return false;
        }
      } else {
        if (country && country !== 'all') {
          const matchesCountry =
            job.country.toLowerCase() === country ||
            job.location.toLowerCase().includes(country) ||
            (country === 'india' && /\bindia|hyderabad|bengaluru|bangalore|mumbai|pune|delhi|chennai|noida|gurugram\b/i.test(job.location));
          if (!matchesCountry) return false;
        }
        if (state && state !== 'all') {
          if (!job.state.toLowerCase().includes(state) && !job.location.toLowerCase().includes(state)) {
            return false;
          }
        }
        if (city && city !== 'all') {
          if (!job.city.toLowerCase().includes(city) && !job.location.toLowerCase().includes(city)) {
            return false;
          }
        }
        if (locality && locality !== 'all') {
          if (
            !job.locality.toLowerCase().includes(locality) &&
            !job.location.toLowerCase().includes(locality) &&
            !job.description.slice(0, 500).toLowerCase().includes(locality)
          ) {
            return false;
          }
        }
        if (locationText) {
          const locHay = `${job.location} ${job.country} ${job.state} ${job.city} ${job.locality}`.toLowerCase();
          if (!locHay.includes(locationText)) return false;
        }
      }

      if (company && !job.companyName.toLowerCase().includes(company)) return false;
      if (workMode !== 'All' && job.workMode !== workMode) return false;
      if (employmentType !== 'All' && job.jobType !== employmentType) return false;
      if (experienceLevel !== 'All' && job.experienceTier !== experienceLevel) return false;
      if (fresherOnly && !job.isFresherFriendly) return false;
      if (internshipOnly && job.jobType !== 'Internship' && !/\bintern\b/i.test(job.title)) {
        return false;
      }

      if (requiredSkill) {
        const skillTerms = requiredSkill
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const hay = `${job.requiredSkills.join(' ')} ${job.description}`.toLowerCase();
        if (!skillTerms.every((term) => hay.includes(term))) return false;
      }

      if (education !== 'all' && education !== '') {
        if (!job.educationRequirement.toLowerCase().includes(education)) return false;
      }

      if (minSalary > 0 && (!job.salaryMax || job.salaryMax < minSalary)) return false;
      if (maxSalary > 0 && job.salaryMin && job.salaryMin > maxSalary) return false;

      if (datePosted !== 'all' && dateCutoffs[datePosted]) {
        const pubTime = new Date(job.publishedAt).getTime();
        if (!Number.isNaN(pubTime) && nowMs - pubTime > dateCutoffs[datePosted]) {
          return false;
        }
      }

      return true;
    });

    filtered.sort((a, b) => {
      if ((sortBy === 'best_match' || sortBy === 'relevance') && a.compatibility && b.compatibility) {
        if (b.compatibility.overallScore !== a.compatibility.overallScore) {
          return b.compatibility.overallScore - a.compatibility.overallScore;
        }
      }
      if (sortBy === 'salary') {
        return (b.salaryMax || b.salaryMin || 0) - (a.salaryMax || a.salaryMin || 0);
      }
      if (sortBy === 'distance' && a.distanceKm != null && b.distanceKm != null) {
        return a.distanceKm - b.distanceKm;
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

    const totalMatching = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
    const clampedPage = Math.min(page, totalPages);
    const offset = (clampedPage - 1) * pageSize;
    const paginatedJobs = filtered.slice(offset, offset + pageSize);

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

    const availableSources = Array.from(new Set(matchedJobs.map((j) => j.source))).sort();
    const sourceDirectory = getSourceDirectory({
      q: String(req.query.q || ''),
      location: String(req.query.city || req.query.country || req.query.location || ''),
      fresherOnly,
      internshipOnly,
    });

    res.json({
      jobs: paginatedJobs,
      totalMatching,
      totalAvailable: matchedJobs.length,
      page: clampedPage,
      pageSize,
      totalPages,
      availableSources,
      sourceDirectory,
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

// Saved Jobs & 7-Stage Application Tracker APIs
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
      resumeIdUsed?: number | null;
      resumeNameUsed?: string | null;
      followUpDate?: string | null;
    };
    if (!body.job?.id) {
      res.status(400).json({ error: 'Job payload is required.' });
      return;
    }
    const allowedStatuses: ApplicationStatus[] = [
      'Saved',
      'Interested',
      'Applied',
      'Assessment',
      'Interview',
      'Selected',
      'Rejected',
    ];
    const safeStatus = body.status && allowedStatuses.includes(body.status) ? body.status : undefined;

    const record = await upsertSavedOrViewedJob({
      userId: req.dbUser!.id,
      job: body.job,
      isSaved: body.isSaved,
      status: safeStatus,
      matchScore: typeof body.matchScore === 'number' ? body.matchScore : undefined,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 2000) : body.notes === null ? null : undefined,
      resumeIdUsed: typeof body.resumeIdUsed === 'number' ? body.resumeIdUsed : body.resumeIdUsed === null ? null : undefined,
      resumeNameUsed:
        typeof body.resumeNameUsed === 'string'
          ? body.resumeNameUsed.slice(0, 140)
          : body.resumeNameUsed === null
            ? null
            : undefined,
      followUpDate:
        typeof body.followUpDate === 'string'
          ? body.followUpDate.slice(0, 30)
          : body.followUpDate === null
            ? null
            : undefined,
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

// Job Alerts APIs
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
      const alertSkills = Array.isArray(alert.skills) ? alert.skills.map((s) => s.toLowerCase()) : [];
      let matchingCount = 0;

      for (const job of jobs) {
        if (job.isExpired) continue;
        const hay = `${job.title} ${job.category} ${job.requiredSkills.join(' ')}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        if (loc && !`${job.location} ${job.country} ${job.city}`.toLowerCase().includes(loc)) continue;
        if (alert.workMode && alert.workMode !== 'Any' && job.workMode !== alert.workMode) continue;
        if (alert.experienceLevel && alert.experienceLevel !== 'All' && job.experienceTier !== alert.experienceLevel) {
          continue;
        }
        if (alert.employmentType && alert.employmentType !== 'All' && job.jobType !== alert.employmentType) {
          continue;
        }
        if (alert.salaryMin && alert.salaryMin > 0 && (!job.salaryMax || job.salaryMax < alert.salaryMin)) {
          continue;
        }
        if (alertSkills.length > 0) {
          const jobSkillsHay = `${job.requiredSkills.join(' ')} ${job.description.slice(0, 600)}`.toLowerCase();
          if (!alertSkills.some((sk) => jobSkillsHay.includes(sk))) continue;
        }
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

    const notificationMethod = ['in_app_digest', 'in_app_only', 'muted'].includes(
      String(body.notificationMethod)
    )
      ? String(body.notificationMethod)
      : 'in_app_digest';

    const skills = Array.isArray(body.skills)
      ? body.skills.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 12)
      : typeof body.skills === 'string'
        ? body.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 12)
        : [];

    const alert = await createUserJobAlert({
      userId: req.dbUser!.id,
      title,
      roleQuery,
      location: typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '',
      workMode: typeof body.workMode === 'string' ? body.workMode.trim().slice(0, 30) : 'Any',
      experienceLevel:
        typeof body.experienceLevel === 'string' ? body.experienceLevel.trim().slice(0, 30) : 'All',
      skills,
      salaryMin:
        typeof body.salaryMin === 'number' && Number.isFinite(body.salaryMin) && body.salaryMin > 0
          ? Math.round(body.salaryMin)
          : null,
      employmentType:
        typeof body.employmentType === 'string' ? body.employmentType.trim().slice(0, 30) : 'All',
      notificationMethod,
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
    const body = req.body as { isActive?: unknown; notificationMethod?: unknown };
    if (!Number.isInteger(alertId)) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }
    const updates: { isActive?: boolean; notificationMethod?: string } = {};
    if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;
    if (
      typeof body.notificationMethod === 'string' &&
      ['in_app_digest', 'in_app_only', 'muted'].includes(body.notificationMethod)
    ) {
      updates.notificationMethod = body.notificationMethod;
    }
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: 'No valid alert fields to update.' });
      return;
    }

    const updated = await toggleUserJobAlert(req.dbUser!.id, alertId, updates);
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

// AI Resume Optimizer (supports Live Job OR Custom Job Description + Resume selection)
app.get('/api/optimizations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listUserOptimizations(req.dbUser!.id);
    res.json({ optimizations: items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load optimization history.';
    res.status(500).json({ error: message });
  }
});

app.post(
  '/api/optimizer/analyze',
  requireAuth,
  rateLimit('optimizer', 15),
  async (req: AuthRequest, res) => {
    try {
      const dbUser = req.dbUser!;
      const body = req.body as {
        resumeId?: unknown;
        job?: NormalizedJob;
        customJobTitle?: unknown;
        customCompanyName?: unknown;
        customJobDescription?: unknown;
        forceRegenerate?: boolean;
      };

      const allResumes = await listUserResumes(dbUser.id);
      const selectedResume =
        typeof body.resumeId === 'number'
          ? allResumes.find((r) => r.id === body.resumeId) || allResumes.find((r) => r.isActive) || allResumes[0]
          : allResumes.find((r) => r.isActive) || allResumes[0];

      if (!selectedResume) {
        res.status(400).json({
          error: 'Please build or upload a resume before running the AI Resume Optimizer.',
        });
        return;
      }

      let targetJob: Pick<
        NormalizedJob,
        | 'id'
        | 'title'
        | 'companyName'
        | 'location'
        | 'workMode'
        | 'jobType'
        | 'requiredSkills'
        | 'eligibilityCriteria'
        | 'experienceRequired'
        | 'description'
      >;

      if (body.job?.id) {
        targetJob = body.job;
      } else if (typeof body.customJobDescription === 'string' && body.customJobDescription.trim().length >= 40) {
        const jd = body.customJobDescription.trim();
        const title =
          typeof body.customJobTitle === 'string' && body.customJobTitle.trim()
            ? body.customJobTitle.trim().slice(0, 120)
            : 'Target Position';
        const company =
          typeof body.customCompanyName === 'string' && body.customCompanyName.trim()
            ? body.customCompanyName.trim().slice(0, 120)
            : 'Custom Target Company';
        const digest = crypto.createHash('sha1').update(`${title}|${company}|${jd.slice(0, 500)}`).digest('hex').slice(0, 12);

        targetJob = {
          id: `custom-${digest}`,
          title,
          companyName: company,
          location: 'Custom JD',
          workMode: 'Hybrid',
          jobType: 'Full-time',
          requiredSkills: [],
          eligibilityCriteria: [],
          experienceRequired: 'Per Job Description',
          description: jd,
        };
      } else {
        res.status(400).json({
          error: 'Please select a live job or paste at least 40 characters of a target job description.',
        });
        return;
      }

      if (!body.forceRegenerate) {
        const existing = await getOptimizationForJob(dbUser.id, selectedResume.id, targetJob.id);
        if (existing) {
          res.json({ optimization: existing });
          return;
        }
      }

      const rawCorpus =
        selectedResume.rawText && selectedResume.rawText.length > 40
          ? selectedResume.rawText
          : JSON.stringify(selectedResume.profile);

      const result = await optimizeResumeForJobWithGemini(
        selectedResume.profile,
        rawCorpus,
        targetJob
      );
      const initialDraft = buildInitialDraft(
        selectedResume.profile,
        result,
        (selectedResume.templateId as ResumeTemplateId) || 'executive'
      );

      const saved = await saveOptimizationForJob({
        userId: dbUser.id,
        resumeId: selectedResume.id,
        externalJobId: targetJob.id,
        jobTitle: targetJob.title,
        companyName: targetJob.companyName,
        optimizationData: result,
        tailoredResumeDraft: initialDraft,
      });

      res.json({ optimization: saved });
    } catch (error: unknown) {
      console.error('Optimizer error:', error);
      const message = error instanceof Error ? error.message : 'Failed to optimize resume for this job.';
      res.status(500).json({ error: message });
    }
  }
);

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
    console.log(`HireMe AI 2.0 server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
