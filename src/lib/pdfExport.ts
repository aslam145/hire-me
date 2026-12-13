import { jsPDF } from 'jspdf';
import type {
  CandidateProfile,
  ResumeTemplateId,
  TailoredResumeDraft,
} from '../types/hireme';

function profileToDraft(
  profile: CandidateProfile,
  templateId: ResumeTemplateId
): TailoredResumeDraft {
  const highlighted = Array.from(
    new Set([
      ...(profile.technicalSkills || []),
      ...(profile.programmingLanguages || []),
      ...(profile.toolsAndFrameworks || []),
    ])
  );

  return {
    templateId,
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    headline: profile.headline,
    summary: profile.summary,
    highlightedSkills: highlighted,
    technicalSkills: profile.technicalSkills || [],
    softSkills: profile.softSkills || [],
    experience: profile.experience || [],
    internships: profile.internships || [],
    projects: profile.projects || [],
    education: profile.education || [],
    certifications: profile.certifications || [],
    achievements: profile.achievements || [],
    languages: profile.languages || [],
    customSections: profile.customSections || [],
  };
}

export function downloadCandidateProfilePdf(
  profile: CandidateProfile,
  templateId: ResumeTemplateId = 'executive'
) {
  const draft = profileToDraft(profile, templateId);
  downloadTailoredResumePdf(draft);
}

