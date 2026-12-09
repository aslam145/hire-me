import type { ExperienceTier, JobType, NormalizedJob, WorkMode } from '../types/hireme.ts';

const SKILL_DICTIONARY = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'SQL',
  'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'Node.js', 'Express', 'NestJS', 'Django', 'Flask', 'FastAPI', 'Spring Boot',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'GraphQL', 'REST API', 'gRPC',
  'AWS', 'Google Cloud', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'GitHub Actions', 'Linux',
  'Tailwind CSS', 'HTML', 'CSS', 'Sass', 'Figma', 'UI/UX', 'Design Systems',
  'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow', 'NLP', 'LLM', 'Data Analysis', 'Pandas', 'NumPy', 'Spark',
  'Tableau', 'Power BI', 'Excel', 'Git', 'Agile', 'Scrum', 'Jira', 'Product Management', 'SEO', 'Digital Marketing',
  'Communication', 'Leadership', 'Problem Solving', 'Team Collaboration', 'Project Management', 'Cybersecurity', 'Testing',
  'Jest', 'Playwright', 'Cypress', 'Microservices', 'Distributed Systems', 'React Native', 'Flutter',
];

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(html: string): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ');
  const stripped = withBreaks.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

function extractSkillsFromText(text: string, tags: string[] = []): string[] {
  const found = new Set<string>();
  for (const tag of tags) {
    const clean = tag.trim();
    if (clean && clean.length <= 36) {
      found.add(clean);
    }
  }

  const lower = text.toLowerCase();
  for (const skill of SKILL_DICTIONARY) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.add(skill);
    }
  }
  return Array.from(found).slice(0, 14);
}

function extractEligibilityCriteria(text: string, expText: string): string[] {
  const criteria: string[] = [];
  const lower = text.toLowerCase();
  if (/bachelor|b\.?s\.?|b\.?tech|undergraduate degree/i.test(lower)) {
    criteria.push("Bachelor's degree or equivalent practical experience");
  } else if (/master|m\.?s\.?|m\.?tech|phd/i.test(lower)) {
    criteria.push("Master's or advanced technical degree preferred");
  }
  if (expText) {
    criteria.push(`Experience: ${expText}`);
  }
  if (/authorized to work|work authorization|visa/i.test(lower)) {
    criteria.push('Valid work authorization in job region');
  }
  if (/portfolio|github|samples/i.test(lower)) {
    criteria.push('Portfolio or code samples recommended');
  }
  if (criteria.length === 0) {
    criteria.push('Relevant project or professional track record in required stack');
  }
  return criteria;
}

function inferExperience(title: string, description: string, rawLevel?: string): {
  experienceRequired: string;
  experienceTier: ExperienceTier;
  isFresherFriendly: boolean;
} {
  const combined = `${title} ${rawLevel || ''} ${description.slice(0, 1500)}`.toLowerCase();

  if (/\bintern\b|\binternship\b/.test(combined)) {
    return { experienceRequired: '0–1 years (Internship)', experienceTier: 'Fresher', isFresherFriendly: true };
  }
  if (/\bfresher\b|\bentry[- ]level\b|\bgraduate\b|\bnew grad\b|\btrainee\b/.test(combined)) {
    return { experienceRequired: '0–1 years (Entry Level)', experienceTier: 'Fresher', isFresherFriendly: true };
  }

  const yearsMatch = combined.match(/(\d+)\s*\+?\s*(?:to|-|–)?\s*(\d+)?\s*years?/);
  if (yearsMatch) {
    const minY = parseInt(yearsMatch[1], 10);
    if (minY <= 1) {
      return { experienceRequired: `${minY}–2 years`, experienceTier: 'Junior', isFresherFriendly: true };
    }
    if (minY <= 3) {
      return { experienceRequired: `${minY}+ years`, experienceTier: 'Mid-Level', isFresherFriendly: false };
    }
    if (minY <= 6) {
      return { experienceRequired: `${minY}+ years`, experienceTier: 'Senior', isFresherFriendly: false };
    }
    return { experienceRequired: `${minY}+ years`, experienceTier: 'Lead', isFresherFriendly: false };
  }

  if (/\bprincipal\b|\bstaff\b|\bhead of\b|\bdirector\b|\blead\b|\bvp\b/.test(title.toLowerCase())) {
    return { experienceRequired: '6+ years', experienceTier: 'Lead', isFresherFriendly: false };
  }
  if (/\bsenior\b|\bsr\.?\b/.test(title.toLowerCase())) {
    return { experienceRequired: '4+ years', experienceTier: 'Senior', isFresherFriendly: false };
  }
  if (/\bjunior\b|\bjr\.?\b|\bassociate\b/.test(title.toLowerCase())) {
    return { experienceRequired: '0–2 years', experienceTier: 'Junior', isFresherFriendly: true };
  }

  return { experienceRequired: '2–4 years', experienceTier: 'Mid-Level', isFresherFriendly: false };
}

