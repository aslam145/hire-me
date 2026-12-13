import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { jobAlerts, resumeOptimizations, resumes, savedJobs } from './schema.ts';
import type {
  ApplicationStatus,
  CandidateProfile,
  NormalizedJob,
  ResumeOptimizationResult,
  ResumeTemplateId,
  TailoredResumeDraft,
} from '../types/hireme.ts';

export async function listUserResumes(userId: number) {
  try {
    return await db
      .select()
      .from(resumes)
      .where(eq(resumes.userId, userId))
      .orderBy(desc(resumes.createdAt));
  } catch (error) {
    console.error('listUserResumes error:', error);
    throw new Error('Unable to load resumes.', { cause: error });
  }
}

export async function getActiveResumeForUser(userId: number) {
  try {
    const active = await db
      .select()
      .from(resumes)
      .where(and(eq(resumes.userId, userId), eq(resumes.isActive, true)))
      .orderBy(desc(resumes.updatedAt))
      .limit(1);

    if (active.length > 0) return active[0];

    const latest = await db
      .select()
      .from(resumes)
      .where(eq(resumes.userId, userId))
      .orderBy(desc(resumes.createdAt))
      .limit(1);
    return latest[0] || null;
  } catch (error) {
    console.error('getActiveResumeForUser error:', error);
    throw new Error('Unable to load active resume.', { cause: error });
  }
}

