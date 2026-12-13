import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  CandidateProfile,
  NormalizedJob,
  ResumeOptimizationResult,
  SuggestionItem,
} from '../types/hireme.ts';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function extractTextFromPdfWithGemini(buffer: Buffer): Promise<string> {
  const ai = getGeminiClient();
  const base64Data = buffer.toString('base64');
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Data,
          },
        },
        {
          text: 'Extract all text verbatim from this resume PDF in clean reading order. Preserve headings, dates, bullet points, education, skills, projects, and contact information. Output plain text only.',
        },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (response.text || '').trim();
}

export async function analyzeResumeWithGemini(rawText: string): Promise<{
  profile: CandidateProfile;
  analysisScore: number;
}> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze the following resume text carefully and extract a structured candidate profile.\n\nRESUME TEXT:\n${rawText.slice(0, 28000)}`,
    config: {
      systemInstruction: `You are an expert technical recruiter and career analyst for HireMe AI 2.0.
Extract ONLY factual information present in the resume text. Do NOT invent degrees, companies, dates, or skills that are not in the text.
Separate regular work experience into "experience" and internships into "internships".
Also extract "achievements" and spoken/written "languages" if mentioned.
Calculate "analysisScore" (0-100) transparently based on contact & summary clarity (15 pts), quantified achievements & impact (35 pts), technical skill specificity (25 pts), and education & ATS readability (25 pts).`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          analysisScore: { type: Type.INTEGER },
          profile: {
            type: Type.OBJECT,
            properties: {
              fullName: { type: Type.STRING },
              email: { type: Type.STRING },
              phone: { type: Type.STRING },
              location: { type: Type.STRING },
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              experienceYears: { type: Type.NUMBER },
              isFresher: { type: Type.BOOLEAN },
              education: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    degree: { type: Type.STRING },
                    institution: { type: Type.STRING },
                    fieldOfStudy: { type: Type.STRING },
                    graduationYear: { type: Type.STRING },
                    gpaOrHonors: { type: Type.STRING },
                  },
                },
              },
              technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              programmingLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
              toolsAndFrameworks: { type: Type.ARRAY, items: { type: Type.STRING } },
              certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
              achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
              languages: { type: Type.ARRAY, items: { type: Type.STRING } },
              projects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
                    highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              experience: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    company: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    isInternship: { type: Type.BOOLEAN },
                    location: { type: Type.STRING },
                    highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              internships: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    company: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    isInternship: { type: Type.BOOLEAN },
                    location: { type: Type.STRING },
                    highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              careerInterests: { type: Type.ARRAY, items: { type: Type.STRING } },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as {
    analysisScore?: number;
    profile?: Partial<CandidateProfile>;
  };

  const p = parsed.profile || {};
  const allExp = Array.isArray(p.experience) ? p.experience : [];
  const extractedInternships = Array.isArray(p.internships) && p.internships.length > 0
    ? p.internships.map((i) => ({ ...i, isInternship: true }))
    : allExp.filter((e) => e.isInternship);
  const fullWorkExp = allExp.filter((e) => !e.isInternship);

  const profile: CandidateProfile = {
    fullName: p.fullName || 'Candidate',
    email: p.email || '',
    phone: p.phone || '',
    location: p.location || '',
    headline: p.headline || p.recommendedRoles?.[0] || 'Job Seeker',
    summary: p.summary || '',
    experienceYears: Number(p.experienceYears || 0),
    isFresher: Boolean(p.isFresher),
    education: Array.isArray(p.education) ? p.education : [],
    technicalSkills: Array.isArray(p.technicalSkills) ? p.technicalSkills : [],
    softSkills: Array.isArray(p.softSkills) ? p.softSkills : [],
    programmingLanguages: Array.isArray(p.programmingLanguages) ? p.programmingLanguages : [],
    toolsAndFrameworks: Array.isArray(p.toolsAndFrameworks) ? p.toolsAndFrameworks : [],
    certifications: Array.isArray(p.certifications) ? p.certifications : [],
    projects: Array.isArray(p.projects) ? p.projects : [],
    experience: fullWorkExp,
    internships: extractedInternships,
    achievements: Array.isArray(p.achievements) ? p.achievements : [],
    languages: Array.isArray(p.languages) ? p.languages : [],
    customSections: [],
    careerInterests: Array.isArray(p.careerInterests) ? p.careerInterests : [],
    strengths: Array.isArray(p.strengths) ? p.strengths : [],
    missingSkills: Array.isArray(p.missingSkills) ? p.missingSkills : [],
    recommendedRoles: Array.isArray(p.recommendedRoles) ? p.recommendedRoles : [],
  };

  const analysisScore = Math.max(0, Math.min(100, Math.round(Number(parsed.analysisScore || 72))));
  return { profile, analysisScore };
}

export async function optimizeResumeForJobWithGemini(
  profile: CandidateProfile,
  rawText: string,
  job: Pick<
    NormalizedJob,
    'title' | 'companyName' | 'location' | 'workMode' | 'jobType' | 'requiredSkills' | 'eligibilityCriteria' | 'experienceRequired' | 'description'
  >
): Promise<ResumeOptimizationResult> {
  const ai = getGeminiClient();

  const prompt = `Compare the candidate's verified resume against this target job description and create truthful, actionable resume optimization suggestions.

