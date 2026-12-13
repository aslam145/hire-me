import type {
  CandidateProfile,
  CompatibilityBreakdown,
  MatchTier,
  NormalizedJob,
} from '../types/hireme.ts';

const SKILL_ALIASES: Record<string, string[]> = {
  javascript: ['js', 'ecmascript', 'es6'],
  typescript: ['ts'],
  'node.js': ['nodejs', 'node'],
  react: ['reactjs', 'react.js'],
  'next.js': ['nextjs', 'next'],
  postgresql: ['postgres', 'psql'],
  mongodb: ['mongo'],
  kubernetes: ['k8s'],
  'google cloud': ['gcp', 'google cloud platform'],
  aws: ['amazon web services'],
  'ci/cd': ['cicd', 'github actions', 'jenkins', 'gitlab ci'],
  'rest api': ['restful', 'rest apis', 'rest'],
  'ui/ux': ['ux', 'ui', 'user experience', 'user interface'],
  python: ['py'],
  'c++': ['cpp'],
  'c#': ['csharp', '.net'],
  'machine learning': ['ml'],
  'artificial intelligence': ['ai', 'llm', 'generative ai'],
};

function normalizeSkill(skill: string): string {
  return skill.trim().toLowerCase();
}

function expandCandidateSkills(profile: CandidateProfile): Set<string> {
  const raw = [
    ...(profile.technicalSkills || []),
    ...(profile.programmingLanguages || []),
    ...(profile.toolsAndFrameworks || []),
    ...(profile.softSkills || []),
    ...(profile.projects || []).flatMap((p) => p.technologies || []),
  ];

  const expanded = new Set<string>();
  for (const item of raw) {
    const norm = normalizeSkill(item);
    if (!norm) continue;
    expanded.add(norm);
    for (const [canonical, aliases] of Object.entries(SKILL_ALIASES)) {
      if (norm === canonical || aliases.includes(norm)) {
        expanded.add(canonical);
        aliases.forEach((a) => expanded.add(a));
      }
    }
  }
  return expanded;
}

function skillMatches(candidateSkillSet: Set<string>, resumeCorpus: string, targetSkill: string): boolean {
  const norm = normalizeSkill(targetSkill);
  if (candidateSkillSet.has(norm)) return true;

  for (const [canonical, aliases] of Object.entries(SKILL_ALIASES)) {
    if ((norm === canonical || aliases.includes(norm)) && candidateSkillSet.has(canonical)) {
      return true;
    }
  }

  for (const cand of candidateSkillSet) {
    if (cand.length >= 3 && (cand.includes(norm) || norm.includes(cand))) {
      return true;
    }
  }

  const escaped = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return wordRe.test(resumeCorpus);
}

function getTier(score: number): MatchTier {
  if (score >= 95) return 'Excellent Match';
  if (score >= 80) return 'Strong Match';
  if (score >= 65) return 'Moderate Match';
  return 'Skills Gap';
}

