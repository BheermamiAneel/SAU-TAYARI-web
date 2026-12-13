import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  FileJson,
  FileText,
  FileUp,
  Info,
  Layers,
  Lock,
  PlusCircle,
  RefreshCw,
  Save,
  Send,
  Server,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  fetchServerUploadCapabilities,
  generateMcqsViaAiStudioServer,
  uploadMcqsViaServerEndpoint,
  type AiChatHistoryItem,
} from '../../lib/adminMcqApi';
import {
  createAdminTestDraft,
  fetchAdminTestDraft,
  generateSafeId,
  importMcqsBatchClient,
} from '../../lib/firestoreService';
import { DEFAULT_MCQ_CATEGORY_NAMES, normalizeCategoryKey } from '../../shared/categories';
import {
  parseStructuredMcqBatchInput,
  type UploadReport,
} from '../../shared/mcqBatch';
import {
  revalidateMCQCandidates,
  type ParsedMCQCandidate,
} from '../../shared/mcqParser';
import {
  evaluateAdminTestStatus,
  getMaxMcqsForKind,
  getTestKindLabel,
  MOCK_TEST_FIXED_DURATION_MINUTES,
  MOCK_TEST_REQUIRED_MCQS,
  resolveTestDurationMinutes,
} from '../../shared/testRules';
import type { AdminTestSummary, McqCategory, OptionKey, TestKind } from '../../shared/types';
import { McqCategoriesManager } from './McqCategoriesManager';

interface McqUploadPanelProps {
  tests: AdminTestSummary[];
  allTestsLoaded?: boolean;
  categories?: McqCategory[];
  initialTestId?: string;
  onImported: () => Promise<void>;
}

type UploadMethodTab = 'bulk_paste' | 'ai_studio_server';
type TargetSelectionMode = 'existing' | 'create_new';

const SAMPLE_MCQ_TEXT = `Q1. Which organelle is called the powerhouse of the cell?
A. Nucleus
B. Mitochondria
C. Ribosome
D. Golgi Body
Correct: B
Explanation: Mitochondria produce most cellular ATP.

Q2. What is the main irrigation river of Sindh?
A. River Jhelum
B. River Indus
C. River Ravi
D. River Sutlej
Correct: B
Explanation: The River Indus feeds Sindh's agricultural canal network.`;

const SAMPLE_AI_STUDIO_JSON = JSON.stringify(
  {
    mcqs: [
      {
        question: 'Which barrage feeds the Rohri and Nara canals in Sindh?',
        options: {
          A: 'Guddu Barrage',
          B: 'Sukkur Barrage',
          C: 'Kotri Barrage',
          D: 'Taunsa Barrage',
        },
        correctOption: 'B',
        explanation: 'Sukkur Barrage feeds seven major canals including Rohri and Nara.',
      },
      {
        question: 'Which gas makes up approximately 78% of Earth’s atmosphere?',
        options: {
          A: 'Oxygen',
          B: 'Carbon Dioxide',
          C: 'Nitrogen',
          D: 'Argon',
        },
        correctOption: 'C',
        explanation: 'Nitrogen constitutes roughly 78.08% of dry air by volume.',
      },
    ],
  },
  null,
  2,
);

