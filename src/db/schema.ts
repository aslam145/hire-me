import { relations } from 'drizzle-orm';
import { boolean, integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import type {
  CandidateProfile,
  NormalizedJob,
  ResumeOptimizationResult,
  ResumeTemplateId,
  TailoredResumeDraft,
} from '../types/hireme.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  headline: text('headline'),
  location: text('location'),
  experienceLevel: text('experience_level'),
  workModePreference: text('work_mode_preference').default('Any'),
  expectedSalaryMin: integer('expected_salary_min'),
  preferredRoles: jsonb('preferred_roles').$type<string[]>().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const resumes = pgTable('resumes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull(),
  fileSize: integer('file_size').notNull(),
  rawText: text('raw_text').notNull(),
  analysisScore: integer('analysis_score').notNull().default(0),
  templateId: text('template_id').$type<ResumeTemplateId>().notNull().default('executive'),
  profile: jsonb('profile').$type<CandidateProfile>().notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const savedJobs = pgTable('saved_jobs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  externalJobId: text('external_job_id').notNull(),
  source: text('source').notNull(),
  jobData: jsonb('job_data').$type<NormalizedJob>().notNull(),
  isSaved: boolean('is_saved').notNull().default(false),
  status: text('status').notNull().default('Interested'),
  matchScore: integer('match_score'),
  notes: text('notes'),
  resumeIdUsed: integer('resume_id_used'),
  resumeNameUsed: text('resume_name_used'),
  followUpDate: text('follow_up_date'),
  appliedAt: timestamp('applied_at'),
  viewedAt: timestamp('viewed_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const jobAlerts = pgTable('job_alerts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  roleQuery: text('role_query').notNull(),
  location: text('location').default(''),
  workMode: text('work_mode').default('Any'),
  experienceLevel: text('experience_level').default('All'),
  skills: jsonb('skills').$type<string[]>().default([]),
  salaryMin: integer('salary_min'),
  employmentType: text('employment_type').default('All'),
  notificationMethod: text('notification_method').default('in_app_digest'),
  minMatchScore: integer('min_match_score').default(70),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const resumeOptimizations = pgTable('resume_optimizations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  resumeId: integer('resume_id')
    .references(() => resumes.id, { onDelete: 'cascade' })
    .notNull(),
  externalJobId: text('external_job_id').notNull(),
  jobTitle: text('job_title').notNull(),
  companyName: text('company_name').notNull(),
  optimizationData: jsonb('optimization_data').$type<ResumeOptimizationResult>().notNull(),
  tailoredResumeDraft: jsonb('tailored_resume_draft').$type<TailoredResumeDraft>(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  resumes: many(resumes),
  savedJobs: many(savedJobs),
  jobAlerts: many(jobAlerts),
  resumeOptimizations: many(resumeOptimizations),
}));

export const resumesRelations = relations(resumes, ({ one, many }) => ({
  user: one(users, {
    fields: [resumes.userId],
    references: [users.id],
  }),
  optimizations: many(resumeOptimizations),
}));

export const savedJobsRelations = relations(savedJobs, ({ one }) => ({
  user: one(users, {
    fields: [savedJobs.userId],
    references: [users.id],
  }),
}));

export const jobAlertsRelations = relations(jobAlerts, ({ one }) => ({
  user: one(users, {
    fields: [jobAlerts.userId],
    references: [users.id],
  }),
}));

export const resumeOptimizationsRelations = relations(resumeOptimizations, ({ one }) => ({
  user: one(users, {
    fields: [resumeOptimizations.userId],
    references: [users.id],
  }),
  resume: one(resumes, {
    fields: [resumeOptimizations.resumeId],
    references: [resumes.id],
  }),
}));
