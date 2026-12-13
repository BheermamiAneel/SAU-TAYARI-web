import type { MCQOptions, OptionKey } from './types';

export type ValidationIssueCode =
  | 'missing_question'
  | 'missing_options'
  | 'missing_correct_answer'
  | 'duplicate_question';

export interface ParsedMCQCandidate {
  tempId: string;
  order: number;
  question: string;
  options: MCQOptions;
  correctOption: OptionKey | '';
  explanation: string;
  issues: ValidationIssueCode[];
  issueMessages: string[];
  isValid: boolean;
}

export interface ParseMCQResult {
  items: ParsedMCQCandidate[];
  summary: {
    total: number;
    validCount: number;
    invalidCount: number;
    duplicateCount: number;
  };
}

function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripQuestionPrefix(line: string): string {
  return line
    .replace(/^\s*(?:question|ques|q)\s*\.?\s*\d+\s*[:.)\-]?\s*/i, '')
    .replace(/^\s*\d+\s*[:.)\-]\s+/, '')
    .trim();
}

const QUESTION_START_RE = /^\s*(?:(?:question|ques|q)\s*\.?\s*\d+\s*[:.)\-]?|\d+\s*[.)])\s+\S/i;
const OPTION_LINE_RE = /^\s*\(?([A-Da-d])\)?\s*[:.)\-]\s*(.+)$/;
const ANSWER_LINE_RE = /^\s*(?:correct(?:\s+answer|\s+option)?|answer|ans|key)\s*[:=\-]?\s*\(?([A-Da-d])\)?(?:\b.*)?$/i;
const EXPLANATION_LINE_RE = /^\s*(?:explanation|reason|note|exp|solution)\s*[:\-]\s*(.*)$/i;

function splitInlineOptions(text: string): Record<OptionKey, string> | null {
  // Handle single-line options like: "A. Nucleus  B. Mitochondria  C. Ribosome  D. Golgi Body"
  const inlinePattern = /(?:^|\s)\(?([A-Da-d])\)?\s*[:.)\-]\s*/g;
  const matches: Array<{ key: OptionKey; index: number; contentStart: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = inlinePattern.exec(text)) !== null) {
    const key = match[1].toUpperCase() as OptionKey;
    matches.push({
      key,
      index: match.index,
      contentStart: match.index + match[0].length,
    });
  }
  if (matches.length < 2) return null;
  const keys = matches.map((m) => m.key);
  if (!keys.includes('A') || !keys.includes('B')) return null;

  const extracted: Record<OptionKey, string> = { A: '', B: '', C: '', D: '' };
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].contentStart;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const value = text.slice(start, end).trim();
    if (!extracted[matches[i].key]) {
      extracted[matches[i].key] = value;
    }
  }
  return extracted;
}

function splitIntoQuestionBlocks(rawText: string): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks: string[] = [];
  let current: string[] = [];

  const blockHasOptionsOrAnswer = (blockLines: string[]): boolean => {
    return blockLines.some(
      (l) => OPTION_LINE_RE.test(l) || ANSWER_LINE_RE.test(l) || splitInlineOptions(l) !== null,
    );
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      if (current.length > 0 && blockHasOptionsOrAnswer(current)) {
        // Peek ahead: if next non-empty line is NOT an option, answer, or explanation, start new block
        let nextNonEmpty = '';
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim()) {
            nextNonEmpty = lines[j].trim();
            break;
          }
        }
        const nextIsContinuation =
          OPTION_LINE_RE.test(nextNonEmpty) ||
          ANSWER_LINE_RE.test(nextNonEmpty) ||
          EXPLANATION_LINE_RE.test(nextNonEmpty);
        if (!nextIsContinuation) {
          blocks.push(current.join('\n').trim());
          current = [];
        }
      }
      continue;
    }

    if (
      QUESTION_START_RE.test(trimmed) &&
      current.length > 0 &&
      blockHasOptionsOrAnswer(current)
    ) {
      blocks.push(current.join('\n').trim());
      current = [line];
      continue;
    }

    current.push(line);
  }

  if (current.length > 0) {
    blocks.push(current.join('\n').trim());
  }

  return blocks.filter(Boolean);
}

