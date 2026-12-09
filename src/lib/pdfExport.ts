import { jsPDF } from 'jspdf';
import type { TailoredResumeDraft } from '../types/hireme';

export function downloadTailoredResumePdf(
  draft: TailoredResumeDraft,
  targetJobTitle?: string,
  companyName?: string
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addSectionHeader = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 37, 71);
    doc.text(title.toUpperCase(), margin, y);
    y += 5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.75);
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
    if (!text.trim()) return;
    doc.setFont('helvetica', style);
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
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 37, 71);
  doc.text(draft.fullName || 'Candidate Resume', margin, y);
  y += 18;

  if (draft.headline) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text(draft.headline, margin, y);
    y += 15;
  }

  const contactParts = [draft.email, draft.phone, draft.location].filter(Boolean);
  if (contactParts.length > 0) {
    addWrappedText(contactParts.join('  •  '), 9.5, 'normal', [71, 85, 105]);
    y += 4;
  }

  // Summary
  if (draft.summary) {
    addSectionHeader('Professional Summary');
    addWrappedText(draft.summary, 10, 'normal', [30, 41, 59]);
  }

  // Skills
  if (draft.highlightedSkills.length > 0) {
    addSectionHeader('Core Skills & Technologies');
    addWrappedText(draft.highlightedSkills.join('  •  '), 9.8, 'normal', [30, 41, 59]);
  }

  // Experience
  if (draft.experience.length > 0) {
    addSectionHeader('Experience');
    for (const exp of draft.experience) {
      ensureSpace(44);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      const titleText = `${exp.role}${exp.isInternship ? ' (Internship)' : ''} — ${exp.company}`;
      doc.text(titleText, margin, y);

      if (exp.duration) {
        doc.setFont('helvetica', 'normal');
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

  // Projects
  if (draft.projects.length > 0) {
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
  if (draft.education.length > 0) {
    addSectionHeader('Education');
    for (const ed of draft.education) {
      ensureSpace(28);
      const line = `${ed.degree}${ed.fieldOfStudy ? ` in ${ed.fieldOfStudy}` : ''} — ${ed.institution}${ed.graduationYear ? ` (${ed.graduationYear})` : ''}`;
      addWrappedText(line, 10, 'normal', [30, 41, 59]);
    }
  }

  // Certifications
  if (draft.certifications.length > 0) {
    addSectionHeader('Certifications');
    addWrappedText(draft.certifications.join('  •  '), 9.8, 'normal', [30, 41, 59]);
  }

  const safeSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const suffix = targetJobTitle ? `-${safeSlug(companyName || 'role')}-${safeSlug(targetJobTitle)}` : '';
  doc.save(`${safeSlug(draft.fullName || 'hireme-resume')}${suffix}.pdf`);
}