function parseSalaryText(salaryStr: string | null | undefined): {
  salaryText: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
} {
  if (!salaryStr || !salaryStr.trim()) {
    return { salaryText: null, salaryMin: null, salaryMax: null, salaryCurrency: null };
  }
  const clean = salaryStr.trim();
  const nums = Array.from(clean.matchAll(/(\d[\d,]*)(k)?/gi)).map((m) => {
    const raw = parseInt(m[1].replace(/,/g, ''), 10);
    return m[2] ? raw * 1000 : raw;
  }).filter((n) => n >= 1000);

  const currency = clean.includes('€') ? 'EUR' : clean.includes('£') ? 'GBP' : 'USD';
  return {
    salaryText: clean,
    salaryMin: nums[0] || null,
    salaryMax: nums[1] || nums[0] || null,
    salaryCurrency: currency,
  };
}

function inferWorkMode(location: string, title: string, remoteFlag?: boolean): WorkMode {
  const combined = `${location} ${title}`.toLowerCase();
  if (remoteFlag || /\bremote\b|\banywhere\b|\bworldwide\b|\bwfh\b/.test(combined)) {
    return /\bhybrid\b/.test(combined) ? 'Hybrid' : 'Remote';
  }
  if (/\bhybrid\b/.test(combined)) return 'Hybrid';
  return 'On-site';
}

function inferJobType(title: string, rawType?: string): JobType {
  const combined = `${title} ${rawType || ''}`.toLowerCase();
  if (/\bintern\b|\binternship\b/.test(combined)) return 'Internship';
  if (/\bcontract\b|\bfreelance\b/.test(combined)) return 'Contract';
  if (/\bpart[- ]?time\b/.test(combined)) return 'Part-time';
  return 'Full-time';
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'HireMe-JobPlatform/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemotiveJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout('https://remotive.com/api/remote-jobs?limit=60')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(data.jobs) ? data.jobs : [];
    return list.map((j): NormalizedJob => {
      const title = String(j.title || 'Software Role');
      const desc = stripHtml(String(j.description || ''));
      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const exp = inferExperience(title, desc);
      const sal = parseSalaryText(j.salary ? String(j.salary) : null);
      const location = String(j.candidate_required_location || 'Remote');
      return {
        id: `remotive-${j.id}`,
        source: 'Remotive',
        title,
        companyName: String(j.company_name || 'Company'),
        companyLogo: j.company_logo ? String(j.company_logo) : null,
        description: desc,
        requiredSkills: extractSkillsFromText(`${title} ${desc}`, tags),
        eligibilityCriteria: extractEligibilityCriteria(desc, exp.experienceRequired),
        ...exp,
        ...sal,
        location,
        workMode: 'Remote',
        jobType: inferJobType(title, String(j.job_type || '')),
        category: String(j.category || 'Engineering'),
        publishedAt: String(j.publication_date || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://remotive.com'),
      };
    });
  } catch (err) {
    console.warn('Remotive API unavailable:', err);
    return [];
  }
}

