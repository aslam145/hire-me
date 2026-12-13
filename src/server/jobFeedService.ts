import type {
  ExperienceTier,
  JobSector,
  JobSourceName,
  JobType,
  NormalizedJob,
  WorkMode,
} from '../types/hireme.ts';
import { parseJobLocation } from './geoService.ts';

const SKILL_DICTIONARY = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'SQL',
  'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'Node.js', 'Express', 'NestJS', 'Django', 'Flask', 'FastAPI', 'Spring Boot',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'GraphQL', 'REST API', 'gRPC',
  'AWS', 'Google Cloud', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'GitHub Actions', 'Linux',
  'Tailwind CSS', 'HTML', 'CSS', 'Sass', 'Figma', 'UI/UX', 'Design Systems',
  'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow', 'NLP', 'LLM', 'Data Analysis', 'Pandas', 'NumPy', 'Spark',
  'Tableau', 'Power BI', 'Excel', 'Git', 'Agile', 'Scrum', 'Jira', 'Product Management', 'SEO', 'Digital Marketing',
  'Communication', 'Leadership', 'Problem Solving', 'Team Collaboration', 'Project Management', 'Cybersecurity', 'Testing',
  'Jest', 'Playwright', 'Cypress', 'Microservices', 'Distributed Systems', 'React Native', 'Flutter', 'Snowflake', 'Databricks',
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

function extractEducationRequirement(text: string): string {
  const lower = text.toLowerCase();
  if (/ph\.?d|doctorate/i.test(lower)) return 'PhD / Doctorate';
  if (/master|m\.?s\.?|m\.?tech|mba/i.test(lower)) return "Master's Degree";
  if (/bachelor|b\.?s\.?|b\.?tech|b\.?e\.?|undergraduate|graduate degree/i.test(lower)) {
    return "Bachelor's Degree";
  }
  if (/diploma|associate degree/i.test(lower)) return 'Diploma / Associate';
  return 'Any / Skills-Based';
}

