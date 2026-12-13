export interface EducationItem {
  degree: string;
  institution: string;
  fieldOfStudy: string;
  graduationYear: string;
  gpaOrHonors?: string;
}

export interface ProjectItem {
  name: string;
  description: string;
  technologies: string[];
  highlights: string[];
}

export interface ExperienceItem {
  role: string;
  company: string;
  duration: string;
  isInternship: boolean;
  location?: string;
  highlights: string[];
}

export interface CustomResumeSection {
  id: string;
  title: string;
  items: string[];
}

export type ResumeTemplateId = 'executive' | 'modern' | 'ats_classic';

export interface CandidateProfile {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  experienceYears: number;
  isFresher: boolean;
  education: EducationItem[];
  technicalSkills: string[];
  softSkills: string[];
  programmingLanguages: string[];
  toolsAndFrameworks: string[];
  certifications: string[];
  projects: ProjectItem[];
  experience: ExperienceItem[];
  internships: ExperienceItem[];
  achievements: string[];
  languages: string[];
  customSections: CustomResumeSection[];
  careerInterests: string[];
  strengths: string[];
  missingSkills: string[];
  recommendedRoles: string[];
}

export interface ResumeRecord {
  id: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  rawText: string;
  analysisScore: number;
  templateId: ResumeTemplateId;
  profile: CandidateProfile;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';
export type JobType = 'Full-time' | 'Internship' | 'Contract' | 'Part-time';
export type ExperienceTier = 'Fresher' | 'Junior' | 'Mid-Level' | 'Senior' | 'Lead';
export type JobSector = 'Private' | 'Government' | 'Internship';

export type JobSourceName =
  | 'Company Career Pages'
  | 'Remotive'
  | 'Arbeitnow'
  | 'RemoteOK'
  | 'Jobicy'
  | 'Himalayas'
  | 'Working Nomads'
  | 'Adzuna'
  | 'Jooble'
  | 'USAJOBS';

export interface NormalizedJob {
  id: string;
  source: JobSourceName;
  sourceDetail?: string;
  title: string;
  companyName: string;
  companyLogo: string | null;
  description: string;
  requiredSkills: string[];
  eligibilityCriteria: string[];
  educationRequirement: string;
  experienceRequired: string;
  experienceTier: ExperienceTier;
  isFresherFriendly: boolean;
  sector: JobSector;
  salaryText: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  location: string;
  country: string;
  state: string;
  city: string;
  locality: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm?: number | null;
  workMode: WorkMode;
  jobType: JobType;
  category: string;
  publishedAt: string;
  applicationDeadline: string | null;
  isExpired: boolean;
  applyUrl: string;
}

export type MatchTier = 'Excellent Match' | 'Strong Match' | 'Moderate Match' | 'Skills Gap';

export interface CompatibilityBreakdown {
  overallScore: number;
  tier: MatchTier;
  matchingSkills: string[];
  missingSkills: string[];
  qualificationCompatibility: {
    score: number;
    status: string;
    explanation: string;
  };
  experienceCompatibility: {
    score: number;
    status: string;
    explanation: string;
  };
  skillsCompatibility: {
    score: number;
    explanation: string;
  };
  additionalRequirements: string[];
  recommendationReasons: string[];
  eligibilityDisclaimer: string;
  summaryExplanation: string;
}

export interface MatchedJob extends NormalizedJob {
  compatibility: CompatibilityBreakdown | null;
}

export type ApplicationStatus =
  | 'Saved'
  | 'Interested'
  | 'Applied'
  | 'Assessment'
  | 'Interview'
  | 'Selected'
  | 'Rejected';

export interface SavedJobRecord {
  id: number;
  externalJobId: string;
  source: string;
  jobData: NormalizedJob;
  isSaved: boolean;
  status: ApplicationStatus;
  matchScore: number | null;
  notes: string | null;
  resumeIdUsed: number | null;
  resumeNameUsed: string | null;
  followUpDate: string | null;
  appliedAt: string | null;
  viewedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobAlertRecord {
  id: number;
  title: string;
  roleQuery: string;
  location: string;
  workMode: string;
  experienceLevel: string;
  skills: string[];
  salaryMin: number | null;
  employmentType: string;
  notificationMethod: 'in_app_digest' | 'in_app_only' | 'muted';
  minMatchScore: number;
  isActive: boolean;
  createdAt: string;
}

export interface SuggestionItem {
  id: string;
  category: 'summary' | 'experience' | 'project' | 'keyword' | 'ats' | 'grammar';
  title: string;
  originalContent: string;
  suggestedContent: string;
  rationale: string;
  status: 'pending' | 'accepted' | 'rejected';
  editedContent?: string;
}

export interface ResumeOptimizationResult {
  relevanceScore: number;
  missingKeywords: string[];
  skillsToHighlight: string[];
  recommendedCertificationsOrSkills: string[];
  atsCompatibilityTips: string[];
  grammarAndSpellingIssues: string[];
  actionVerbSuggestions: string[];
  grammarAndFormattingTips: string[];
  summaryComparison: {
    original: string;
    suggested: string;
    rationale: string;
  };
  experienceComparisons: Array<{
    roleTitle: string;
    company: string;
    original: string;
    suggested: string;
    rationale: string;
  }>;
  projectComparisons: Array<{
    projectName: string;
    original: string;
    suggested: string;
    rationale: string;
  }>;
  suggestions: SuggestionItem[];
  projectedMatchIncrease: number;
}

export interface TailoredResumeDraft {
  templateId?: ResumeTemplateId;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  highlightedSkills: string[];
  technicalSkills?: string[];
  softSkills?: string[];
  experience: ExperienceItem[];
  internships?: ExperienceItem[];
  projects: ProjectItem[];
  education: EducationItem[];
  certifications: string[];
  achievements?: string[];
  languages?: string[];
  customSections?: CustomResumeSection[];
}

export interface UserProfileRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  headline: string | null;
  location: string | null;
  experienceLevel: string | null;
  workModePreference: string | null;
  expectedSalaryMin: number | null;
  preferredRoles: string[];
}

export interface GeoSuggestion {
  label: string;
  country: string;
  state: string;
  city: string;
  locality: string;
  lat: number;
  lon: number;
}