export async function createResumeAndActivate(params: {
  userId: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  rawText: string;
  analysisScore: number;
  templateId?: ResumeTemplateId;
  profile: CandidateProfile;
}) {
  try {
    await db
      .update(resumes)
      .set({ isActive: false })
      .where(eq(resumes.userId, params.userId));

    const inserted = await db
      .insert(resumes)
      .values({
        userId: params.userId,
        fileName: params.fileName,
        fileType: params.fileType,
        fileSize: params.fileSize,
        rawText: params.rawText,
        analysisScore: params.analysisScore,
        templateId: params.templateId || 'executive',
        profile: params.profile,
        isActive: true,
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('createResumeAndActivate error:', error);
    throw new Error('Unable to save analyzed resume.', { cause: error });
  }
}

export async function activateUserResume(userId: number, resumeId: number) {
  try {
    const target = await db
      .select()
      .from(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .limit(1);

    if (target.length === 0) return null;

    await db.update(resumes).set({ isActive: false }).where(eq(resumes.userId, userId));

    const updated = await db
      .update(resumes)
      .set({ isActive: true, updatedAt: new Date() })
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning();

    return updated[0];
  } catch (error) {
    console.error('activateUserResume error:', error);
    throw new Error('Unable to switch active resume.', { cause: error });
  }
}

export function computeProfileCompletenessScore(profile: CandidateProfile): number {
  let score = 10;
  if (profile.fullName?.trim() && profile.email?.trim()) score += 10;
  if (profile.summary && profile.summary.trim().length > 40) score += 15;
  if ((profile.education || []).length > 0) score += 15;
  if (
    (profile.technicalSkills || []).length +
      (profile.programmingLanguages || []).length +
      (profile.toolsAndFrameworks || []).length >=
    4
  ) {
    score += 20;
  }
  if ((profile.experience || []).length + (profile.internships || []).length > 0) score += 15;
  if ((profile.projects || []).length > 0) score += 10;
  if ((profile.certifications || []).length + (profile.achievements || []).length > 0) score += 5;
  return Math.min(100, score);
}

export async function updateResumeProfileForUser(
  userId: number,
  resumeId: number,
  profile: CandidateProfile,
  options?: { templateId?: ResumeTemplateId; fileName?: string }
) {
  try {
    const completeness = computeProfileCompletenessScore(profile);
    const updated = await db
      .update(resumes)
      .set({
        profile,
        analysisScore: completeness,
        ...(options?.templateId ? { templateId: options.templateId } : {}),
        ...(options?.fileName ? { fileName: options.fileName } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning();

    return updated[0] || null;
  } catch (error) {
    console.error('updateResumeProfileForUser error:', error);
    throw new Error('Unable to update candidate profile.', { cause: error });
  }
}

export async function deleteUserResume(userId: number, resumeId: number) {
  try {
    const deleted = await db
      .delete(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId)))
      .returning();

    if (deleted.length > 0 && deleted[0].isActive) {
      const remaining = await db
        .select()
        .from(resumes)
        .where(eq(resumes.userId, userId))
        .orderBy(desc(resumes.createdAt))
        .limit(1);
      if (remaining.length > 0) {
        await db
          .update(resumes)
          .set({ isActive: true })
          .where(eq(resumes.id, remaining[0].id));
      }
    }
    return deleted[0] || null;
  } catch (error) {
    console.error('deleteUserResume error:', error);
    throw new Error('Unable to delete resume.', { cause: error });
  }
}

export async function listUserSavedJobs(userId: number) {
  try {
    return await db
      .select()
      .from(savedJobs)
      .where(eq(savedJobs.userId, userId))
      .orderBy(desc(savedJobs.viewedAt));
  } catch (error) {
    console.error('listUserSavedJobs error:', error);
    throw new Error('Unable to load tracked jobs.', { cause: error });
  }
}

export async function upsertSavedOrViewedJob(params: {
  userId: number;
  job: NormalizedJob;
  isSaved?: boolean;
  status?: ApplicationStatus;
  matchScore?: number | null;
  notes?: string | null;
  resumeIdUsed?: number | null;
  resumeNameUsed?: string | null;
  followUpDate?: string | null;
}) {
  try {
    const existing = await db
      .select()
      .from(savedJobs)
      .where(and(eq(savedJobs.userId, params.userId), eq(savedJobs.externalJobId, params.job.id)))
      .limit(1);

    const now = new Date();
    if (existing.length > 0) {
      const current = existing[0];
      const nextStatus = params.status ?? (current.status as ApplicationStatus);
      const updated = await db
        .update(savedJobs)
        .set({
          jobData: params.job,
          isSaved: params.isSaved !== undefined ? params.isSaved : current.isSaved,
          status: nextStatus,
          matchScore: params.matchScore !== undefined ? params.matchScore : current.matchScore,
          notes: params.notes !== undefined ? params.notes : current.notes,
          resumeIdUsed:
            params.resumeIdUsed !== undefined ? params.resumeIdUsed : current.resumeIdUsed,
          resumeNameUsed:
            params.resumeNameUsed !== undefined ? params.resumeNameUsed : current.resumeNameUsed,
          followUpDate:
            params.followUpDate !== undefined ? params.followUpDate : current.followUpDate,
          appliedAt: nextStatus === 'Applied' && !current.appliedAt ? now : current.appliedAt,
          viewedAt: now,
          updatedAt: now,
        })
        .where(eq(savedJobs.id, current.id))
        .returning();
      return updated[0];
    }

    const initialStatus = params.status ?? 'Interested';
    const inserted = await db
      .insert(savedJobs)
      .values({
        userId: params.userId,
        externalJobId: params.job.id,
        source: params.job.source,
        jobData: params.job,
        isSaved: params.isSaved ?? false,
        status: initialStatus,
        matchScore: params.matchScore ?? null,
        notes: params.notes ?? null,
        resumeIdUsed: params.resumeIdUsed ?? null,
        resumeNameUsed: params.resumeNameUsed ?? null,
        followUpDate: params.followUpDate ?? null,
        appliedAt: initialStatus === 'Applied' ? now : null,
        viewedAt: now,
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('upsertSavedOrViewedJob error:', error);
    throw new Error('Unable to update saved job state.', { cause: error });
  }
}

export async function removeSavedJob(userId: number, externalJobId: string) {
  try {
    const deleted = await db
      .delete(savedJobs)
      .where(and(eq(savedJobs.userId, userId), eq(savedJobs.externalJobId, externalJobId)))
      .returning();
    return deleted[0] || null;
  } catch (error) {
    console.error('removeSavedJob error:', error);
    throw new Error('Unable to remove job record.', { cause: error });
  }
}

export async function listUserJobAlerts(userId: number) {
  try {
    return await db
      .select()
      .from(jobAlerts)
      .where(eq(jobAlerts.userId, userId))
      .orderBy(desc(jobAlerts.createdAt));
  } catch (error) {
    console.error('listUserJobAlerts error:', error);
    throw new Error('Unable to load job alerts.', { cause: error });
  }
}

export async function createUserJobAlert(params: {
  userId: number;
  title: string;
  roleQuery: string;
  location: string;
  workMode: string;
  experienceLevel?: string;
  skills?: string[];
  salaryMin?: number | null;
  employmentType?: string;
  notificationMethod?: string;
  minMatchScore: number;
}) {
  try {
    const inserted = await db
      .insert(jobAlerts)
      .values({
        userId: params.userId,
        title: params.title,
        roleQuery: params.roleQuery,
        location: params.location,
        workMode: params.workMode,
        experienceLevel: params.experienceLevel || 'All',
        skills: params.skills || [],
        salaryMin: params.salaryMin ?? null,
        employmentType: params.employmentType || 'All',
        notificationMethod: params.notificationMethod || 'in_app_digest',
        minMatchScore: params.minMatchScore,
        isActive: true,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('createUserJobAlert error:', error);
    throw new Error('Unable to create job alert.', { cause: error });
  }
}

export async function toggleUserJobAlert(
  userId: number,
  alertId: number,
  updates: { isActive?: boolean; notificationMethod?: string }
) {
  try {
    const updated = await db
      .update(jobAlerts)
      .set(updates)
      .where(and(eq(jobAlerts.id, alertId), eq(jobAlerts.userId, userId)))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('toggleUserJobAlert error:', error);
    throw new Error('Unable to update job alert.', { cause: error });
  }
}

export async function deleteUserJobAlert(userId: number, alertId: number) {
  try {
    const deleted = await db
      .delete(jobAlerts)
      .where(and(eq(jobAlerts.id, alertId), eq(jobAlerts.userId, userId)))
      .returning();
    return deleted[0] || null;
  } catch (error) {
    console.error('deleteUserJobAlert error:', error);
    throw new Error('Unable to delete job alert.', { cause: error });
  }
}

export async function getOptimizationForJob(userId: number, resumeId: number, externalJobId: string) {
  try {
    const rows = await db
      .select()
      .from(resumeOptimizations)
      .where(
        and(
          eq(resumeOptimizations.userId, userId),
          eq(resumeOptimizations.resumeId, resumeId),
          eq(resumeOptimizations.externalJobId, externalJobId)
        )
      )
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('getOptimizationForJob error:', error);
    throw new Error('Unable to load resume optimization.', { cause: error });
  }
}

export async function listUserOptimizations(userId: number) {
  try {
    return await db
      .select()
      .from(resumeOptimizations)
      .where(eq(resumeOptimizations.userId, userId))
      .orderBy(desc(resumeOptimizations.updatedAt));
  } catch (error) {
    console.error('listUserOptimizations error:', error);
    throw new Error('Unable to load optimization history.', { cause: error });
  }
}

export async function saveOptimizationForJob(params: {
  userId: number;
  resumeId: number;
  externalJobId: string;
  jobTitle: string;
  companyName: string;
  optimizationData: ResumeOptimizationResult;
  tailoredResumeDraft?: TailoredResumeDraft | null;
}) {
  try {
    const existing = await getOptimizationForJob(
      params.userId,
      params.resumeId,
      params.externalJobId
    );
    if (existing) {
      const updated = await db
        .update(resumeOptimizations)
        .set({
          optimizationData: params.optimizationData,
          tailoredResumeDraft: params.tailoredResumeDraft ?? existing.tailoredResumeDraft,
          updatedAt: new Date(),
        })
        .where(eq(resumeOptimizations.id, existing.id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(resumeOptimizations)
      .values({
        userId: params.userId,
        resumeId: params.resumeId,
        externalJobId: params.externalJobId,
        jobTitle: params.jobTitle,
        companyName: params.companyName,
        optimizationData: params.optimizationData,
        tailoredResumeDraft: params.tailoredResumeDraft ?? null,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('saveOptimizationForJob error:', error);
    throw new Error('Unable to save resume optimization.', { cause: error });
  }
}