export function downloadTailoredResumePdf(
  draft: TailoredResumeDraft,
  targetJobTitle?: string,
  companyName?: string
) {
  const template: ResumeTemplateId = draft.templateId || 'executive';
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = template === 'ats_classic' ? 42 : 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const fontFamily = template === 'ats_classic' ? 'times' : 'helvetica';
  const primaryColor: [number, number, number] =
    template === 'executive'
      ? [15, 37, 71]
      : template === 'modern'
        ? [29, 78, 216]
        : [15, 23, 42];

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 46) {
      doc.addPage();
      y = 50;
    }
  };

  const addSectionHeader = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(template === 'ats_classic' ? 11 : 10.5);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text(title.toUpperCase(), margin, y);
    y += 5;
    doc.setDrawColor(
      template === 'modern' ? 147 : 203,
      template === 'modern' ? 197 : 213,
      template === 'modern' ? 253 : 225
    );
    doc.setLineWidth(template === 'modern' ? 1.1 : 0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addWrappedText = (
    text: string,
    fontSize: number,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    color: [number, number, number] = [30, 41, 59],
    lineHeight = 1.38
  ) => {
    if (!text || !text.trim()) return;
    doc.setFont(fontFamily, style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text.trim(), maxWidth) as string[];
    const step = fontSize * lineHeight;
    for (const line of lines) {
      ensureSpace(step + 4);
      doc.text(line, margin, y);
      y += step;
    }
  };

  // Header
  if (template === 'executive') {
    doc.setDrawColor(15, 37, 71);
    doc.setLineWidth(2.5);
    doc.line(margin, 32, pageWidth - margin, 32);
  }

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(template === 'ats_classic' ? 18 : 20);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  if (template === 'ats_classic') {
    doc.text(draft.fullName || 'Candidate Resume', pageWidth / 2, y, { align: 'center' });
  } else {
    doc.text(draft.fullName || 'Candidate Resume', margin, y);
  }
  y += 18;

  if (draft.headline) {
    doc.setFont(fontFamily, template === 'ats_classic' ? 'italic' : 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(
      template === 'ats_classic' ? 51 : 37,
      template === 'ats_classic' ? 65 : 99,
      template === 'ats_classic' ? 85 : 235
    );
    if (template === 'ats_classic') {
      doc.text(draft.headline, pageWidth / 2, y, { align: 'center' });
    } else {
      doc.text(draft.headline, margin, y);
    }
    y += 15;
  }

  const contactParts = [draft.email, draft.phone, draft.location].filter(Boolean);
  if (contactParts.length > 0) {
    const contactLine = contactParts.join('  •  ');
    if (template === 'ats_classic') {
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(contactLine, pageWidth / 2, y, { align: 'center' });
      y += 16;
    } else {
      addWrappedText(contactLine, 9.5, 'normal', [71, 85, 105]);
      y += 4;
    }
  }

  // Professional Summary
  if (draft.summary) {
    addSectionHeader('Professional Summary');
    addWrappedText(draft.summary, 10, 'normal', [30, 41, 59]);
  }

  // Technical & Core Skills
  const allSkills = Array.from(
    new Set([...(draft.highlightedSkills || []), ...(draft.technicalSkills || [])])
  );
  if (allSkills.length > 0) {
    addSectionHeader('Technical & Core Skills');
    addWrappedText(allSkills.join('  •  '), 9.8, 'normal', [30, 41, 59]);
  }

  if (draft.softSkills && draft.softSkills.length > 0) {
    addWrappedText(`Soft Skills: ${draft.softSkills.join('  •  ')}`, 9.5, 'normal', [71, 85, 105]);
  }

  // Work Experience
  if (draft.experience && draft.experience.length > 0) {
    addSectionHeader('Work Experience');
    for (const exp of draft.experience) {
      ensureSpace(44);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      const titleText = `${exp.role}${exp.isInternship ? ' (Internship)' : ''} — ${exp.company}`;
      doc.text(titleText, margin, y);

      if (exp.duration) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(100, 116, 139);
        const durWidth = doc.getTextWidth(exp.duration);
        doc.text(exp.duration, pageWidth - margin - durWidth, y);
      }
      y += 14;

      for (const bullet of exp.highlights || []) {
        addWrappedText(`• ${bullet}`, 9.8, 'normal', [51, 65, 85]);
      }
      y += 6;
    }
  }

  // Internships
  if (draft.internships && draft.internships.length > 0) {
    addSectionHeader('Internships');
    for (const intern of draft.internships) {
      ensureSpace(42);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${intern.role} — ${intern.company}`, margin, y);
      if (intern.duration) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(100, 116, 139);
        const durWidth = doc.getTextWidth(intern.duration);
        doc.text(intern.duration, pageWidth - margin - durWidth, y);
      }
      y += 14;
      for (const bullet of intern.highlights || []) {
        addWrappedText(`• ${bullet}`, 9.8, 'normal', [51, 65, 85]);
      }
      y += 6;
    }
  }

  // Projects
  if (draft.projects && draft.projects.length > 0) {
    addSectionHeader('Projects');
    for (const proj of draft.projects) {
      ensureSpace(38);
      const techLabel = proj.technologies?.length ? ` (${proj.technologies.join(', ')})` : '';
      addWrappedText(`${proj.name}${techLabel}`, 10.2, 'bold', [15, 23, 42]);
      if (proj.description) {
        addWrappedText(proj.description, 9.7, 'normal', [51, 65, 85]);
      }
      for (const h of proj.highlights || []) {
        addWrappedText(`• ${h}`, 9.5, 'normal', [71, 85, 105]);
      }
      y += 4;
    }
  }

  // Education
  if (draft.education && draft.education.length > 0) {
    addSectionHeader('Education');
    for (const ed of draft.education) {
      ensureSpace(28);
      const hon = ed.gpaOrHonors ? ` · ${ed.gpaOrHonors}` : '';
      const line = `${ed.degree}${ed.fieldOfStudy ? ` in ${ed.fieldOfStudy}` : ''} — ${ed.institution}${ed.graduationYear ? ` (${ed.graduationYear})` : ''}${hon}`;
      addWrappedText(line, 10, 'normal', [30, 41, 59]);
    }
  }

  // Certifications
  if (draft.certifications && draft.certifications.length > 0) {
    addSectionHeader('Certifications');
    addWrappedText(draft.certifications.join('  •  '), 9.8, 'normal', [30, 41, 59]);
  }

  // Achievements
  if (draft.achievements && draft.achievements.length > 0) {
    addSectionHeader('Achievements');
    for (const ach of draft.achievements) {
      addWrappedText(`• ${ach}`, 9.8, 'normal', [30, 41, 59]);
    }
  }

  // Languages
  if (draft.languages && draft.languages.length > 0) {
    addSectionHeader('Languages');
    addWrappedText(draft.languages.join('  •  '), 9.8, 'normal', [30, 41, 59]);
  }

  // User-created Custom Sections
  if (draft.customSections && draft.customSections.length > 0) {
    for (const sec of draft.customSections) {
      if (!sec.title.trim() || sec.items.length === 0) continue;
      addSectionHeader(sec.title);
      for (const item of sec.items) {
        addWrappedText(`• ${item}`, 9.8, 'normal', [30, 41, 59]);
      }
    }
  }

  const safeSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const suffix = targetJobTitle ? `-${safeSlug(companyName || 'role')}-${safeSlug(targetJobTitle)}` : '';
  doc.save(`${safeSlug(draft.fullName || 'hireme-resume')}${suffix}.pdf`);
}
