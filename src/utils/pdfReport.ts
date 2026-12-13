import { normalizeAttemptMetrics } from '../shared/scoring';
import { getTestKindLabel } from '../shared/testRules';
import type { TestAttempt } from '../shared/types';

export async function downloadAttemptPdf(attempt: TestAttempt): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = 44;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 44;
    }
  };

  // Header band
  doc.setFillColor(112, 43, 50); // #702B32 Deep Maroon
  doc.rect(0, 0, pageWidth, 72, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SAU TAYARI — Entry Test Result Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Your SAU Entry Test Preparation Partner · Independent Preparation Platform', margin, 50);

  y = 96;
  doc.setTextColor(37, 37, 37);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(attempt.testTitle, margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const dateText = attempt.submittedAt
    ? new Date(attempt.submittedAt).toLocaleString('en-PK')
    : new Date().toLocaleString('en-PK');
  doc.text(`Student: ${attempt.studentName}`, margin, y);
  doc.text(`Date: ${dateText}`, margin + 260, y);
  y += 15;
  doc.text(`Category: ${getTestKindLabel(attempt.testKind)} · ${attempt.testCategory}`, margin, y);
  doc.text(`Marking: +1 Correct, 0 Incorrect, 0 Skipped (No Negative Marking)`, margin + 230, y);
  y += 22;

  const normalized = normalizeAttemptMetrics({
    totalQuestions: attempt.totalQuestions,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    skippedCount: attempt.skippedCount,
    reviewItems: attempt.reviewItems,
  });

  // Score Summary Box
  doc.setFillColor(247, 241, 231); // #F7F1E7 Cream
  doc.setDrawColor(210, 200, 185);
  doc.roundedRect(margin, y, contentWidth, 64, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const colW = contentWidth / 5;
  const labels = ['Total MCQs', 'Correct (+1)', 'Incorrect (0)', 'Skipped (0)', 'Marks / %'];
  const values = [
    String(normalized.totalQuestions),
    String(normalized.correctCount),
    String(normalized.incorrectCount),
    String(normalized.skippedCount),
    `${normalized.obtainedMarks}/${normalized.totalQuestions} (${normalized.percentage}%)`,
  ];

  labels.forEach((lbl, idx) => {
    const x = margin + colW * idx + 12;
    doc.setTextColor(95, 90, 85);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(lbl, x, y + 22);
    doc.setTextColor(37, 37, 37);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(values[idx], x, y + 44);
  });

  y += 88;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(56, 99, 61); // #38633D Agriculture Green
  doc.text('Detailed Question Review', margin, y);
  y += 16;

  attempt.reviewItems.forEach((item, index) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(37, 37, 37);
    const qLines = doc.splitTextToSize(`Q${index + 1}. ${item.question}`, contentWidth);
    const expLines = item.explanation
      ? doc.splitTextToSize(`Explanation: ${item.explanation}`, contentWidth - 12)
      : [];

    const neededHeight = qLines.length * 13 + 42 + expLines.length * 12;
    ensureSpace(neededHeight);

    doc.text(qLines, margin, y);
    y += qLines.length * 13 + 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const selectedText = item.selectedOption
      ? `${item.selectedOption}. ${item.options[item.selectedOption]}`
      : 'Skipped';
    const correctText = `${item.correctOption}. ${item.options[item.correctOption]}`;

    if (item.status === 'correct') {
      doc.setTextColor(56, 99, 61);
    } else if (item.status === 'incorrect') {
      doc.setTextColor(180, 35, 24);
    } else {
      doc.setTextColor(110, 105, 100);
    }
    const awardedText = item.status === 'correct' ? '+1' : '0';
    doc.text(
      `Status: ${item.status.toUpperCase()} (${awardedText}) · Your Answer: ${selectedText}`,
      margin + 8,
      y,
    );
    y += 13;

    doc.setTextColor(37, 37, 37);
    doc.text(`Correct Answer: ${correctText}`, margin + 8, y);
    y += 13;

    if (expLines.length > 0) {
      doc.setTextColor(85, 85, 85);
      doc.text(expLines, margin + 8, y);
      y += expLines.length * 12 + 4;
    }

    doc.setDrawColor(230, 224, 214);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  });

  ensureSpace(32);
  doc.setFontSize(8.5);
  doc.setTextColor(120, 115, 110);
  doc.text(
    'Disclaimer: SAU Tayari is an independent student preparation platform and is not an official website of Sindh Agriculture University.',
    margin,
    pageHeight - 24,
  );

  const safeSlug = attempt.testTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`SAU-Tayari-Result-${safeSlug || 'report'}.pdf`);
}
