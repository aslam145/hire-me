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
      systemInstruction: `You are an expert technical recruiter and career analyst for HireMe.
Extract ONLY factual information present in the resume text. Do NOT invent degrees, companies, dates, or skills that are not in the text.
For "strengths", "missingSkills", and "recommendedRoles", infer thoughtful, grounded career guidance based strictly on the candidate's actual background and target roles.
Calculate "analysisScore" (0-100) transparently based on:
- Contact & Summary clarity (15 pts)
- Quantified achievements & clear experience/project impact (35 pts)
- Technical skill specificity & structure (25 pts)
- Education, certifications, and ATS readability (25 pts).`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          analysisScore: {
            type: Type.INTEGER,
            description: 'Overall resume quality & ATS readiness score from 0 to 100.',
          },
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
    experience: Array.isArray(p.experience) ? p.experience : [],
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
  job: NormalizedJob
): Promise<ResumeOptimizationResult> {
  const ai = getGeminiClient();

  const prompt = `Compare the candidate's verified resume against this target job posting and create truthful, actionable resume optimization suggestions.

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
      systemInstruction: `You are an ethical, precision ATS & Resume Optimization Specialist for HireMe.
CRITICAL TRUTHFULNESS RULE: NEVER fabricate or invent qualifications, skills, certifications, metrics, employers, or project technologies that are not supported by the candidate's actual resume.
When rewriting the professional summary or project descriptions:
- Rephrase and emphasize real experience and real skills from the candidate's background so they align clearly with the target job's terminology.
- If a keyword from the job description is genuinely missing from the candidate's background, list it in "missingKeywords" or "recommendedCertificationsOrSkills" to learn, NEVER claim the candidate already has it in rewritten bullets.
- Provide specific ATS compatibility tips and grammar/formatting improvements.`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillsToHighlight: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedCertificationsOrSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          atsCompatibilityTips: { type: Type.ARRAY, items: { type: Type.STRING } },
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
  const suggestions: SuggestionItem[] = rawSuggestions.map((s, idx) => ({
    id: `sug-${idx + 1}`,
    category: (['summary', 'project', 'keyword', 'ats', 'grammar'].includes(s.category)
      ? s.category
      : 'ats') as SuggestionItem['category'],
    title: s.title || `Suggestion ${idx + 1}`,
    originalContent: s.originalContent || '',
    suggestedContent: s.suggestedContent || '',
    rationale: s.rationale || '',
    status: 'pending',
  }));

  return {
    missingKeywords: Array.isArray(parsed.missingKeywords) ? parsed.missingKeywords : [],
    skillsToHighlight: Array.isArray(parsed.skillsToHighlight) ? parsed.skillsToHighlight : [],
    recommendedCertificationsOrSkills: Array.isArray(parsed.recommendedCertificationsOrSkills)
      ? parsed.recommendedCertificationsOrSkills
      : [],
    atsCompatibilityTips: Array.isArray(parsed.atsCompatibilityTips)
      ? parsed.atsCompatibilityTips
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
    projectComparisons: Array.isArray(parsed.projectComparisons) ? parsed.projectComparisons : [],
    suggestions,
  };
}