function extractEligibilityCriteria(text: string, expText: string, eduReq: string): string[] {
  const criteria: string[] = [];
  const lower = text.toLowerCase();
  if (eduReq !== 'Any / Skills-Based') {
    criteria.push(`${eduReq} or equivalent practical experience`);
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
  const nums = Array.from(clean.matchAll(/(\d[\d,]*)(k)?/gi))
    .map((m) => {
      const raw = parseInt(m[1].replace(/,/g, ''), 10);
      return m[2] ? raw * 1000 : raw;
    })
    .filter((n) => n >= 1000);

  const currency = clean.includes('₹') || clean.includes('INR')
    ? 'INR'
    : clean.includes('€')
      ? 'EUR'
      : clean.includes('£')
        ? 'GBP'
        : 'USD';

  return {
    salaryText: clean,
    salaryMin: nums[0] || null,
    salaryMax: nums[1] || nums[0] || null,
    salaryCurrency: currency,
  };
}

function inferWorkMode(location: string, title: string, remoteFlag?: boolean): WorkMode {
  const combined = `${location} ${title}`.toLowerCase();
  if (/\bhybrid\b/.test(combined)) return 'Hybrid';
  if (remoteFlag || /\bremote\b|\banywhere\b|\bworldwide\b|\bwfh\b/.test(combined)) {
    return 'Remote';
  }
  return 'On-site';
}

function inferJobType(title: string, rawType?: string): JobType {
  const combined = `${title} ${rawType || ''}`.toLowerCase();
  if (/\bintern\b|\binternship\b/.test(combined)) return 'Internship';
  if (/\bcontract\b|\bfreelance\b/.test(combined)) return 'Contract';
  if (/\bpart[- ]?time\b/.test(combined)) return 'Part-time';
  return 'Full-time';
}

function inferSector(jobType: JobType, title: string, source: JobSourceName): JobSector {
  if (source === 'USAJOBS' || /\bgovernment\b|\bpublic sector\b|\bfederal\b/i.test(title)) {
    return 'Government';
  }
  if (jobType === 'Internship') return 'Internship';
  return 'Private';
}

function checkIsExpired(deadline: string | null, description: string): boolean {
  if (deadline) {
    const dt = new Date(deadline);
    if (!Number.isNaN(dt.getTime()) && dt.getTime() < Date.now()) {
      return true;
    }
  }
  return /\bposition filled\b|\bno longer accepting applications\b|\bjob expired\b/i.test(
    description.slice(0, 400)
  );
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs = 8000,
  init: RequestInit = {}
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'HireMe-AI-2.0/1.0',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function buildNormalizedJob(params: {
  id: string;
  source: JobSourceName;
  sourceDetail?: string;
  title: string;
  companyName: string;
  companyLogo: string | null;
  description: string;
  tags?: string[];
  rawLevel?: string;
  rawJobType?: string;
  salaryStr?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  location: string;
  remoteFlag?: boolean;
  category: string;
  publishedAt: string;
  applicationDeadline: string | null;
  applyUrl: string;
}): NormalizedJob {
  const exp = inferExperience(params.title, params.description, params.rawLevel);
  const eduReq = extractEducationRequirement(`${params.title} ${params.description}`);
  const jobType = inferJobType(params.title, params.rawJobType);
  const workMode = inferWorkMode(params.location, params.title, params.remoteFlag);
  const geo = parseJobLocation(params.location);

  let salaryText = params.salaryStr || null;
  let salaryMin = params.salaryMin ?? null;
  let salaryMax = params.salaryMax ?? null;
  let salaryCurrency = params.salaryCurrency ?? null;

  if (!salaryMin && !salaryMax && salaryText) {
    const parsedSal = parseSalaryText(salaryText);
    salaryText = parsedSal.salaryText;
    salaryMin = parsedSal.salaryMin;
    salaryMax = parsedSal.salaryMax;
    salaryCurrency = parsedSal.salaryCurrency;
  } else if ((salaryMin || salaryMax) && !salaryText) {
    const cur = salaryCurrency || 'USD';
    salaryText =
      salaryMin && salaryMax
        ? `${cur} ${salaryMin.toLocaleString()} – ${salaryMax.toLocaleString()}`
        : `${cur} ${(salaryMin || salaryMax)!.toLocaleString()}+`;
  }

  return {
    id: params.id,
    source: params.source,
    sourceDetail: params.sourceDetail,
    title: params.title,
    companyName: params.companyName,
    companyLogo: params.companyLogo,
    description: params.description,
    requiredSkills: extractSkillsFromText(
      `${params.title} ${params.description}`,
      params.tags || []
    ),
    eligibilityCriteria: extractEligibilityCriteria(params.description, exp.experienceRequired, eduReq),
    educationRequirement: eduReq,
    ...exp,
    sector: inferSector(jobType, params.title, params.source),
    salaryText,
    salaryMin,
    salaryMax,
    salaryCurrency,
    location: params.location || 'Remote',
    country: geo.country,
    state: geo.state,
    city: geo.city,
    locality: geo.locality,
    latitude: geo.latitude,
    longitude: geo.longitude,
    workMode,
    jobType,
    category: params.category || 'Engineering',
    publishedAt: params.publishedAt,
    applicationDeadline: params.applicationDeadline,
    isExpired: checkIsExpired(params.applicationDeadline, params.description),
    applyUrl: params.applyUrl,
  };
}

async function fetchRemotiveJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout('https://remotive.com/api/remote-jobs?limit=60')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(data.jobs) ? data.jobs : [];
    return list.map((j) =>
      buildNormalizedJob({
        id: `remotive-${j.id}`,
        source: 'Remotive',
        title: String(j.title || 'Software Role'),
        companyName: String(j.company_name || 'Company'),
        companyLogo: j.company_logo ? String(j.company_logo) : null,
        description: stripHtml(String(j.description || '')),
        tags: Array.isArray(j.tags) ? j.tags.map(String) : [],
        rawJobType: String(j.job_type || ''),
        salaryStr: j.salary ? String(j.salary) : null,
        location: String(j.candidate_required_location || 'Remote'),
        remoteFlag: true,
        category: String(j.category || 'Engineering'),
        publishedAt: String(j.publication_date || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://remotive.com'),
      })
    );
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
    return list.map((j) => {
      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const jobTypes = Array.isArray(j.job_types) ? j.job_types.map(String).join(' ') : '';
      const createdAtSec = typeof j.created_at === 'number' ? j.created_at : Date.now() / 1000;
      return buildNormalizedJob({
        id: `arbeitnow-${String(j.slug || Math.random())}`,
        source: 'Arbeitnow',
        title: String(j.title || 'Open Position'),
        companyName: String(j.company_name || 'Company'),
        companyLogo: null,
        description: stripHtml(String(j.description || '')),
        tags,
        rawJobType: jobTypes,
        location: String(j.location || 'Germany / Remote'),
        remoteFlag: Boolean(j.remote),
        category: tags[0] || 'Technology',
        publishedAt: new Date(createdAtSec * 1000).toISOString(),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://www.arbeitnow.com'),
      });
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
    return list.map((j) => {
      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const minSal = typeof j.salary_min === 'number' && j.salary_min > 0 ? j.salary_min : null;
      const maxSal = typeof j.salary_max === 'number' && j.salary_max > 0 ? j.salary_max : null;
      return buildNormalizedJob({
        id: `remoteok-${String(j.id)}`,
        source: 'RemoteOK',
        title: decodeHtmlEntities(String(j.position || 'Open Role')),
        companyName: decodeHtmlEntities(String(j.company || 'Company')),
        companyLogo: j.company_logo ? String(j.company_logo) : null,
        description: stripHtml(String(j.description || '')),
        tags,
        rawJobType: tags.join(' '),
        salaryMin: minSal,
        salaryMax: maxSal,
        salaryCurrency: minSal || maxSal ? 'USD' : null,
        location: String(j.location || 'Remote / Worldwide'),
        remoteFlag: true,
        category: tags[0] || 'Engineering',
        publishedAt: String(j.date || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.apply_url || j.url || 'https://remoteok.com'),
      });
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
    return list.map((j) => {
      const industries = Array.isArray(j.jobIndustry) ? j.jobIndustry.map(decodeHtmlEntities) : [];
      const jobTypeArr = Array.isArray(j.jobType) ? j.jobType.map(String).join(' ') : String(j.jobType || '');
      const minSal = j.annualSalaryMin ? Number(j.annualSalaryMin) : null;
      const maxSal = j.annualSalaryMax ? Number(j.annualSalaryMax) : null;
      const currency = j.salaryCurrency ? String(j.salaryCurrency) : 'USD';
      return buildNormalizedJob({
        id: `jobicy-${j.id}`,
        source: 'Jobicy',
        title: decodeHtmlEntities(String(j.jobTitle || 'Remote Role')),
        companyName: decodeHtmlEntities(String(j.companyName || 'Company')),
        companyLogo: j.companyLogo ? String(j.companyLogo) : null,
        description: stripHtml(String(j.jobDescription || j.jobExcerpt || '')),
        tags: industries,
        rawLevel: String(j.jobLevel || ''),
        rawJobType: jobTypeArr,
        salaryMin: minSal,
        salaryMax: maxSal,
        salaryCurrency: minSal || maxSal ? currency : null,
        location: String(j.jobGeo || 'Remote / Worldwide'),
        remoteFlag: true,
        category: industries[0] || 'Remote Tech',
        publishedAt: String(j.pubDate || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://jobicy.com'),
      });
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
    return list.map((j) => {
      const categories = Array.isArray(j.categories) ? j.categories.map(String) : [];
      const seniority = Array.isArray(j.seniority) ? j.seniority.map(String).join(' ') : '';
      const minSal = typeof j.minSalary === 'number' && j.minSalary > 0 ? j.minSalary : null;
      const maxSal = typeof j.maxSalary === 'number' && j.maxSalary > 0 ? j.maxSalary : null;
      const currency = j.currency ? String(j.currency) : 'USD';
      const locationRestrictions = Array.isArray(j.locationRestrictions)
        ? j.locationRestrictions.map(String)
        : [];
      const pubTimestamp =
        typeof j.pubDate === 'number' ? new Date(j.pubDate * 1000).toISOString() : new Date().toISOString();
      const expiryTimestamp =
        typeof j.expiryDate === 'number' ? new Date(j.expiryDate * 1000).toISOString().slice(0, 10) : null;

      return buildNormalizedJob({
        id: `himalayas-${String(j.guid || j.slug || Math.random())}`,
        source: 'Himalayas',
        title: String(j.title || 'Remote Opportunity'),
        companyName: String(j.companyName || 'Company'),
        companyLogo: j.companyLogo ? String(j.companyLogo) : null,
        description: stripHtml(String(j.description || j.excerpt || '')),
        tags: categories,
        rawLevel: seniority,
        rawJobType: String(j.employmentType || ''),
        salaryMin: minSal,
        salaryMax: maxSal,
        salaryCurrency: minSal || maxSal ? currency : null,
        location: locationRestrictions.length > 0 ? locationRestrictions.join(', ') : 'Remote Worldwide',
        remoteFlag: true,
        category: categories[0] || 'Engineering',
        publishedAt: pubTimestamp,
        applicationDeadline: expiryTimestamp,
        applyUrl: String(j.applicationLink || j.guid || 'https://himalayas.app'),
      });
    });
  } catch (err) {
    console.warn('Himalayas API unavailable:', err);
    return [];
  }
}

async function fetchWorkingNomadsJobs(): Promise<NormalizedJob[]> {
  try {
    const data = (await fetchJsonWithTimeout(
      'https://www.workingnomads.com/api/exposed_jobs/'
    )) as Array<Record<string, unknown>>;
    const list = Array.isArray(data) ? data.slice(0, 40) : [];
    return list.map((j, idx) => {
      const tags = String(j.tags || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return buildNormalizedJob({
        id: `workingnomads-${String(j.url || idx).slice(-32)}`,
        source: 'Working Nomads',
        title: decodeHtmlEntities(String(j.title || 'Remote Role')),
        companyName: decodeHtmlEntities(String(j.company_name || 'Company')),
        companyLogo: null,
        description: stripHtml(String(j.description || '')),
        tags,
        location: String(j.location || 'Remote / Worldwide'),
        remoteFlag: true,
        category: String(j.category_name || 'Development'),
        publishedAt: String(j.pub_date || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.url || 'https://www.workingnomads.com/jobs'),
      });
    });
  } catch (err) {
    console.warn('Working Nomads API unavailable:', err);
    return [];
  }
}

const GREENHOUSE_COMPANY_BOARDS = [
  { slug: 'databricks', company: 'Databricks' },
  { slug: 'stripe', company: 'Stripe' },
  { slug: 'cloudflare', company: 'Cloudflare' },
  { slug: 'gitlab', company: 'GitLab' },
  { slug: 'figma', company: 'Figma' },
];

async function fetchCompanyCareerPages(): Promise<NormalizedJob[]> {
  const boardResults = await Promise.all(
    GREENHOUSE_COMPANY_BOARDS.map(async ({ slug, company }) => {
      try {
        const data = (await fetchJsonWithTimeout(
          `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
          9000
        )) as { jobs?: Array<Record<string, unknown>> };
        const list = Array.isArray(data.jobs) ? data.jobs : [];
        // Prioritize India / Asia / Internship / Engineering diversity + latest roles up to 45 per company
        const prioritized = [...list]
          .sort((a, b) => {
            const locA = String((a.location as Record<string, unknown> | undefined)?.name || '').toLowerCase();
            const locB = String((b.location as Record<string, unknown> | undefined)?.name || '').toLowerCase();
            const indiaA = locA.includes('india') || locA.includes('bengaluru') || locA.includes('hyderabad') ? 1 : 0;
            const indiaB = locB.includes('india') || locB.includes('bengaluru') || locB.includes('hyderabad') ? 1 : 0;
            if (indiaB !== indiaA) return indiaB - indiaA;
            return (
              new Date(String(b.updated_at || 0)).getTime() -
              new Date(String(a.updated_at || 0)).getTime()
            );
          })
          .slice(0, 45);

        return prioritized.map((j) => {
          const locObj = (j.location || {}) as Record<string, unknown>;
          const depts = Array.isArray(j.departments)
            ? (j.departments as Array<Record<string, unknown>>).map((d) => String(d.name || '')).filter(Boolean)
            : [];
          const locName = String(locObj.name || 'Global');
          return buildNormalizedJob({
            id: `company-${slug}-${j.id}`,
            source: 'Company Career Pages',
            sourceDetail: `${company} Careers`,
            title: decodeHtmlEntities(String(j.title || 'Open Role')),
            companyName: company,
            companyLogo: null,
            description: stripHtml(String(j.content || j.title || '')),
            tags: depts,
            location: locName,
            remoteFlag: /remote/i.test(locName),
            category: depts[0] || 'Engineering',
            publishedAt: String(j.updated_at || j.first_published || new Date().toISOString()),
            applicationDeadline: null,
            applyUrl: String(j.absolute_url || `https://boards.greenhouse.io/${slug}`),
          });
        });
      } catch (err) {
        console.warn(`Company board (${company}) unavailable:`, err);
        return [];
      }
    })
  );

  return boardResults.flat();
}

async function fetchAdzunaJobsIfConfigured(): Promise<NormalizedJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];

  try {
    const countries = ['in', 'us', 'gb'];
    const calls = await Promise.all(
      countries.map(async (cc) => {
        const url = `https://api.adzuna.com/v1/api/jobs/${cc}/search/1?app_id=${encodeURIComponent(
          appId
        )}&app_key=${encodeURIComponent(appKey)}&results_per_page=25&content-type=application/json`;
        const data = (await fetchJsonWithTimeout(url, 7000)) as {
          results?: Array<Record<string, unknown>>;
        };
        const list = Array.isArray(data.results) ? data.results : [];
        return list.map((j) => {
          const comp = (j.company || {}) as Record<string, unknown>;
          const loc = (j.location || {}) as Record<string, unknown>;
          const cat = (j.category || {}) as Record<string, unknown>;
          return buildNormalizedJob({
            id: `adzuna-${cc}-${j.id}`,
            source: 'Adzuna',
            title: String(j.title || 'Open Role'),
            companyName: String(comp.display_name || 'Company'),
            companyLogo: null,
            description: stripHtml(String(j.description || '')),
            rawJobType: String(j.contract_time || j.contract_type || ''),
            salaryMin: typeof j.salary_min === 'number' ? Math.round(j.salary_min) : null,
            salaryMax: typeof j.salary_max === 'number' ? Math.round(j.salary_max) : null,
            salaryCurrency: cc === 'in' ? 'INR' : cc === 'gb' ? 'GBP' : 'USD',
            location: String(loc.display_name || cc.toUpperCase()),
            category: String(cat.label || 'General'),
            publishedAt: String(j.created || new Date().toISOString()),
            applicationDeadline: null,
            applyUrl: String(j.redirect_url || 'https://www.adzuna.com'),
          });
        });
      })
    );
    return calls.flat();
  } catch (err) {
    console.warn('Adzuna API unavailable:', err);
    return [];
  }
}

async function fetchJoobleJobsIfConfigured(): Promise<NormalizedJob[]> {
  const apiKey = process.env.JOOBLE_API_KEY;
  if (!apiKey) return [];

  try {
    const data = (await fetchJsonWithTimeout(`https://jooble.org/api/${encodeURIComponent(apiKey)}`, 7000, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: 'software developer analyst', location: '' }),
    })) as { jobs?: Array<Record<string, unknown>> };
    const list = Array.isArray(data.jobs) ? data.jobs.slice(0, 30) : [];
    return list.map((j, idx) =>
      buildNormalizedJob({
        id: `jooble-${String(j.id || idx)}`,
        source: 'Jooble',
        title: String(j.title || 'Open Role'),
        companyName: String(j.company || 'Company'),
        companyLogo: null,
        description: stripHtml(String(j.snippet || '')),
        rawJobType: String(j.type || ''),
        salaryStr: j.salary ? String(j.salary) : null,
        location: String(j.location || 'Global'),
        category: 'General',
        publishedAt: String(j.updated || new Date().toISOString()),
        applicationDeadline: null,
        applyUrl: String(j.link || 'https://jooble.org'),
      })
    );
  } catch (err) {
    console.warn('Jooble API unavailable:', err);
    return [];
  }
}

async function fetchUsaJobsIfConfigured(): Promise<NormalizedJob[]> {
  const apiKey = process.env.USAJOBS_API_KEY;
  const userAgent = process.env.USAJOBS_USER_AGENT;
  if (!apiKey || !userAgent) return [];

  try {
    const data = (await fetchJsonWithTimeout(
      'https://data.usajobs.gov/api/search?ResultsPerPage=25',
      7000,
      {
        headers: {
          'Authorization-Key': apiKey,
          'User-Agent': userAgent,
        },
      }
    )) as { SearchResult?: { SearchResultItems?: Array<Record<string, unknown>> } };
    const items = data.SearchResult?.SearchResultItems || [];
    return items.map((item) => {
      const desc = (item.MatchedObjectDescriptor || {}) as Record<string, unknown>;
      const remun = Array.isArray(desc.PositionRemuneration)
        ? ((desc.PositionRemuneration[0] || {}) as Record<string, unknown>)
        : {};
      return buildNormalizedJob({
        id: `usajobs-${item.MatchedObjectId}`,
        source: 'USAJOBS',
        title: String(desc.PositionTitle || 'Government Role'),
        companyName: String(desc.OrganizationName || 'U.S. Federal Agency'),
        companyLogo: null,
        description: stripHtml(String(desc.QualificationSummary || '')),
        salaryMin: remun.MinimumRange ? Number(remun.MinimumRange) : null,
        salaryMax: remun.MaximumRange ? Number(remun.MaximumRange) : null,
        salaryCurrency: 'USD',
        location: String(desc.PositionLocationDisplay || 'United States'),
        category: 'Government / Public Sector',
        publishedAt: String(desc.PublicationStartDate || new Date().toISOString()),
        applicationDeadline: desc.ApplicationCloseDate
          ? String(desc.ApplicationCloseDate).slice(0, 10)
          : null,
        applyUrl: String(desc.PositionURI || 'https://www.usajobs.gov'),
      });
    });
  } catch (err) {
    console.warn('USAJOBS API unavailable:', err);
    return [];
  }
}

export function getSourceDirectory(params: {
  q?: string;
  location?: string;
  fresherOnly?: boolean;
  internshipOnly?: boolean;
}) {
  const q = encodeURIComponent(params.q?.trim() || (params.internshipOnly ? 'software intern' : 'software developer'));
  const loc = encodeURIComponent(params.location?.trim() || 'India');
  const expParam = params.fresherOnly ? '&experience=0' : '';

  return [
    {
      name: 'LinkedIn Jobs',
      type: 'Official Portal Search',
      url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}`,
    },
    {
      name: 'Indeed',
      type: 'Official Portal Search',
      url: `https://www.indeed.com/jobs?q=${q}&l=${loc}`,
    },
    {
      name: 'Naukri.com',
      type: 'India Job Portal',
      url: `https://www.naukri.com/jobs-in-${encodeURIComponent((params.location || 'india').toLowerCase().replace(/\s+/g, '-'))}?k=${q}${expParam}`,
    },
    {
      name: 'Freshersworld',
      type: 'Fresher & Graduate',
      url: `https://www.freshersworld.com/jobs/jobsearch/${q}-jobs`,
    },
    {
      name: 'Apna',
      type: 'India Local & Fresher',
      url: `https://apna.co/jobs?search=${q}`,
    },
    {
      name: 'Internshala',
      type: 'Internship Portal',
      url: `https://internshala.com/internships/keywords-${q}/`,
    },
    {
      name: 'NCS India (Govt)',
      type: 'Government Career Portal',
      url: `https://www.ncs.gov.in/`,
    },
    {
      name: 'USAJOBS (Govt)',
      type: 'Federal Government Portal',
      url: `https://www.usajobs.gov/Search/Results?k=${q}`,
    },
  ];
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
    fetchCompanyCareerPages(),
    fetchRemotiveJobs(),
    fetchArbeitnowJobs(),
    fetchRemoteOkJobs(),
    fetchJobicyJobs(),
    fetchHimalayasJobs(),
    fetchWorkingNomadsJobs(),
    fetchAdzunaJobsIfConfigured(),
    fetchJoobleJobsIfConfigured(),
    fetchUsaJobsIfConfigured(),
  ]);

  const merged = results.flat();
  const dedupedMap = new Map<string, NormalizedJob>();
  for (const job of merged) {
    const key = `${job.title.toLowerCase().trim()}::${job.companyName.toLowerCase().trim()}`;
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