export function validateMCQCandidate(
  candidate: Omit<ParsedMCQCandidate, 'issues' | 'issueMessages' | 'isValid'>,
  seenQuestions: Set<string>,
  existingNormalizedQuestions: Set<string>,
): ParsedMCQCandidate {
  const issues: ValidationIssueCode[] = [];
  const issueMessages: string[] = [];

  if (!candidate.question.trim()) {
    issues.push('missing_question');
    issueMessages.push('Question statement is missing.');
  }

  const missingOpts: OptionKey[] = [];
  (['A', 'B', 'C', 'D'] as OptionKey[]).forEach((key) => {
    if (!candidate.options[key]?.trim()) {
      missingOpts.push(key);
    }
  });
  if (missingOpts.length > 0) {
    issues.push('missing_options');
    issueMessages.push(`Missing option(s): ${missingOpts.join(', ')}.`);
  }

  if (!candidate.correctOption || !['A', 'B', 'C', 'D'].includes(candidate.correctOption)) {
    issues.push('missing_correct_answer');
    issueMessages.push('Correct answer key (A, B, C, or D) is missing.');
  }

  const norm = normalizeQuestionText(candidate.question);
  if (norm && (seenQuestions.has(norm) || existingNormalizedQuestions.has(norm))) {
    issues.push('duplicate_question');
    issueMessages.push('Duplicate question detected.');
  }
  if (norm) {
    seenQuestions.add(norm);
  }

  return {
    ...candidate,
    issues,
    issueMessages,
    isValid: issues.length === 0,
  };
}

export function revalidateMCQCandidates(
  candidates: ParsedMCQCandidate[],
  existingQuestions: string[] = [],
): ParseMCQResult {
  const existingNorm = new Set(existingQuestions.map(normalizeQuestionText).filter(Boolean));
  const seen = new Set<string>();
  const items = candidates.map((c, idx) =>
    validateMCQCandidate(
      {
        tempId: c.tempId,
        order: idx + 1,
        question: c.question.trim(),
        options: {
          A: c.options.A.trim(),
          B: c.options.B.trim(),
          C: c.options.C.trim(),
          D: c.options.D.trim(),
        },
        correctOption: c.correctOption,
        explanation: c.explanation.trim(),
      },
      seen,
      existingNorm,
    ),
  );

  const validCount = items.filter((i) => i.isValid).length;
  const duplicateCount = items.filter((i) => i.issues.includes('duplicate_question')).length;

  return {
    items,
    summary: {
      total: items.length,
      validCount,
      invalidCount: items.length - validCount,
      duplicateCount,
    },
  };
}

export function parseBulkMCQText(
  rawText: string,
  existingQuestions: string[] = [],
): ParseMCQResult {
  const blocks = splitIntoQuestionBlocks(rawText);
  const existingNorm = new Set(existingQuestions.map(normalizeQuestionText).filter(Boolean));
  const seen = new Set<string>();

  const items: ParsedMCQCandidate[] = blocks.map((block, index) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const questionParts: string[] = [];
    const options: MCQOptions = { A: '', B: '', C: '', D: '' };
    let correctOption: OptionKey | '' = '';
    const explanationParts: string[] = [];

    let section: 'question' | 'option' | 'explanation' = 'question';
    let lastOptionKey: OptionKey | null = null;

    for (const line of lines) {
      const answerMatch = line.match(ANSWER_LINE_RE);
      if (answerMatch) {
        correctOption = answerMatch[1].toUpperCase() as OptionKey;
        section = 'explanation';
        lastOptionKey = null;
        continue;
      }

      const expMatch = line.match(EXPLANATION_LINE_RE);
      if (expMatch) {
        if (expMatch[1].trim()) {
          explanationParts.push(expMatch[1].trim());
        }
        section = 'explanation';
        lastOptionKey = null;
        continue;
      }

      const inlineOpts = splitInlineOptions(line);
      if (inlineOpts) {
        (['A', 'B', 'C', 'D'] as OptionKey[]).forEach((k) => {
          if (inlineOpts[k]) options[k] = inlineOpts[k];
        });
        section = 'option';
        lastOptionKey = null;
        continue;
      }

      const optMatch = line.match(OPTION_LINE_RE);
      if (optMatch) {
        const key = optMatch[1].toUpperCase() as OptionKey;
        options[key] = optMatch[2].trim();
        section = 'option';
        lastOptionKey = key;
        continue;
      }

      if (section === 'question') {
        questionParts.push(questionParts.length === 0 ? stripQuestionPrefix(line) : line);
      } else if (section === 'option' && lastOptionKey) {
        options[lastOptionKey] = `${options[lastOptionKey]} ${line}`.trim();
      } else if (section === 'explanation') {
        explanationParts.push(line);
      }
    }

    const question = questionParts.join(' ').trim();
    const explanation = explanationParts.join(' ').trim();

    return validateMCQCandidate(
      {
        tempId: `mcq-parsed-${index + 1}`,
        order: index + 1,
        question,
        options,
        correctOption,
        explanation,
      },
      seen,
      existingNorm,
    );
  });

  const validCount = items.filter((i) => i.isValid).length;
  const duplicateCount = items.filter((i) => i.issues.includes('duplicate_question')).length;

  return {
    items,
    summary: {
      total: items.length,
      validCount,
      invalidCount: items.length - validCount,
      duplicateCount,
    },
  };
}