export function calculateCompatibility(
  profile: CandidateProfile,
  job: NormalizedJob,
  preferences?: {
    workModePreference?: string | null;
    location?: string | null;
    expectedSalaryMin?: number | null;
  }
): CompatibilityBreakdown {
  const candidateSkills = expandCandidateSkills(profile);
  const resumeCorpus = [
    profile.headline,
    profile.summary,
    ...(profile.experience || []).flatMap((e) => [e.role, ...(e.highlights || [])]),
    ...(profile.internships || []).flatMap((e) => [e.role, ...(e.highlights || [])]),
    ...(profile.projects || []).flatMap((p) => [p.name, p.description, ...(p.highlights || [])]),
    ...(profile.education || []).map((ed) => `${ed.degree} ${ed.fieldOfStudy}`),
  ]
    .join(' ')
    .toLowerCase();

  // 1. Skills Compatibility (0 - 50 pts)
  const required = job.requiredSkills.length > 0 ? job.requiredSkills : [job.category];
  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of required) {
    if (skillMatches(candidateSkills, resumeCorpus, skill)) {
      matchingSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const skillRatio = required.length > 0 ? matchingSkills.length / required.length : 0.6;

  const titleWords = job.title
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'senior', 'junior', 'lead', 'remote'].includes(w));
  const roleContext = [
    profile.headline,
    ...(profile.recommendedRoles || []),
    ...(profile.careerInterests || []),
    ...(profile.experience || []).map((e) => e.role),
    ...(profile.internships || []).map((e) => e.role),
  ]
    .join(' ')
    .toLowerCase();
  const titleOverlap =
    titleWords.length > 0
      ? titleWords.filter((w) => roleContext.includes(w) || resumeCorpus.includes(w)).length / titleWords.length
      : 0.5;

  const skillsScoreRaw = Math.round((skillRatio * 0.78 + titleOverlap * 0.22) * 50);
  const skillsPercent = Math.round((skillsScoreRaw / 50) * 100);

  // 2. Experience Compatibility (0 - 25 pts)
  const candYears = profile.experienceYears || 0;
  let expScoreRaw = 20;
  let expStatus = 'Aligned';
  let expExplanation = '';

  const tierRanges: Record<string, [number, number]> = {
    Fresher: [0, 1],
    Junior: [0, 2.5],
    'Mid-Level': [2, 5],
    Senior: [4, 9],
    Lead: [6, 15],
  };
  const [minReq, maxReq] = tierRanges[job.experienceTier] || [2, 5];

  if (candYears >= minReq && candYears <= maxReq + 2) {
    expScoreRaw = 25;
    expStatus = 'Strong Fit';
    expExplanation = `Your ${candYears.toFixed(1)} years of experience align directly with ${job.experienceTier} (${job.experienceRequired}) expectations.`;
  } else if (candYears > maxReq + 2) {
    expScoreRaw = 21;
    expStatus = 'Exceeds Requirement';
    expExplanation = `You bring ${candYears.toFixed(1)} years of experience, exceeding the ${job.experienceRequired} target.`;
  } else if (minReq - candYears <= 1.5) {
    expScoreRaw = 17;
    expStatus = 'Close Fit';
    expExplanation = `Role expects ${job.experienceRequired}; with ${candYears.toFixed(1)} years, internships and projects can bridge the gap.`;
  } else {
    expScoreRaw = 8;
    expStatus = 'Experience Gap';
    expExplanation = `Role targets ${job.experienceRequired} (${job.experienceTier}), whereas your resume reflects ${candYears.toFixed(1)} years.`;
  }
  const experiencePercent = Math.round((expScoreRaw / 25) * 100);

  // 3. Qualification & Education Compatibility (0 - 15 pts)
  let qualScoreRaw = 12;
  let qualStatus = 'Qualified';
  let qualExplanation = '';

  const hasDegree = (profile.education || []).length > 0;
  const degreeText = (profile.education || []).map((e) => `${e.degree} ${e.fieldOfStudy}`).join(' ').toLowerCase();
  const needsAdvanced = job.eligibilityCriteria.some((c) => /master|phd|advanced/i.test(c));
  const needsBachelors = job.eligibilityCriteria.some((c) => /bachelor|degree/i.test(c));

  if (hasDegree && (!needsAdvanced || /master|m\.s|m\.tech|phd/i.test(degreeText))) {
    qualScoreRaw = 15;
    qualStatus = 'Meets Criteria';
    qualExplanation = `Education (${profile.education[0].degree}${profile.education[0].fieldOfStudy ? ` in ${profile.education[0].fieldOfStudy}` : ''}) supports stated academic requirements.`;
  } else if (hasDegree) {
    qualScoreRaw = 12;
    qualStatus = 'Mostly Met';
    qualExplanation = `Your academic background (${profile.education[0].degree}) supports core requirements; advanced specialization may be optional.`;
  } else if (!needsBachelors && !needsAdvanced) {
    qualScoreRaw = 11;
    qualStatus = 'Skills-First';
    qualExplanation = 'No strict degree gate detected; practical skills and projects carry primary weight.';
  } else {
    qualScoreRaw = 7;
    qualStatus = 'Review Criteria';
    qualExplanation = 'Posting prefers formal degree credentials; verify eligibility on the official job page.';
  }
  const qualPercent = Math.round((qualScoreRaw / 15) * 100);

  // 4. Work Mode, Location & Salary Fit (0 - 10 pts)
  let prefScoreRaw = 8;
  const additionalRequirements: string[] = [];

  if (preferences?.workModePreference && preferences.workModePreference !== 'Any') {
    if (preferences.workModePreference === job.workMode) {
      prefScoreRaw += 2;
    } else {
      prefScoreRaw -= 3;
      additionalRequirements.push(`Work mode is ${job.workMode} (your preference: ${preferences.workModePreference})`);
    }
  } else {
    prefScoreRaw = 9;
  }

  if (preferences?.location) {
    const prefLoc = preferences.location.toLowerCase();
    const jobLoc = `${job.location} ${job.country} ${job.city}`.toLowerCase();
    if (job.workMode === 'Remote' || jobLoc.includes(prefLoc) || prefLoc.includes(job.city.toLowerCase())) {
      prefScoreRaw = Math.min(10, prefScoreRaw + 1);
    }
  }

  if (
    preferences?.expectedSalaryMin &&
    job.salaryMax &&
    job.salaryMax < preferences.expectedSalaryMin
  ) {
    prefScoreRaw -= 2;
    additionalRequirements.push(
      `Listed max salary (${job.salaryText}) is below your target minimum ($${preferences.expectedSalaryMin.toLocaleString()})`
    );
  }

  if (job.eligibilityCriteria.some((c) => /authorization|visa/i.test(c))) {
    additionalRequirements.push('Confirm regional work authorization eligibility');
  }
  if (additionalRequirements.length === 0) {
    additionalRequirements.push(`Location & work mode (${job.workMode} · ${job.location}) align cleanly`);
  }

  prefScoreRaw = Math.max(0, Math.min(10, prefScoreRaw));

  const overallScore = Math.max(
    18,
    Math.min(100, skillsScoreRaw + expScoreRaw + qualScoreRaw + prefScoreRaw)
  );
  const tier = getTier(overallScore);

  const skillsExplanation =
    matchingSkills.length > 0
      ? `Matched ${matchingSkills.length} of ${required.length} key skills (${matchingSkills.slice(0, 5).join(', ')})${missingSkills.length > 0 ? `; missing ${missingSkills.slice(0, 4).join(', ')}` : ''}.`
      : `Limited direct keyword overlap with ${required.slice(0, 4).join(', ')}.`;

  const recommendationReasons: string[] = [];
  if (matchingSkills.length > 0) {
    recommendationReasons.push(`Direct skill alignment on ${matchingSkills.slice(0, 4).join(', ')}.`);
  }
  if (titleOverlap >= 0.4) {
    recommendationReasons.push(`Job title "${job.title}" matches your target roles and experience.`);
  }
  if (expStatus === 'Strong Fit' || expStatus === 'Exceeds Requirement') {
    recommendationReasons.push(expExplanation);
  }
  if (job.isFresherFriendly && profile.isFresher) {
    recommendationReasons.push('Marked fresher / entry-level friendly, matching your career stage.');
  }
  if (recommendationReasons.length === 0) {
    recommendationReasons.push('Adjacent domain opportunity where transferable fundamentals apply.');
  }

  const summaryExplanation = `${tier} (${overallScore}%): ${skillsExplanation} ${expExplanation}`;

  return {
    overallScore,
    tier,
    matchingSkills,
    missingSkills,
    qualificationCompatibility: {
      score: qualPercent,
      status: qualStatus,
      explanation: qualExplanation,
    },
    experienceCompatibility: {
      score: experiencePercent,
      status: expStatus,
      explanation: expExplanation,
    },
    skillsCompatibility: {
      score: skillsPercent,
      explanation: skillsExplanation,
    },
    additionalRequirements,
    recommendationReasons,
    eligibilityDisclaimer:
      'AI match estimates compare your resume against job text and do not guarantee formal employer eligibility. Always confirm criteria on the official application page.',
    summaryExplanation,
  };
}