export function McqUploadPanel({
  tests,
  allTestsLoaded,
  categories = [],
  initialTestId,
  onImported,
}: McqUploadPanelProps) {
  const activeTests = useMemo(
    () =>
      tests
        .filter((t) => evaluateAdminTestStatus(t) !== 'archived')
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [tests],
  );

  const initialMatchedTest = useMemo(
    () => activeTests.find((t) => t.id === initialTestId) || null,
    [activeTests, initialTestId],
  );

  const [selectedCategoryKind, setSelectedCategoryKind] = useState<TestKind>(
    initialMatchedTest?.kind || 'mock',
  );
  const [targetMode, setTargetMode] = useState<TargetSelectionMode>(
    activeTests.length > 0 ? 'existing' : 'create_new',
  );
  const [selectedTestId, setSelectedTestId] = useState(initialTestId || '');

  // Manual new test creation fields (Step 2 when targetMode === 'create_new')
  const [newTitle, setNewTitle] = useState('');
  const [newSubjectCategory, setNewSubjectCategory] = useState(
    categories[0]?.name || 'Full Syllabus Mock Test',
  );
  const [showCategoriesManager, setShowCategoriesManager] = useState(false);
  const [newYear, setNewYear] = useState<number>(2025);
  const [newDurationMinutes, setNewDurationMinutes] = useState<number>(60);
  const [newDescription, setNewDescription] = useState('');

  const [activeTab, setActiveTab] = useState<UploadMethodTab>('bulk_paste');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [publishNowForDirect, setPublishNowForDirect] = useState(false);

  // Bulk paste & file upload state
  const [rawText, setRawText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Studio chat & server endpoint state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiCount, setAiCount] = useState(5);
  const [aiDifficulty, setAiDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [aiChatHistory, setAiChatHistory] = useState<AiChatHistoryItem[]>([]);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [serverBatchText, setServerBatchText] = useState('');
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  // Shared preview / edit / validation state
  const [candidates, setCandidates] = useState<ParsedMCQCandidate[] | null>(null);
  const [previewOrigin, setPreviewOrigin] = useState<UploadMethodTab>('bulk_paste');
  const [batchIdempotencyKey, setBatchIdempotencyKey] = useState(() => generateSafeId('batch'));
  const [existingQuestions, setExistingQuestions] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [uploadFailedRetryReady, setUploadFailedRetryReady] = useState(false);
  const [uploadReport, setUploadReport] = useState<UploadReport | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const categoryTests = useMemo(
    () => activeTests.filter((t) => t.kind === selectedCategoryKind),
    [activeTests, selectedCategoryKind],
  );

  // Sync incoming initialTestId from "Upload MCQs" shortcut
  useEffect(() => {
    if (initialTestId) {
      const match = activeTests.find((t) => t.id === initialTestId);
      if (match) {
        setSelectedCategoryKind(match.kind);
        setTargetMode('existing');
        setSelectedTestId(match.id);
      }
    }
  }, [initialTestId, activeTests]);

  // Keep valid selectedTestId within selected category
  useEffect(() => {
    if (targetMode !== 'existing') return;
    if (categoryTests.length === 0) {
      setSelectedTestId('');
      return;
    }
    const stillValid = categoryTests.some((t) => t.id === selectedTestId);
    if (!stillValid) {
      setSelectedTestId(categoryTests[0].id);
    }
  }, [categoryTests, selectedTestId, targetMode]);

  useEffect(() => {
    let active = true;
    fetchServerUploadCapabilities()
      .then((cap) => {
        if (active) setGeminiConfigured(cap.geminiConfigured);
      })
      .catch(() => {
        if (active) setGeminiConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const targetTest = useMemo(
    () =>
      targetMode === 'existing'
        ? categoryTests.find((t) => t.id === selectedTestId) || null
        : null,
    [categoryTests, selectedTestId, targetMode],
  );

  // Fetch draft MCQs for the selected test to enable duplicate detection
  useEffect(() => {
    if (targetMode !== 'existing' || !targetTest || importMode === 'replace') {
      setExistingQuestions([]);
      return;
    }
    let active = true;
    fetchAdminTestDraft(targetTest.id, targetTest.kind)
      .then((draft) => {
        if (active && draft) {
          setExistingQuestions(draft.mcqs.map((m) => m.question));
        }
      })
      .catch(() => {
        if (active) setExistingQuestions([]);
      });
    return () => {
      active = false;
    };
  }, [targetMode, targetTest, importMode]);

  // Re-validate active preview when target test or mode changes
  useEffect(() => {
    setCandidates((prev) => {
      if (!prev) return prev;
      return revalidateMCQCandidates(prev, existingQuestions).items;
    });
  }, [existingQuestions]);

  const categoryOptions = useMemo(() => {
    const base =
      categories.length > 0
        ? categories.map((c) => c.name)
        : [...DEFAULT_MCQ_CATEGORY_NAMES];
    const seen = new Set(base.map(normalizeCategoryKey));
    const list = [...base];
    const current = newSubjectCategory.trim();
    if (current && !seen.has(normalizeCategoryKey(current))) {
      list.unshift(current);
    }
    return list;
  }, [categories, newSubjectCategory]);

  const handleCategorySwitch = (kind: TestKind) => {
    setSelectedCategoryKind(kind);
    if (categories.length === 0) {
      setNewSubjectCategory(
        kind === 'past_paper'
          ? 'Undergraduate Entry Test'
          : kind === 'expected_paper'
            ? 'Expected Practice Paper'
            : 'Full Syllabus Mock Test',
      );
    } else if (!categories.some((c) => normalizeCategoryKey(c.name) === normalizeCategoryKey(newSubjectCategory))) {
      setNewSubjectCategory(categories[0].name);
    }
    setErrorMsg('');
    setUploadFailedRetryReady(false);
    const matches = activeTests.filter((t) => t.kind === kind);
    if (matches.length === 0) {
      setTargetMode('create_new');
      setSelectedTestId('');
    } else {
      setSelectedTestId(matches[0].id);
    }
  };

  const summary = useMemo(() => {
    if (!candidates) return null;
    const validCount = candidates.filter((c) => c.isValid).length;
    const duplicateCount = candidates.filter((c) =>
      c.issues.includes('duplicate_question'),
    ).length;
    const missingExplanationCount = candidates.filter(
      (c) => c.isValid && !c.explanation.trim(),
    ).length;
    const invalidNonDuplicateCount = candidates.filter(
      (c) => !c.isValid && !(c.issues.length === 1 && c.issues[0] === 'duplicate_question'),
    ).length;
    return {
      total: candidates.length,
      validCount,
      duplicateCount,
      invalidNonDuplicateCount,
      invalidCount: candidates.length - validCount,
      missingExplanationCount,
    };
  }, [candidates]);

  const existingBaseCount =
    targetMode === 'existing' && targetTest && importMode === 'append'
      ? targetTest.mcqCount
      : 0;
  const maxForKind = getMaxMcqsForKind(selectedCategoryKind);
  const projectedTotal = existingBaseCount + (summary?.validCount || 0);
  const exceedsKindCap = projectedTotal > maxForKind;

  const canPublishPreview = useMemo(() => {
    if (!summary || summary.validCount === 0) return false;
    if (summary.invalidNonDuplicateCount > 0) return false;
    if (targetMode === 'create_new' && newTitle.trim().length < 2) return false;
    if (selectedCategoryKind === 'mock') {
      return projectedTotal === MOCK_TEST_REQUIRED_MCQS;
    }
    return projectedTotal >= 1 && projectedTotal <= maxForKind;
  }, [summary, targetMode, newTitle, selectedCategoryKind, projectedTotal, maxForKind]);

  const publishBlockReason = useMemo(() => {
    if (!summary) return '';
    if (targetMode === 'create_new' && newTitle.trim().length < 2) {
      return 'Enter a manual Test Title (at least 2 characters) first.';
    }
    if (summary.invalidNonDuplicateCount > 0) {
      return `Fix or remove ${summary.invalidNonDuplicateCount} invalid MCQ(s) before publishing, or Save as Draft first.`;
    }
    if (selectedCategoryKind === 'mock' && projectedTotal !== MOCK_TEST_REQUIRED_MCQS) {
      if (projectedTotal < MOCK_TEST_REQUIRED_MCQS) {
        return `Mock Tests require exactly ${MOCK_TEST_REQUIRED_MCQS} MCQs to publish (projected total: ${projectedTotal}/${MOCK_TEST_REQUIRED_MCQS}). Click "Save as Draft" to store partial progress permanently.`;
      }
      return `Mock Tests cannot exceed ${MOCK_TEST_REQUIRED_MCQS} MCQs (projected total: ${projectedTotal}). Remove ${projectedTotal - MOCK_TEST_REQUIRED_MCQS} MCQ(s) first.`;
    }
    if (selectedCategoryKind !== 'mock' && projectedTotal > maxForKind) {
      return `${getTestKindLabel(selectedCategoryKind)}s cannot exceed ${maxForKind} MCQs.`;
    }
    return '';
  }, [summary, targetMode, newTitle, selectedCategoryKind, projectedTotal, maxForKind]);

  const resetPreviewKey = () => {
    setBatchIdempotencyKey(generateSafeId('batch'));
    setUploadFailedRetryReady(false);
  };

  const resolveOrCreateTargetTest = async (): Promise<AdminTestSummary> => {
    if (targetMode === 'existing') {
      if (!targetTest) {
        throw new Error(
          `Select an existing ${getTestKindLabel(selectedCategoryKind)} or switch to "Create New".`,
        );
      }
      return targetTest;
    }

    const cleanTitle = newTitle.trim();
    if (cleanTitle.length < 2) {
      throw new Error('Please enter the Test Title manually (at least 2 characters).');
    }

    const durationMinutes = resolveTestDurationMinutes(
      selectedCategoryKind,
      selectedCategoryKind === 'mock' ? MOCK_TEST_FIXED_DURATION_MINUTES : newDurationMinutes,
    );
    const defaultCat =
      selectedCategoryKind === 'past_paper'
        ? 'Undergraduate Entry Test'
        : selectedCategoryKind === 'expected_paper'
          ? 'Expected Practice Paper'
          : 'Full Syllabus Mock Test';
    const cleanSubject = newSubjectCategory.trim() || defaultCat;
    const cleanYear = selectedCategoryKind === 'past_paper' ? newYear : undefined;
    const displayOrder = activeTests.length + 1;

    const newId = await createAdminTestDraft({
      kind: selectedCategoryKind,
      title: cleanTitle,
      category: cleanSubject,
      description: newDescription,
      year: cleanYear,
      durationMinutes,
      displayOrder,
    });

    const createdSummary: AdminTestSummary = {
      id: newId,
      kind: selectedCategoryKind,
      title: cleanTitle,
      category: cleanSubject,
      description: newDescription.trim(),
      year: cleanYear,
      durationMinutes,
      displayOrder,
      mcqCount: 0,
      isPublished: false,
      isArchived: false,
      hasUnpublishedDraft: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Switch to existing mode referencing this permanently saved Firestore document so retries never create duplicates
    setTargetMode('existing');
    setSelectedTestId(newId);
    return createdSummary;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const text = await file.text();
      setUploadedFileName(file.name);
      if (activeTab === 'bulk_paste') {
        setRawText(text);
      } else {
        setServerBatchText(text);
      }
      const parsed = parseStructuredMcqBatchInput(text, existingQuestions);
      if (parsed.items.length === 0) {
        setErrorMsg(
          `Loaded "${file.name}", but no MCQs were detected. Ensure the file contains valid JSON or Q1/A/B/C/D/Correct formatted MCQs.`,
        );
        return;
      }
      setPreviewOrigin(activeTab);
      setCandidates(parsed.items);
      setEditingId(null);
      resetPreviewKey();
    } catch {
      setErrorMsg('Unable to read the selected file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handlePreviewBulkText = () => {
    setErrorMsg('');
    setUploadReport(null);
    if (targetMode === 'create_new' && newTitle.trim().length < 2) {
      setErrorMsg('Please enter the manual Test Title first before previewing MCQs.');
      return;
    }
    if (targetMode === 'existing' && !targetTest) {
      setErrorMsg('Select a target Mock Test, Past Paper, or Expected Paper, or choose "Create New".');
      return;
    }
    if (!rawText.trim()) {
      setErrorMsg('Please paste MCQ plain text or JSON, or upload a .json / .txt file first.');
      return;
    }
    const parsed = parseStructuredMcqBatchInput(rawText, existingQuestions);
    if (parsed.items.length === 0) {
      setErrorMsg('No MCQs could be detected. Check formatting and try again.');
      return;
    }
    setPreviewOrigin('bulk_paste');
    setCandidates(parsed.items);
    setEditingId(null);
    resetPreviewKey();
  };

  const handlePreviewServerBatch = () => {
    setErrorMsg('');
    setUploadReport(null);
    if (targetMode === 'create_new' && newTitle.trim().length < 2) {
      setErrorMsg('Please enter the manual Test Title first.');
      return;
    }
    if (targetMode === 'existing' && !targetTest) {
      setErrorMsg('Select a target Mock Test, Past Paper, or Expected Paper, or choose "Create New".');
      return;
    }
    if (!serverBatchText.trim()) {
      setErrorMsg('Paste an AI Studio JSON batch or plain-text MCQs first.');
      return;
    }
    const parsed = parseStructuredMcqBatchInput(serverBatchText, existingQuestions);
    if (parsed.items.length === 0) {
      setErrorMsg('No MCQs could be detected in the AI Studio batch. Check formatting.');
      return;
    }
    setPreviewOrigin('ai_studio_server');
    setCandidates(parsed.items);
    setEditingId(null);
    resetPreviewKey();
  };

  const handleDirectServerUpload = async () => {
    if (!serverBatchText.trim()) {
      setErrorMsg('Paste an AI Studio JSON batch or MCQ text first.');
      return;
    }

    setImporting(true);
    setErrorMsg('');
    setUploadReport(null);
    setUploadFailedRetryReady(false);
    try {
      const resolvedTest = await resolveOrCreateTargetTest();
      const report = await uploadMcqsViaServerEndpoint({
        testId: resolvedTest.id,
        testKind: resolvedTest.kind,
        mode: importMode,
        publishNow: publishNowForDirect,
        idempotencyKey: generateSafeId('srvbatch'),
        mcqs: serverBatchText,
      });
      setUploadReport(report);
      if (report.success) {
        setServerBatchText('');
        await onImported();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Server endpoint upload failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleAiGenerate = async (autoUpload: boolean) => {
    const cleanPrompt = aiPrompt.trim();
    if (cleanPrompt.length < 3) {
      setErrorMsg('Enter a topic or instruction for AI Studio MCQ generation.');
      return;
    }

    setAiGenerating(true);
    setErrorMsg('');
    setUploadReport(null);
    setUploadFailedRetryReady(false);
    const nextHistory: AiChatHistoryItem[] = [
      ...aiChatHistory,
      { role: 'user', content: cleanPrompt },
    ];

    try {
      const resolvedTest = await resolveOrCreateTargetTest();
      const res = await generateMcqsViaAiStudioServer({
        testId: resolvedTest.id,
        testKind: resolvedTest.kind,
        testTitle: resolvedTest.title,
        testCategory: resolvedTest.category,
        prompt: cleanPrompt,
        count: aiCount,
        difficulty: aiDifficulty,
        mode: importMode,
        publishNow: publishNowForDirect,
        autoUpload,
        idempotencyKey: generateSafeId('aigen'),
        messages: aiChatHistory,
      });

      setAiChatHistory([
        ...nextHistory,
        { role: 'assistant', content: res.assistantMessage },
      ]);
      setAiPrompt('');

      if (autoUpload && res.uploadReport) {
        setUploadReport(res.uploadReport);
        setCandidates(null);
        if (res.uploadReport.success) {
          await onImported();
        }
      } else {
        setPreviewOrigin('ai_studio_server');
        setCandidates(res.parsed.items);
        setEditingId(null);
        resetPreviewKey();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI MCQ generation failed.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleUpdateCandidate = (
    tempId: string,
    updater: (prev: ParsedMCQCandidate) => ParsedMCQCandidate,
  ) => {
    if (!candidates) return;
    const updated = candidates.map((c) => (c.tempId === tempId ? updater(c) : c));
    const revalidated = revalidateMCQCandidates(updated, existingQuestions);
    setCandidates(revalidated.items);
    resetPreviewKey();
  };

  const handleRemoveCandidate = (tempId: string) => {
    if (!candidates) return;
    const filtered = candidates.filter((c) => c.tempId !== tempId);
    const revalidated = revalidateMCQCandidates(filtered, existingQuestions);
    setCandidates(revalidated.items);
    resetPreviewKey();
  };

  const executePreviewUpload = async (publishAfterSave: boolean) => {
    if (!candidates) return;
    const validItems = candidates.filter((c) => c.isValid);
    const duplicateOnlyItems = candidates.filter(
      (c) => !c.isValid && c.issues.length === 1 && c.issues[0] === 'duplicate_question',
    );
    const invalidItems = candidates.filter(
      (c) => !c.isValid && !(c.issues.length === 1 && c.issues[0] === 'duplicate_question'),
    );

    if (validItems.length === 0) {
      setErrorMsg('Fix at least one invalid/duplicate MCQ before saving.');
      return;
    }

    if (publishAfterSave && !canPublishPreview) {
      setErrorMsg(publishBlockReason || 'Test does not meet publish requirements yet.');
      return;
    }

    setImporting(true);
    setErrorMsg('');
    setUploadReport(null);
    setUploadFailedRetryReady(false);

    try {
      const resolvedTest = await resolveOrCreateTargetTest();
      const formattedValid = validItems.map((c) => ({
        question: c.question,
        options: c.options,
        correctOption: c.correctOption as OptionKey,
        explanation: c.explanation,
      }));

      let report: UploadReport;
      if (previewOrigin === 'ai_studio_server') {
        report = await uploadMcqsViaServerEndpoint({
          testId: resolvedTest.id,
          testKind: resolvedTest.kind,
          mode: importMode,
          publishNow: publishAfterSave,
          idempotencyKey: batchIdempotencyKey,
          mcqs: formattedValid,
        });
      } else {
        report = await importMcqsBatchClient({
          test: resolvedTest,
          mode: importMode,
          publishNow: publishAfterSave,
          incomingMcqs: formattedValid,
          skippedDuplicatesFromParser: duplicateOnlyItems.length,
          invalidItems: invalidItems.map((item) => ({
            index: item.order,
            question: item.question.slice(0, 120) || '(Empty question)',
            issues: item.issueMessages,
          })),
          receivedCount: candidates.length,
          idempotencyKey: batchIdempotencyKey,
        });
      }

      setUploadReport(report);
      if (report.success) {
        await onImported();
        setCandidates(null);
        setUploadedFileName('');
        if (previewOrigin === 'bulk_paste') {
          setRawText('');
        } else {
          setServerBatchText('');
        }
      } else {
        setUploadFailedRetryReady(true);
      }
    } catch (err) {
      setUploadFailedRetryReady(true);
      setErrorMsg(
        err instanceof Error
          ? `${err.message} Your validated MCQ preview is preserved below for safe retry.`
          : 'Failed to upload MCQs. Your preview is preserved for safe retry.',
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 sm:p-6 space-y-6">
        {/* Header + Method Switch */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E7E0D4] dark:border-[#2E3036] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              Upload &amp; Validate Test MCQs
            </h2>
            <p className="text-xs sm:text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
              Step-by-step workflow: select category, enter title or pick a test, upload MCQs,
              review &amp; fix errors, then Save Draft or Publish.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="MCQ Upload Methods"
            className="inline-flex rounded-xl bg-[#F7F1E7] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-1 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bulk_paste'}
              onClick={() => {
                setActiveTab('bulk_paste');
                setErrorMsg('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'bulk_paste'
                  ? 'bg-[#702B32] text-white shadow-xs'
                  : 'text-[#252525]/80 dark:text-[#E7E1D7] hover:text-[#252525] dark:hover:text-white'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Bulk Paste / JSON / File</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai_studio_server'}
              onClick={() => {
                setActiveTab('ai_studio_server');
                setErrorMsg('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'ai_studio_server'
                  ? 'bg-[#38633D] text-white shadow-xs'
                  : 'text-[#252525]/80 dark:text-[#E7E1D7] hover:text-[#252525] dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Studio &amp; Server API</span>
            </button>
          </div>
        </div>

        {/* STEP 1: Select Test Type & Custom Categories */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#702B32] dark:text-[#F08A98]">
              Step 1 · Select Paper / Test Category
            </p>
            <button
              type="button"
              onClick={() => setShowCategoriesManager((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showCategoriesManager
                  ? 'bg-[#6D1A24] text-white border-[#6D1A24]'
                  : 'bg-[#FFF9F5] dark:bg-[#202228] border-[#C9A45C] dark:border-[#C9A45C]/50 text-[#6D1A24] dark:text-[#F2C14E] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2C34]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {showCategoriesManager
                  ? 'Hide Category Manager'
                  : `Manage Categories (${categories.length})`}
              </span>
            </button>
          </div>

          {showCategoriesManager && (
            <McqCategoriesManager
              categories={categories}
              tests={tests}
              allTestsLoaded={allTestsLoaded}
              selectedCategoryName={newSubjectCategory}
              onSelectCategoryName={(name) => setNewSubjectCategory(name)}
              onRefresh={onImported}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleCategorySwitch('mock')}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                selectedCategoryKind === 'mock'
                  ? 'border-[#38633D] dark:border-[#5FD09A] bg-emerald-50/50 dark:bg-[#087443]/20 ring-1 ring-[#38633D] dark:ring-[#5FD09A]'
                  : 'border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] hover:border-[#C9A45C]'
              }`}
            >
              <p className="font-display font-bold text-sm text-[#252525] dark:text-[#F4EFE6]">Mock Test</p>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-0.5">
                Fixed Pattern: <strong className="dark:text-[#F4EFE6]">100 MCQs</strong> · <strong className="dark:text-[#F4EFE6]">100 Minutes</strong> (Required to
                publish)
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySwitch('past_paper')}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                selectedCategoryKind === 'past_paper'
                  ? 'border-[#702B32] dark:border-[#F08A98] bg-[#F7F1E7] dark:bg-[#702B32]/20 ring-1 ring-[#702B32] dark:ring-[#F08A98]'
                  : 'border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] hover:border-[#C9A45C]'
              }`}
            >
              <p className="font-display font-bold text-sm text-[#252525] dark:text-[#F4EFE6]">Past Paper</p>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-0.5">
                Flexible MCQ count (1–250), custom Year &amp; Duration, manual Paper Title
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleCategorySwitch('expected_paper')}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                selectedCategoryKind === 'expected_paper'
                  ? 'border-[#6D1A24] dark:border-[#F2C14E] bg-[#FFF8EF] dark:bg-[#2A2218] ring-1 ring-[#6D1A24] dark:ring-[#F2C14E]'
                  : 'border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] hover:border-[#F2C14E]'
              }`}
            >
              <p className="font-display font-bold text-sm text-[#6D1A24] dark:text-[#F2C14E] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Expected Paper</span>
              </p>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] mt-0.5">
                Flexible MCQ count (1–250), custom Duration &amp; Category, manual Paper Title
              </p>
            </button>
          </div>
        </div>

        {/* STEP 2: Target Test (Existing vs Manual Create New) */}
        <div className="space-y-3 rounded-2xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#702B32] dark:text-[#F08A98]">
              Step 2 · Choose Target {getTestKindLabel(selectedCategoryKind)}
            </p>
            <div className="inline-flex rounded-lg bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] p-0.5">
              <button
                type="button"
                disabled={categoryTests.length === 0}
                onClick={() => setTargetMode('existing')}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-45 ${
                  targetMode === 'existing'
                    ? 'bg-[#38633D] text-white'
                    : 'text-[#252525]/75 dark:text-[#B8B2A6]'
                }`}
              >
                Existing ({categoryTests.length})
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('create_new')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  targetMode === 'create_new'
                    ? 'bg-[#702B32] text-white'
                    : 'text-[#252525]/75 dark:text-[#B8B2A6]'
                }`}
              >
                <PlusCircle className="w-3 h-3" />
                <span>Create New</span>
              </button>
            </div>
          </div>

          {targetMode === 'existing' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="mcq-target-test" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                  Select {getTestKindLabel(selectedCategoryKind)}
                </label>
                <select
                  id="mcq-target-test"
                  value={selectedTestId}
                  disabled={categoryTests.length === 0}
                  onChange={(e) => setSelectedTestId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#38633D] disabled:opacity-60"
                >
                  {categoryTests.length === 0 ? (
                    <option value="">No items in this section yet</option>
                  ) : (
                    categoryTests.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.mcqCount}
                        {t.kind === 'mock' ? '/100' : ''} MCQs ·{' '}
                        {t.isPublished ? 'Published' : 'Draft'})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="mcq-import-mode" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                  Import Mode
                </label>
                <select
                  id="mcq-import-mode"
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'append' | 'replace')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] focus:outline-2 focus:outline-[#38633D]"
                >
                  <option value="append">Append new MCQs (skip duplicates)</option>
                  <option value="replace">Replace existing draft MCQs</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedCategoryKind === 'mock' && (
                <div className="rounded-xl bg-white dark:bg-[#18191E] border border-[#C9A45C]/60 dark:border-[#C9A45C]/40 px-3.5 py-2 text-xs text-[#252525] dark:text-[#F4EFE6] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#702B32] dark:text-[#F08A98] shrink-0" />
                  <span>
                    Fixed Mock Test settings: <strong>100 MCQs required to publish</strong> ·{' '}
                    <strong>100 Minutes fixed duration</strong>. Creating a test generates a new
                    permanent document ID even if another test shares a similar name.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="new-upload-title" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                    {getTestKindLabel(selectedCategoryKind)} Title (Manual)
                  </label>
                  <input
                    id="new-upload-title"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={
                      selectedCategoryKind === 'mock'
                        ? 'e.g. SAU Mock Test 2 — Pre-Agriculture'
                        : selectedCategoryKind === 'expected_paper'
                          ? 'e.g. SAU Expected Paper 2027 — Set A'
                          : 'e.g. SAU Past Paper 2024 — Morning Shift'
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label htmlFor="new-upload-subject" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7]">
                      MCQ Category
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowCategoriesManager(true)}
                      className="text-[11px] font-semibold text-[#6D1A24] dark:text-[#F2C14E] hover:underline cursor-pointer"
                    >
                      + New Category
                    </button>
                  </div>
                  <select
                    id="new-upload-subject"
                    value={newSubjectCategory}
                    onChange={(e) => setNewSubjectCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                  >
                    {categoryOptions.map((catName) => (
                      <option key={catName} value={catName}>
                        {catName}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedCategoryKind === 'past_paper' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="new-upload-year" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                        Year
                      </label>
                      <input
                        id="new-upload-year"
                        type="number"
                        min={1995}
                        max={2035}
                        value={newYear}
                        onChange={(e) => setNewYear(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-upload-duration"
                        className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1"
                      >
                        Minutes
                      </label>
                      <input
                        id="new-upload-duration"
                        type="number"
                        min={1}
                        max={300}
                        value={newDurationMinutes}
                        onChange={(e) => setNewDurationMinutes(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                      />
                    </div>
                  </div>
                ) : selectedCategoryKind === 'expected_paper' ? (
                  <div>
                    <label
                      htmlFor="new-upload-duration"
                      className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1"
                    >
                      Duration (Minutes)
                    </label>
                    <input
                      id="new-upload-duration"
                      type="number"
                      min={1}
                      max={300}
                      value={newDurationMinutes}
                      onChange={(e) => setNewDurationMinutes(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">Duration (Fixed)</label>
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={`${MOCK_TEST_FIXED_DURATION_MINUTES} Minutes`}
                      className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#EFECE6] dark:bg-[#18191E] text-sm text-[#252525]/75 dark:text-[#B8B2A6]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="new-upload-desc" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  Description (Optional)
                </label>
                <input
                  id="new-upload-desc"
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Optional instructions or syllabus summary"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E]"
                />
              </div>
            </div>
          )}

          {targetMode === 'existing' && targetTest && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#252525]/75 dark:text-[#B8B2A6] pt-1 border-t border-[#E7E0D4] dark:border-[#2E3036]">
              <span>
                Selected ID: <code className="font-mono dark:text-[#E7E1D7]">{targetTest.id}</code> · Currently{' '}
                <strong className="dark:text-[#F4EFE6]">
                  {targetTest.mcqCount}
                  {targetTest.kind === 'mock' ? ` / ${MOCK_TEST_REQUIRED_MCQS}` : ''} MCQs
                </strong>{' '}
                · {targetTest.durationMinutes} Min
              </span>
              {targetTest.kind === 'mock' && targetTest.mcqCount < MOCK_TEST_REQUIRED_MCQS && (
                <span className="font-semibold text-[#702B32] dark:text-[#F08A98]">
                  {MOCK_TEST_REQUIRED_MCQS - targetTest.mcqCount} more MCQ(s) needed to publish
                </span>
              )}
            </div>
          )}
        </div>

        {/* METHOD 1: BULK PASTE / JSON / FILE UPLOAD */}
        {activeTab === 'bulk_paste' && (
          <div className="space-y-4 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="mcq-paste-area" className="block text-sm font-medium text-[#252525] dark:text-[#F4EFE6]">
                Step 3 · Paste MCQs (Plain Text / JSON) or Upload File
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  onChange={handleFileUpload}
                  className="sr-only"
                  id="mcq-file-upload-input"
                />
                <label
                  htmlFor="mcq-file-upload-input"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#38633D] dark:border-[#5FD09A]/50 bg-emerald-50/60 dark:bg-[#087443]/25 text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-emerald-50 dark:hover:bg-[#087443]/40 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Upload .json / .txt</span>
                </label>
                <button
                  type="button"
                  onClick={() => setRawText(SAMPLE_MCQ_TEXT)}
                  className="px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] cursor-pointer"
                >
                  Insert Sample Text
                </button>
                <button
                  type="button"
                  onClick={() => setRawText(SAMPLE_AI_STUDIO_JSON)}
                  className="px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] cursor-pointer"
                >
                  Insert Sample JSON
                </button>
              </div>
            </div>

            {uploadedFileName && (
              <div className="text-xs text-[#38633D] dark:text-[#5FD09A] font-medium">
                Loaded file: <code className="font-mono">{uploadedFileName}</code>
              </div>
            )}

            <textarea
              id="mcq-paste-area"
              rows={10}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Q1. Which organelle is called the powerhouse of the cell?\nA. Nucleus\nB. Mitochondria\nC. Ribosome\nD. Golgi Body\nCorrect: B\nExplanation: Mitochondria produce most cellular ATP.`}
              className="w-full p-4 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm font-mono leading-relaxed text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#121316] focus:outline-2 focus:outline-[#38633D]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                <Info className="w-4 h-4 text-[#38633D] dark:text-[#5FD09A] shrink-0" />
                <span>
                  Validates question text, Options A–D, Correct Answer, Explanation check, and
                  duplicates before saving.
                </span>
              </div>

              <button
                type="button"
                onClick={handlePreviewBulkText}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#38633D] text-white text-sm font-semibold hover:bg-[#294B2D] transition-colors cursor-pointer"
              >
                <FileUp className="w-4 h-4" />
                <span>Preview &amp; Validate</span>
              </button>
            </div>
          </div>
        )}

        {/* METHOD 2: AI STUDIO CHAT & VERIFIED SERVER ENDPOINT */}
        {activeTab === 'ai_studio_server' && (
          <div className="space-y-6 pt-1">
            <label className="flex items-start gap-2.5 rounded-xl bg-[#FAF9F6] dark:bg-[#202228] border border-[#E7E0D4] dark:border-[#2E3036] px-3.5 py-2.5 text-xs sm:text-sm text-[#252525] dark:text-[#E7E1D7] cursor-pointer">
              <input
                type="checkbox"
                checked={publishNowForDirect}
                onChange={(e) => setPublishNowForDirect(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#38633D]"
              />
              <span>
                <strong className="dark:text-[#F4EFE6]">Publish immediately</strong> after direct server upload (for Mock Tests,
                publishing only succeeds when the total reaches exactly{' '}
                {MOCK_TEST_REQUIRED_MCQS} valid MCQs; otherwise use <em>Preview</em> first).
              </span>
            </label>

            {/* Built-in AI Studio Chat Generator */}
            <div className="rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#202228] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-[#38633D] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                      AI Studio Chat MCQ Generator
                    </h3>
                    <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                      Generates SAU-tailored MCQs on the server and saves via verified Firebase
                      admin auth.
                    </p>
                  </div>
                </div>
                {geminiConfigured !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      geminiConfigured
                        ? 'bg-emerald-50 dark:bg-[#087443]/25 text-[#38633D] dark:text-[#5FD09A] border border-emerald-200 dark:border-[#5FD09A]/40'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-700/60'
                    }`}
                  >
                    <Server className="w-3.5 h-3.5" />
                    <span>
                      {geminiConfigured ? 'Server AI Ready' : 'GEMINI_API_KEY Not Set'}
                    </span>
                  </span>
                )}
              </div>

              {geminiConfigured === false && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                  Live Gemini generation requires <code className="font-mono">GEMINI_API_KEY</code>{' '}
                  in server Secrets. You can still paste or upload an AI Studio JSON/text batch
                  below through <code className="font-mono">/api/admin/mcqs/upload</code>.
                </div>
              )}

              {aiChatHistory.length > 0 && (
                <div className="max-h-52 overflow-y-auto space-y-2 rounded-xl bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#2E3036] p-3">
                  {aiChatHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#F7F1E7] dark:bg-[#202228] text-[#252525] dark:text-[#F4EFE6] font-medium ml-6'
                          : 'bg-emerald-50/70 dark:bg-[#087443]/25 text-[#252525] dark:text-[#E7E1D7] mr-6 border border-emerald-200/70 dark:border-[#5FD09A]/35'
                      }`}
                    >
                      <span className="font-bold uppercase tracking-wide text-[10px] mr-1.5 text-[#702B32] dark:text-[#F08A98]">
                        {msg.role === 'user' ? 'Admin' : 'AI Studio'}:
                      </span>
                      {msg.content}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ai-mcq-count" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                    MCQs Count (1-30)
                  </label>
                  <input
                    id="ai-mcq-count"
                    type="number"
                    min={1}
                    max={30}
                    value={aiCount}
                    onChange={(e) =>
                      setAiCount(Math.max(1, Math.min(30, Number(e.target.value) || 5)))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                  />
                </div>
                <div>
                  <label htmlFor="ai-mcq-difficulty" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                    Difficulty Level
                  </label>
                  <select
                    id="ai-mcq-difficulty"
                    value={aiDifficulty}
                    onChange={(e) =>
                      setAiDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                  >
                    <option value="easy">Easy (Foundational)</option>
                    <option value="medium">Medium (SAU Standard)</option>
                    <option value="hard">Hard (Analytical)</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      setAiPrompt(
                        `Generate ${aiCount} ${aiDifficulty} MCQs for ${
                          targetTest
                            ? `${targetTest.title} (${targetTest.category})`
                            : newTitle.trim() || 'SAU Entry Test'
                        } covering key syllabus concepts.`,
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#18191E] text-xs font-semibold text-[#38633D] dark:text-[#5FD09A] hover:bg-[#F7F1E7] dark:hover:bg-[#282B33] cursor-pointer"
                  >
                    Fill Topic Prompt
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="ai-chat-prompt" className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">
                  AI Studio Chat Instruction / Syllabus Topic
                </label>
                <textarea
                  id="ai-chat-prompt"
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Generate 10 Biology MCQs on cell organelles, osmosis, and plant physiology for SAU Entry Test."
                  className="w-full p-3 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:outline-2 focus:outline-[#38633D]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={() => void handleAiGenerate(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#38633D] dark:border-[#5FD09A]/60 bg-white dark:bg-[#18191E] text-[#38633D] dark:text-[#5FD09A] text-xs sm:text-sm font-semibold hover:bg-emerald-50 dark:hover:bg-[#087443]/25 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{aiGenerating ? 'Generating...' : 'Generate & Preview'}</span>
                </button>
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={() => void handleAiGenerate(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#38633D] text-white text-xs sm:text-sm font-semibold hover:bg-[#294B2D] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{aiGenerating ? 'Working...' : 'Generate & Auto-Upload'}</span>
                </button>
              </div>
            </div>

            {/* Direct AI Studio Batch -> Server Endpoint Upload */}
            <div className="rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] bg-white dark:bg-[#18191E] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-[#702B32] dark:text-[#F08A98]" />
                  <h3 className="font-display text-base font-bold text-[#252525] dark:text-[#F4EFE6]">
                    Upload AI Studio Batch via Server Endpoint
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setServerBatchText(SAMPLE_AI_STUDIO_JSON)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#702B32] dark:text-[#F08A98] hover:bg-[#F7F1E7] dark:hover:bg-[#202228] cursor-pointer"
                >
                  <ClipboardCopy className="w-3 h-3" />
                  <span>Insert Sample Batch JSON</span>
                </button>
              </div>

              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6]">
                Paste a JSON batch (<code className="font-mono dark:text-[#E7E1D7]">{`{ "mcqs": [...] }`}</code>) or
                plain-text MCQs. Submitting sends an authenticated request to{' '}
                <code className="font-mono dark:text-[#E7E1D7]">POST /api/admin/mcqs/upload</code> with your verified
                Firebase ID token.
              </p>

              <textarea
                id="server-batch-input"
                rows={7}
                value={serverBatchText}
                onChange={(e) => setServerBatchText(e.target.value)}
                placeholder={SAMPLE_AI_STUDIO_JSON}
                className="w-full p-3.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-xs sm:text-sm font-mono leading-relaxed text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#121316] focus:outline-2 focus:outline-[#38633D]"
              />

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={importing}
                  onClick={handlePreviewServerBatch}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#202228] text-[#252525] dark:text-[#E7E1D7] text-xs sm:text-sm font-semibold hover:bg-[#F7F1E7] dark:hover:bg-[#282B33] disabled:opacity-50 cursor-pointer"
                >
                  <FileUp className="w-4 h-4" />
                  <span>Preview &amp; Validate Batch</span>
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleDirectServerUpload()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#702B32] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-50 cursor-pointer"
                >
                  <Server className="w-4 h-4" />
                  <span>{importing ? 'Uploading...' : 'Upload via Server Endpoint'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span>{errorMsg}</span>
            {uploadFailedRetryReady && candidates && summary && summary.validCount > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={() => void executePreviewUpload(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#702B32] text-white text-xs font-semibold hover:bg-[#5A2127] shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Safe Draft Upload</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Upload Report Card */}
      {uploadReport && (
        <div
          role="status"
          className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
            uploadReport.success
              ? 'bg-emerald-50/70 dark:bg-[#087443]/20 border-emerald-300 dark:border-[#5FD09A]/50'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/60'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={`w-5 h-5 shrink-0 ${
                  uploadReport.success ? 'text-[#38633D] dark:text-[#5FD09A]' : 'text-amber-700 dark:text-amber-300'
                }`}
              />
              <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                Upload Report — {uploadReport.testTitle}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#F4EFE6]">
                {getTestKindLabel(uploadReport.testKind)}
                {uploadReport.testSubjectCategory ? ` · ${uploadReport.testSubjectCategory}` : ''}
              </span>
              {uploadReport.idempotentReplay && (
                <span className="px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200">
                  Idempotent Replay
                </span>
              )}
              <span
                className={`px-2.5 py-1 rounded-lg ${
                  uploadReport.published
                    ? 'bg-[#38633D] text-white'
                    : 'bg-[#F7F1E7] dark:bg-[#202228] text-[#702B32] dark:text-[#F08A98]'
                }`}
              >
                {uploadReport.publishStatus ||
                  (uploadReport.published
                    ? 'Published (Live for Students)'
                    : 'Draft Only (Hidden from Students)')}
              </span>
            </div>
          </div>

          <p className="text-sm text-[#252525] dark:text-[#F4EFE6]">{uploadReport.message}</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Uploaded MCQs', value: uploadReport.receivedCount },
              { label: 'Valid MCQs', value: uploadReport.validCount },
              { label: 'Invalid MCQs', value: uploadReport.invalidCount },
              { label: 'Duplicate MCQs', value: uploadReport.skippedDuplicatesCount },
              { label: 'Added to Test', value: uploadReport.addedCount },
              { label: 'Total in Test', value: uploadReport.totalMcqsInTest },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#2E3036] px-3 py-2.5"
              >
                <p className="text-[11px] text-[#252525]/65 dark:text-[#B8B2A6] font-medium">{stat.label}</p>
                <p className="font-mono text-base font-bold text-[#252525] dark:text-[#F4EFE6] tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-white/80 dark:bg-[#18191E]/90 rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] px-3.5 py-2.5">
            <div>
              <span className="text-[#252525]/60 dark:text-[#B8B2A6]">Save Status: </span>
              <strong className="text-[#252525] dark:text-[#F4EFE6]">
                {uploadReport.saveStatus || (uploadReport.success ? 'Saved to Firestore' : 'Failed')}
              </strong>
            </div>
            <div>
              <span className="text-[#252525]/60 dark:text-[#B8B2A6]">Publish Status: </span>
              <strong className="text-[#252525] dark:text-[#F4EFE6]">
                {uploadReport.publishStatus ||
                  (uploadReport.published
                    ? 'Published (Live for Students)'
                    : 'Draft Only (Hidden from Students)')}
              </strong>
            </div>
            <div className="font-mono">
              <span className="text-[#252525]/60 dark:text-[#B8B2A6] font-sans">Firebase Document ID: </span>
              <strong className="text-[#252525] dark:text-[#F4EFE6]">{uploadReport.testId}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#252525]/70 dark:text-[#B8B2A6] font-mono">
            <span>Path: {uploadReport.collectionPath}</span>
            <span>Batches Committed: {uploadReport.batchesCommitted} · Key: {uploadReport.idempotencyKey}</span>
          </div>

          {uploadReport.invalidItems.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-[#18191E] border border-red-200 dark:border-red-800/60 p-3 space-y-1.5">
              <p className="text-xs font-bold text-red-800 dark:text-red-300">
                Skipped Invalid Items ({uploadReport.invalidItems.length}):
              </p>
              <ul className="text-xs text-red-800 dark:text-red-200 space-y-1 list-disc pl-5">
                {uploadReport.invalidItems.map((inv, idx) => (
                  <li key={idx}>
                    <strong>#{inv.index}</strong> ({inv.question}): {inv.issues.join(' ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Parsed Preview Section */}
      {candidates && summary && (
        <div className="bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E7E0D4] dark:border-[#2E3036] pb-4">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-[#252525] dark:text-[#F4EFE6]">
                Step 4 · Complete MCQ Preview ({summary.total} detected)
              </h3>
              <p className="text-xs text-[#252525]/80 dark:text-[#B8B2A6] tabular-nums">
                <span className="font-semibold text-[#38633D] dark:text-[#5FD09A]">{summary.validCount} Valid</span> ·{' '}
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  {summary.duplicateCount} Duplicate(s)
                </span>{' '}
                ·{' '}
                <span className="font-semibold text-[#702B32] dark:text-[#F08A98]">
                  {summary.invalidNonDuplicateCount} Invalid / Needs Fix
                </span>
                {summary.missingExplanationCount > 0 && (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-medium text-amber-800 dark:text-amber-300">
                      {summary.missingExplanationCount} Missing Explanation
                    </span>
                  </>
                )}
              </p>
              <p className="text-xs text-[#252525]/70 dark:text-[#B8B2A6] tabular-nums">
                Projected Test Total:{' '}
                <strong className="dark:text-[#F4EFE6]">
                  {projectedTotal}
                  {selectedCategoryKind === 'mock' ? ` / ${MOCK_TEST_REQUIRED_MCQS}` : ''} MCQs
                </strong>
                {selectedCategoryKind === 'mock' && ' · 100 Minutes Fixed'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={importing || summary.validCount === 0 || exceedsKindCap}
                onClick={() => void executePreviewUpload(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#38633D] dark:border-[#5FD09A]/60 bg-white dark:bg-[#18191E] text-[#38633D] dark:text-[#5FD09A] text-xs sm:text-sm font-semibold hover:bg-emerald-50 dark:hover:bg-[#087443]/25 disabled:opacity-45 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>
                  {importing
                    ? 'Saving...'
                    : `Save as Draft (${summary.validCount} Valid)`}
                </span>
              </button>

              <button
                type="button"
                disabled={importing || !canPublishPreview}
                title={canPublishPreview ? 'Save MCQs and publish live to students' : publishBlockReason}
                onClick={() => void executePreviewUpload(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#702B32] text-white text-xs sm:text-sm font-semibold hover:bg-[#5A2127] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{importing ? 'Publishing...' : 'Save & Publish'}</span>
              </button>
            </div>
          </div>

          {publishBlockReason && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <strong>Publish Gate:</strong> {publishBlockReason}
            </div>
          )}

          <div className="space-y-4">
            {candidates.map((item, idx) => {
              const isEditing = editingId === item.tempId;
              const isDuplicateOnly =
                !item.isValid &&
                item.issues.length === 1 &&
                item.issues[0] === 'duplicate_question';
              return (
                <div
                  key={item.tempId}
                  className={`rounded-xl border p-4 space-y-3 ${
                    item.isValid
                      ? 'bg-[#FAF9F6] dark:bg-[#202228] border-[#E7E0D4] dark:border-[#2E3036]'
                      : isDuplicateOnly
                        ? 'bg-amber-50/70 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700/60'
                        : 'bg-red-50/70 dark:bg-red-950/30 border-red-300 dark:border-red-800/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-[#252525] dark:text-[#F4EFE6]">
                        Q{idx + 1}
                      </span>
                      {item.isValid ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38633D] dark:text-[#5FD09A]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                        </span>
                      ) : isDuplicateOnly ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5" /> Duplicate (Will Skip)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-300">
                          <AlertTriangle className="w-3.5 h-3.5" /> Needs Fix
                        </span>
                      )}
                      {item.isValid && !item.explanation.trim() && (
                        <span className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 px-2 py-0.5 rounded">
                          No Explanation
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(isEditing ? null : item.tempId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] hover:bg-[#F7F1E7] dark:hover:bg-[#2A2D36] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{isEditing ? 'Done' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveCandidate(item.tempId)}
                        aria-label={`Remove question ${idx + 1}`}
                        className="p-1.5 rounded-lg bg-white dark:bg-[#18191E] border border-[#E7E0D4] dark:border-[#343740] text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {!item.isValid && (
                    <ul
                      className={`text-xs list-disc pl-5 space-y-0.5 ${
                        isDuplicateOnly ? 'text-amber-900 dark:text-amber-200' : 'text-red-800 dark:text-red-200'
                      }`}
                    >
                      {item.issueMessages.map((msg, mIdx) => (
                        <li key={mIdx}>{msg}</li>
                      ))}
                    </ul>
                  )}

                  {isEditing ? (
                    <div className="space-y-3 bg-white dark:bg-[#18191E] rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] p-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">Question</label>
                        <input
                          type="text"
                          value={item.question}
                          onChange={(e) =>
                            handleUpdateCandidate(item.tempId, (prev) => ({
                              ...prev,
                              question: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => (
                          <div key={key}>
                            <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">Option {key}</label>
                            <input
                              type="text"
                              value={item.options[key]}
                              onChange={(e) =>
                                handleUpdateCandidate(item.tempId, (prev) => ({
                                  ...prev,
                                  options: { ...prev.options, [key]: e.target.value },
                                }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">Correct Answer</label>
                          <select
                            value={item.correctOption}
                            onChange={(e) =>
                              handleUpdateCandidate(item.tempId, (prev) => ({
                                ...prev,
                                correctOption: e.target.value as OptionKey | '',
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                          >
                            <option value="">-- Select Correct Option --</option>
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                            <option value="D">D</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#252525] dark:text-[#E7E1D7] mb-1">Explanation</label>
                          <input
                            type="text"
                            value={item.explanation}
                            onChange={(e) =>
                              handleUpdateCandidate(item.tempId, (prev) => ({
                                ...prev,
                                explanation: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-[#D8D0C2] dark:border-[#343740] bg-white dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6]"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 text-sm">
                      <p className="font-semibold text-[#252525] dark:text-[#F4EFE6]">
                        {item.question || <em className="text-red-700 dark:text-red-300">Missing question text</em>}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => (
                          <div
                            key={key}
                            className={`px-3 py-1.5 rounded-lg border ${
                              item.correctOption === key
                                ? 'bg-emerald-50 dark:bg-[#087443]/25 border-emerald-300 dark:border-[#5FD09A]/50 font-semibold text-emerald-900 dark:text-[#A7F3D0]'
                                : 'bg-white dark:bg-[#18191E] border-[#E7E0D4] dark:border-[#2E3036] text-[#252525] dark:text-[#E7E1D7]'
                            }`}
                          >
                            <span className="font-mono font-bold mr-1.5">{key}.</span>
                            {item.options[key] || <em className="text-red-600 dark:text-red-300">Missing</em>}
                          </div>
                        ))}
                      </div>
                      {item.explanation && (
                        <p className="text-xs text-[#252525]/75 dark:text-[#B8B2A6]">
                          <strong className="dark:text-[#E7E1D7]">Explanation:</strong> {item.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