async function fetchArbeitnowJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout('https://www.arbeitnow.com/api/job-board-api')) as {
      data?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(data.data) ? data.data.slice(0, 60) : [];
    return list.map((j): NormalizedJob => {
      const title = String(j.title || 'Open Position');
      const desc = stripHtml(String(j.description || ''));
      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const jobTypes = Array.isArray(j.job_types) ? j.job_types.map(String).join(' ') : '';
      const exp = inferExperience(title, desc);
      const location = String(j.location || 'Europe / Remote');
      const isRemote = Boolean(j.remote);
      const createdAtSec = typeof j.created_at === 'number' ? j.created_at : Date.now() / 1000;
      return {
        id: `arbeitnow-${String(j.slug || Math.random())}`,
        source: 'Arbeitnow',
        title,
        companyName: String(j.company_name || 'Company'),
        companyLogo: null,
        description: desc,
        requiredSkills: extractSkillsFromText(`${title} ${desc}`, tags),
        eligibilityCriteria: extractEligibilityCriteria(desc, exp.experienceRequired),
        ...exp,
        salaryText: null,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        location,
        workMode: inferWorkMode(location, title, isRemote),
        jobType: inferJobType(title, jobTypes),
        category: tags[0] || 'Technology',
        publishedAt: new Date(createdAtSec * 1000).toISOString(),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://www.arbeitnow.com'),
      };
    });
  } catch (err) {
    console.warn('Arbeitnow API unavailable:', err);
    return [];
  }
}

async function fetchRemoteOkJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout('https://remoteok.com/api')) as Array<
      Record<string, unknown>
    >;
    const list = Array.isArray(data)
      ? data.filter((j) => j && typeof j === 'object' && j.id && j.position).slice(0, 60)
      : [];
    return list.map((j): NormalizedJob => {
      const title = decodeHtmlEntities(String(j.position || 'Open Role'));
      const desc = stripHtml(String(j.description || ''));
      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const locationStr = String(j.location || 'Remote / Worldwide');
      const exp = inferExperience(title, desc);
      const minSal = typeof j.salary_min === 'number' && j.salary_min > 0 ? j.salary_min : null;
      const maxSal = typeof j.salary_max === 'number' && j.salary_max > 0 ? j.salary_max : null;
      const salaryText =
        minSal && maxSal
          ? `USD ${minSal.toLocaleString()} – ${maxSal.toLocaleString()}`
          : minSal
            ? `USD ${minSal.toLocaleString()}+`
            : null;
      return {
        id: `remoteok-${String(j.id)}`,
        source: 'RemoteOK',
        title,
        companyName: decodeHtmlEntities(String(j.company || 'Company')),
        companyLogo: j.company_logo ? String(j.company_logo) : null,
        description: desc,
        requiredSkills: extractSkillsFromText(`${title} ${desc}`, tags),
        eligibilityCriteria: extractEligibilityCriteria(desc, exp.experienceRequired),
        ...exp,
        salaryText,
        salaryMin: minSal,
        salaryMax: maxSal,
        salaryCurrency: salaryText ? 'USD' : null,
        location: locationStr,
        workMode: inferWorkMode(locationStr, title, true),
        jobType: inferJobType(title, tags.join(' ')),
        category: tags[0] || 'Engineering',
        publishedAt: String(j.date || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.apply_url || j.url || 'https://remoteok.com'),
      };
    });
  } catch (err) {
    console.warn('RemoteOK API unavailable:', err);
    return [];
  }
}

async function fetchJobicyJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout('https://jobicy.com/api/v2/remote-jobs?count=50')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(data.jobs) ? data.jobs : [];
    return list.map((j): NormalizedJob => {
      const title = decodeHtmlEntities(String(j.jobTitle || 'Remote Role'));
      const desc = stripHtml(String(j.jobDescription || j.jobExcerpt || ''));
      const level = String(j.jobLevel || '');
      const exp = inferExperience(title, desc, level);
      const minSal = j.annualSalaryMin ? Number(j.annualSalaryMin) : null;
      const maxSal = j.annualSalaryMax ? Number(j.annualSalaryMax) : null;
      const currency = j.salaryCurrency ? String(j.salaryCurrency) : 'USD';
      const salaryText =
        minSal && maxSal
          ? `${currency} ${minSal.toLocaleString()} – ${maxSal.toLocaleString()}`
          : minSal
            ? `${currency} ${minSal.toLocaleString()}+`
            : null;
      const industries = Array.isArray(j.jobIndustry) ? j.jobIndustry.map(decodeHtmlEntities) : [];
      const jobTypeArr = Array.isArray(j.jobType) ? j.jobType.map(String).join(' ') : String(j.jobType || '');
      return {
        id: `jobicy-${j.id}`,
        source: 'Jobicy',
        title,
        companyName: decodeHtmlEntities(String(j.companyName || 'Company')),
        companyLogo: j.companyLogo ? String(j.companyLogo) : null,
        description: desc,
        requiredSkills: extractSkillsFromText(`${title} ${desc}`, industries),
        eligibilityCriteria: extractEligibilityCriteria(desc, exp.experienceRequired),
        ...exp,
        salaryText,
        salaryMin: minSal,
        salaryMax: maxSal,
        salaryCurrency: salaryText ? currency : null,
        location: String(j.jobGeo || 'Remote / Worldwide'),
        workMode: 'Remote',
        jobType: inferJobType(title, jobTypeArr),
        category: industries[0] || 'Remote Tech',
        publishedAt: String(j.pubDate || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://jobicy.com'),
      };
    });
  } catch (err) {
    console.warn('Jobicy API unavailable:', err);
    return [];
  }
}