TARGET JOB:
Title: ${job.title}
Company: ${job.companyName}
Location: ${job.location} (${job.workMode}, ${job.jobType})
Required Skills: ${job.requiredSkills.join(', ')}
Eligibility: ${job.eligibilityCriteria.join('; ')}
Experience Required: ${job.experienceRequired}
Description:
${job.description.slice(0, 8000)}

CANDIDATE PROFILE:
${JSON.stringify(profile, null, 2)}

ORIGINAL RESUME TEXT:
${rawText.slice(0, 12000)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction: `You are an ethical, precision ATS & Resume Optimization Specialist for HireMe AI 2.0.
CRITICAL TRUTHFULNESS RULE: NEVER fabricate or invent qualifications, skills, certifications, metrics, employers, or project technologies not present in the candidate's actual resume.
Analyze:
1. relevanceScore (0-100) evaluating how closely the current resume matches the target job description.
2. missingKeywords and skillsToHighlight (only highlight skills the candidate actually possesses).
3. grammarAndSpellingIssues and actionVerbSuggestions (replacing passive phrases with stronger truthful action verbs).
4. summaryComparison, experienceComparisons (rephrasing actual work/internship roles), and projectComparisons (rephrasing actual projects).
5. suggestions list with category in ['summary', 'experience', 'project', 'keyword', 'ats', 'grammar'].`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          relevanceScore: { type: Type.INTEGER },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillsToHighlight: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedCertificationsOrSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          atsCompatibilityTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          grammarAndSpellingIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
          actionVerbSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          grammarAndFormattingTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          projectedMatchIncrease: { type: Type.INTEGER },
          summaryComparison: {
            type: Type.OBJECT,
            properties: {
              original: { type: Type.STRING },
              suggested: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
          },
          experienceComparisons: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                roleTitle: { type: Type.STRING },
                company: { type: Type.STRING },
                original: { type: Type.STRING },
                suggested: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
          projectComparisons: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                projectName: { type: Type.STRING },
                original: { type: Type.STRING },
                suggested: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
          suggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                title: { type: Type.STRING },
                originalContent: { type: Type.STRING },
                suggestedContent: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as Partial<ResumeOptimizationResult>;

  const rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
  const validCategories = ['summary', 'experience', 'project', 'keyword', 'ats', 'grammar'];
  const suggestions: SuggestionItem[] = rawSuggestions.map((s, idx) => ({
    id: `sug-${idx + 1}`,
    category: (validCategories.includes(s.category) ? s.category : 'ats') as SuggestionItem['category'],
    title: s.title || `Suggestion ${idx + 1}`,
    originalContent: s.originalContent || '',
    suggestedContent: s.suggestedContent || '',
    rationale: s.rationale || '',
    status: 'pending',
  }));

  return {
    relevanceScore: Math.max(0, Math.min(100, Math.round(Number(parsed.relevanceScore || 70)))),
    missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords : [],
    skillsToHighlight: Array.isArray(parsed.skillsToHighlight) ? parsed.skillsToHighlight : [],
    recommendedCertificationsOrSkills: Array.isArray(parsed.recommendedCertificationsOrSkills)
      ? parsed.recommendedCertificationsOrSkills
      : [],
    atsCompatibilityTips: Array.isArray(parsed.atsCompatibilityTips)
      ? parsed.atsCompatibilityTips
      : [],
    grammarAndSpellingIssues: Array.isArray(parsed.grammarAndSpellingIssues)
      ? parsed.grammarAndSpellingIssues
      : [],
    actionVerbSuggestions: Array.isArray(parsed.actionVerbSuggestions)
      ? parsed.actionVerbSuggestions
      : [],
    grammarAndFormattingTips: Array.isArray(parsed.grammarAndFormattingTips)
      ? parsed.grammarAndFormattingTips
      : [],
    projectedMatchIncrease: Math.max(0, Math.min(25, Number(parsed.projectedMatchIncrease || 8))),
    summaryComparison: parsed.summaryComparison || {
      original: profile.summary || '',
      suggested: profile.summary || '',
      rationale: 'Aligned summary with target role keywords using existing experience.',
    },
    experienceComparisons: Array.isArray(parsed.experienceComparisons)
      ? parsed.experienceComparisons
      : [],
    projectComparisons: Array.isArray(parsed.projectComparisons) ? parsed.projectComparisons : [],
    suggestions,
  };
}

export interface ParsedAssistantSearch {
  assistantReply: string;
  filters: {
    q: string;
    country: string;
    state: string;
    city: string;
    locality: string;
    radiusKm: number;
    experienceLevel: string;
    fresherOnly: boolean;
    internshipOnly: boolean;
    workMode: string;
    requiredSkill: string;
  };
}

export async function parseConversationalJobQueryWithGemini(
  query: string,
  history: Array<{ role: string; text: string }> = [],
  currentFilters?: Record<string, unknown>
): Promise<ParsedAssistantSearch> {
  const ai = getGeminiClient();

  const historyText = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Conversation history:\n${historyText || 'None'}\n\nCurrent filters:\n${JSON.stringify(currentFilters || {})}\n\nLatest user message:\n${query}`,
    config: {
      systemInstruction: `You are HireMe AI 2.0's conversational Job Search Assistant.
Convert natural language job requests into structured filter criteria.
If the user says "change location to Pune" or "make it remote", modify the existing filters accordingly.
Rules:
- "q": core job title or role keyword (e.g. "Data Analyst", "Java Developer", "Python"). Keep concise! Do not put "fresher" or "in Hyderabad" inside "q".
- "country": e.g. "India", "United States", "United Kingdom", "Germany", "Singapore", or "" if worldwide/unspecified.
- "state": e.g. "Telangana", "Karnataka", "California", or "".
- "city": e.g. "Hyderabad", "Bengaluru", "Mumbai", "San Francisco", or "".
- "locality": e.g. "Madhapur", "Whitefield", or "".
- "radiusKm": numeric km if user specifies nearby radius (e.g. 10, 25, 50), otherwise 0.
- "experienceLevel": one of "All", "Fresher", "Junior", "Mid-Level", "Senior", "Lead".
- "fresherOnly": true if user asks for fresher, entry-level, graduate, or 0-year jobs.
- "internshipOnly": true if user asks for internships/intern roles.
- "workMode": one of "All", "Remote", "Hybrid", "On-site".
- "requiredSkill": specific skill mentioned (e.g. "SQL", "Python", "React"), or "".
- "assistantReply": concise 1-2 sentence friendly explanation of the filters applied.`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assistantReply: { type: Type.STRING },
          filters: {
            type: Type.OBJECT,
            properties: {
              q: { type: Type.STRING },
              country: { type: Type.STRING },
              state: { type: Type.STRING },
              city: { type: Type.STRING },
              locality: { type: Type.STRING },
              radiusKm: { type: Type.INTEGER },
              experienceLevel: { type: Type.STRING },
              fresherOnly: { type: Type.BOOLEAN },
              internshipOnly: { type: Type.BOOLEAN },
              workMode: { type: Type.STRING },
              requiredSkill: { type: Type.STRING },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim()) as Partial<ParsedAssistantSearch>;
  const f = parsed.filters || ({} as Partial<ParsedAssistantSearch['filters']>);

  return {
    assistantReply:
      parsed.assistantReply ||
      'Updated your job search filters based on your request.',
    filters: {
      q: String(f.q || ''),
      country: String(f.country || ''),
      state: String(f.state || ''),
      city: String(f.city || ''),
      locality: String(f.locality || ''),
      radiusKm: Number(f.radiusKm || 0),
      experienceLevel: ['All', 'Fresher', 'Junior', 'Mid-Level', 'Senior', 'Lead'].includes(
        String(f.experienceLevel)
      )
        ? String(f.experienceLevel)
        : 'All',
      fresherOnly: Boolean(f.fresherOnly),
      internshipOnly: Boolean(f.internshipOnly),
      workMode: ['All', 'Remote', 'Hybrid', 'On-site'].includes(String(f.workMode))
        ? String(f.workMode)
        : 'All',
      requiredSkill: String(f.requiredSkill || ''),
    },
  };
}