async function fetchHimalayasJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout('https://himalayas.app/jobs/api?limit=50')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(data.jobs) ? data.jobs : [];
    return list.map((j): NormalizedJob => {
      const title = String(j.title || 'Remote Opportunity');
      const desc = stripHtml(String(j.description || j.excerpt || ''));
      const categories = Array.isArray(j.categories) ? j.categories.map(String) : [];
      const seniority = Array.isArray(j.seniority) ? j.seniority.map(String).join(' ') : '';
      const exp = inferExperience(title, desc, seniority);
      const minSal = typeof j.minSalary === 'number' && j.minSalary > 0 ? j.minSalary : null;
      const maxSal = typeof j.maxSalary === 'number' && j.maxSalary > 0 ? j.maxSalary : null;
      const currency = j.currency ? String(j.currency) : 'USD';
      const salaryText =
        minSal && maxSal
          ? `${currency} ${minSal.toLocaleString()} – ${maxSal.toLocaleString()}`
          : minSal
            ? `${currency} ${minSal.toLocaleString()}+`
            : null;
      const locationRestrictions = Array.isArray(j.locationRestrictions)
        ? j.locationRestrictions.map(String)
        : [];
      const location = locationRestrictions.length > 0 ? locationRestrictions.join(', ') : 'Remote Worldwide';
      const pubTimestamp = typeof j.pubDate === 'number' ? new Date(j.pubDate * 1000).toISOString() : new Date().toISOString();
      const expiryTimestamp =
        typeof j.expiryDate === 'number' ? new Date(j.expiryDate * 1000).toISOString().slice(0, 10) : null;

      return {
        id: `himalayas-${String(j.guid || j.slug || Math.random())}`,
        source: 'Himalayas',
        title,
        companyName: String(j.companyName || 'Company'),
        companyLogo: j.companyLogo ? String(j.companyLogo) : null,
        description: desc,
        requiredSkills: extractSkillsFromText(`${title} ${desc}`, categories),
        eligibilityCriteria: extractEligibilityCriteria(desc, exp.experienceRequired),
        ...exp,
        salaryText,
        salaryMin: minSal,
        salaryMax: maxSal,
        salaryCurrency: salaryText ? currency : null,
        location,
        workMode: 'Remote',
        jobType: inferJobType(title, String(j.employmentType || '')),
        category: categories[0] || 'Engineering',
        publishedAt: pubTimestamp,
        applicationDeadline: expiryTimestamp,
        applyUrl: String(j.applicationLink || j.guid || 'https://himalayas.app'),
      };
    });
  } catch (err) {
    console.warn('Himalayas API unavailable:', err);
    return [];
  }
}

let cachedJobs: NormalizedJob[] = [];
let cacheTimestamp = 0;
const CACHE_TTL_MS = 10 * 60 * 1000;

export async function getLiveJobs(forceRefresh = false): Promise<NormalizedJob[]> {
  const now = Date.now();
  if (!forceRefresh && cachedJobs.length > 0 && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedJobs;
  }

  const results = await Promise.all([
    fetchRemotiveJobs(),
    fetchArbeitnowJobs(),
    fetchRemoteOkJobs(),
    fetchJobicyJobs(),
    fetchHimalayasJobs(),
  ]);

  const merged = results.flat();
  const dedupedMap = new Map<string, NormalizedJob>();
  for (const job of merged) {
    const key = `${job.title.toLowerCase()}::${job.companyName.toLowerCase()}`;
    if (!dedupedMap.has(key)) {
      dedupedMap.set(key, job);
    }
  }

  const unique = Array.from(dedupedMap.values()).sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  if (unique.length > 0) {
    cachedJobs = unique;
    cacheTimestamp = now;
  }

  return cachedJobs;
}
