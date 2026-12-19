import type { AnswerKey } from '@webchotreem/shared-types';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gamepad2,
  Image as ImageIcon,
  Music,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdultSidebarLayout } from '../components/AdultSidebarLayout';
import { PaginationBar } from '../components/PaginationBar';
import { apiRequest } from '../core/api';
import { audioManager } from '../core/audio-manager';
import {
  type ImportParseResult,
  parseImportFile,
  SAMPLE_CSV_TEMPLATE,
} from '../core/question-import';

type AssignmentStatus = 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';

interface ClassOption {
  id: string;
  name: string;
  joinCode: string;
}

interface GameTemplateOption {
  id: string;
  key: string;
  name: string;
  subtitle: string;
  isComingSoon: boolean;
}

interface PackSummary {
  id: string;
  title: string;
  topic: string;
  canEdit?: boolean;
  _count: { questions: number };
}

interface ClassGameItem {
  id: string;
  gameId: string;
  packId: string;
  classId: string | null;
  customTitle: string | null;
  displayTitle: string;
  customCoverUrl: string | null;
  timeLimitSeconds: number | null;
  status: AssignmentStatus;
  isActive: boolean;
  game: { id: string; key: string; name: string; subtitle: string; iconKey: string };
  pack: {
    id: string;
    title: string;
    topic: string;
    isShared: boolean;
    canEdit: boolean;
    _count: { questions: number };
  };
  classroom: { id: string; name: string; joinCode: string } | null;
  _count?: { sessions: number };
}

interface QuestionItem {
  id: string;
  orderIndex: number;
  promptText: string;
  promptImageUrl: string | null;
  audioUrl: string | null;
  optionsJson: Array<{ key: AnswerKey; text: string; imageUrl?: string | null }>;
  correctKey: AnswerKey;
}

interface QuestionPackDetail {
  id: string;
  title: string;
  canEdit?: boolean;
  questions: QuestionItem[];
}

interface PresignResponse {
  uploadUrl: string;
  storageKey: string;
  publicUrl: string;
  expiresInSeconds: number;
}

const DEFAULT_GAME_COVERS: Record<string, string> = {
  safe_garden: '/assets/games/game1-safe-garden-bg.webp',
  egg_picker: '/assets/games/game2-farmyard-bg.webp',
  care_garden: '/assets/games/game3-care-garden-bg.webp',
};

const CORE_ENGINE_LABELS: Record<string, string> = {
  safe_garden: 'Lõi: Bong bóng',
  egg_picker: 'Lõi: Gắp trứng',
  care_garden: 'Lõi: Trồng cây',
};

const STATUS_BADGES: Record<AssignmentStatus, { label: string; cls: string }> = {
  ACTIVE: {
    label: 'Đang mở',
    cls: 'bg-[var(--status-success-soft)] text-[var(--status-success)] border-[var(--primary)]/30',
  },
  HIDDEN: {
    label: 'Đang ẩn',
    cls: 'bg-[var(--accent-amber-soft)] text-amber-900 border-[var(--accent-amber)]/40',
  },
  ARCHIVED: {
    label: 'Lưu trữ',
    cls: 'bg-[var(--surface-muted)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  },
};

const GAMES_PAGE_SIZE = 7;
const QUESTIONS_PAGE_SIZE = 10;

export function QuestionBankPage() {
  const navigate = useNavigate();

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [gameTemplates, setGameTemplates] = useState<GameTemplateOption[]>([]);
  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [assignments, setAssignments] = useState<ClassGameItem[]>([]);

  const [filterClassId, setFilterClassId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AssignmentStatus>('ACTIVE');
  const [engineFilter, setEngineFilter] = useState<string>('');
  const [gameSearch, setGameSearch] = useState('');
  const [gamePage, setGamePage] = useState(1);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [packDetail, setPackDetail] = useState<QuestionPackDetail | null>(null);
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionPage, setQuestionPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Modal Tạo / Chỉnh sửa Trò chơi của lớp (đổi tên, đổi ảnh bìa S3, thời gian thi đấu)
  const [showGameModal, setShowGameModal] = useState(false);
  const [editingGameItem, setEditingGameItem] = useState<ClassGameItem | null>(null);
  const [formClassId, setFormClassId] = useState('');
  const [formTemplateId, setFormTemplateId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formCoverUrl, setFormCoverUrl] = useState('');
  const [formTimeLimit, setFormTimeLimit] = useState<string>('');
  const [formPackSource, setFormPackSource] = useState<string>('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [gameSaving, setGameSaving] = useState(false);

  // Modal Thêm / Sửa 1 câu hỏi + Upload Ảnh/Audio Presigned S3
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editOrder, setEditOrder] = useState(1);
  const [editPrompt, setEditPrompt] = useState('');
  const [editOptionA, setEditOptionA] = useState('');
  const [editOptionB, setEditOptionB] = useState('');
  const [editOptionC, setEditOptionC] = useState('');
  const [editOptionImgA, setEditOptionImgA] = useState('');
  const [editOptionImgB, setEditOptionImgB] = useState('');
  const [editOptionImgC, setEditOptionImgC] = useState('');
  const [editCorrectKey, setEditCorrectKey] = useState<AnswerKey>('A');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editAudioUrl, setEditAudioUrl] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState<
    'image' | 'audio' | 'optA' | 'optB' | 'optC' | null
  >(null);
  const [editorSaving, setEditorSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Modal Import hàng loạt (.xlsx / .csv / .json)
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportParseResult | null>(null);
  const [importing, setImporting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const assignQs = new URLSearchParams();
      if (filterClassId) assignQs.set('classId', filterClassId);
      const assignUrl = assignQs.toString()
        ? `/games/assignments?${assignQs.toString()}`
        : '/games/assignments';

      const [journeyMeta, templates, packList, assignList] = await Promise.all([
        apiRequest<{ classes: ClassOption[] }>('/analytics/journey'),
        apiRequest<GameTemplateOption[]>('/games'),
        apiRequest<PackSummary[]>('/questions/packs'),
        apiRequest<ClassGameItem[]>(assignUrl),
      ]);

      setClasses(journeyMeta.classes);
      setGameTemplates(templates.filter((t) => !t.isComingSoon));
      setPacks(packList);
      setAssignments(assignList);
      setSelectedAssignmentId((prev) => {
        if (prev && assignList.some((a) => a.id === prev)) return prev;
        const firstActive = assignList.find((a) => a.status === 'ACTIVE');
        return firstActive?.id ?? assignList[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách trò chơi & câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [filterClassId]);

  const selectedAssignment = assignments.find((a) => a.id === selectedAssignmentId) ?? null;

  const loadPackDetail = useCallback(async (packId: string) => {
    setDetailLoading(true);
    try {
      const detail = await apiRequest<QuestionPackDetail>(`/questions/packs/${packId}`);
      setPackDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được câu hỏi của trò chơi.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (selectedAssignment?.packId) {
      void loadPackDetail(selectedAssignment.packId);
    } else {
      setPackDetail(null);
    }
  }, [selectedAssignment?.packId, loadPackDetail]);

  const uploadToS3 = async (file: File, mediaType: 'image' | 'audio'): Promise<string> => {
    const presigned = await apiRequest<PresignResponse>('/storage/presign-upload', {
      method: 'POST',
      body: JSON.stringify({
        mediaType,
        contentType: file.type || (mediaType === 'image' ? 'image/png' : 'audio/mpeg'),
        fileSizeBytes: file.size,
        fileName: file.name,
      }),
    });
    const putRes = await fetch(presigned.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error(`Upload S3 thất bại (HTTP ${putRes.status}).`);
    }
    return presigned.publicUrl;
  };

  // --- CRUD Trò chơi của lớp ---
  const openCreateGameModal = () => {
    setEditingGameItem(null);
    setFormClassId(filterClassId || classes[0]?.id || '');
    setFormTemplateId(gameTemplates[0]?.id || '');
    setFormTitle('');
    setFormCoverUrl('');
    setFormTimeLimit('');
    setFormPackSource('');
    setShowGameModal(true);
  };

  const openEditGameModal = (item: ClassGameItem) => {
    setEditingGameItem(item);
    setFormClassId(item.classId ?? '');
    setFormTemplateId(item.gameId);
    setFormTitle(item.customTitle ?? item.displayTitle);
    setFormCoverUrl(item.customCoverUrl ?? '');
    setFormTimeLimit(item.timeLimitSeconds ? String(item.timeLimitSeconds) : '');
    setFormPackSource(item.packId);
    setShowGameModal(true);
  };

  const handleSaveGame = async (e: FormEvent) => {
    e.preventDefault();
    setGameSaving(true);
    setError(null);
    const parsedTime = formTimeLimit ? Number(formTimeLimit) : null;

    try {
      if (editingGameItem) {
        await apiRequest(`/games/assignments/${editingGameItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            customTitle: formTitle.trim() || null,
            customCoverUrl: formCoverUrl.trim() || null,
            timeLimitSeconds: parsedTime,
          }),
        });
        setToast(`Đã cập nhật trò chơi "${formTitle.trim() || editingGameItem.game.name}".`);
      } else {
        const created = await apiRequest<ClassGameItem>('/games/assignments', {
          method: 'POST',
          body: JSON.stringify({
            classId: formClassId,
            gameId: formTemplateId,
            customTitle: formTitle.trim() || undefined,
            customCoverUrl: formCoverUrl.trim() || undefined,
            timeLimitSeconds: parsedTime,
            ...(formPackSource ? { packId: formPackSource } : {}),
          }),
        });
        setToast(`Đã tạo trò chơi "${created.displayTitle}" thành công!`);
        setSelectedAssignmentId(created.id);
        setStatusFilter('ACTIVE');
      }
      setShowGameModal(false);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được trò chơi.');
    } finally {
      setGameSaving(false);
    }
  };

  const handleDuplicateGame = async (item: ClassGameItem) => {
    setBusyActionId(item.id);
    setError(null);
    try {
      const cloned = await apiRequest<ClassGameItem>(`/games/assignments/${item.id}/duplicate`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setToast(`Đã nhân bản thành "${cloned.displayTitle}" kèm toàn bộ câu hỏi riêng!`);
      setStatusFilter('ACTIVE');
      await loadWorkspace();
      setSelectedAssignmentId(cloned.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không nhân bản được trò chơi.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleChangeGameStatus = async (item: ClassGameItem, nextStatus: AssignmentStatus) => {
    setBusyActionId(item.id);
    setError(null);
    try {
      await apiRequest(`/games/assignments/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const label =
        nextStatus === 'ACTIVE' ? 'mở lại' : nextStatus === 'HIDDEN' ? 'tạm ẩn' : 'lưu trữ';
      setToast(`Đã ${label} trò chơi "${item.displayTitle}".`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không cập nhật được trạng thái trò chơi.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteGame = async (item: ClassGameItem) => {
    if (
      !window.confirm(
        `Xóa vĩnh viễn trò chơi "${item.displayTitle}"? (Nếu chỉ muốn giữ điểm thành tích hãy chọn Lưu trữ thay vì Xóa.)`,
      )
    ) {
      return;
    }
    setBusyActionId(item.id);
    setError(null);
    try {
      await apiRequest(`/games/assignments/${item.id}`, { method: 'DELETE' });
      setToast(`Đã xóa trò chơi "${item.displayTitle}".`);
      if (selectedAssignmentId === item.id) {
        setSelectedAssignmentId(null);
      }
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xóa được trò chơi.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleUnlockPackForEditing = async (item: ClassGameItem) => {
    setBusyActionId(item.id);
    setError(null);
    try {
      const res = await apiRequest<{ packId: string }>(
        `/games/assignments/${item.id}/detach-pack`,
        {
          method: 'POST',
        },
      );
      setToast('Đã tách bộ câu hỏi riêng cho trò chơi này — cô giáo có thể thêm/sửa/xóa tự do!');
      await loadWorkspace();
      await loadPackDetail(res.packId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tách được bộ câu hỏi riêng.');
    } finally {
      setBusyActionId(null);
    }
  };

  // --- CRUD Câu hỏi của trò chơi đang chọn ---
  const openCreateQuestionModal = () => {
    const nextIdx = (packDetail?.questions.length ?? 0) + 1;
    setEditOrder(nextIdx);
    setEditPrompt('');
    setEditOptionA('');
    setEditOptionB('');
    setEditOptionC('');
    setEditOptionImgA('');
    setEditOptionImgB('');
    setEditOptionImgC('');
    setEditCorrectKey('A');
    setEditImageUrl('');
    setEditAudioUrl('');
    setEditorError(null);
    setShowEditorModal(true);
  };

  const openEditQuestionModal = (q: QuestionItem) => {
    setEditOrder(q.orderIndex);
    setEditPrompt(q.promptText);
    const optA = q.optionsJson.find((o) => o.key === 'A');
    const optB = q.optionsJson.find((o) => o.key === 'B');
    const optC = q.optionsJson.find((o) => o.key === 'C');
    setEditOptionA(optA?.text ?? '');
    setEditOptionB(optB?.text ?? '');
    setEditOptionC(optC?.text ?? '');
    setEditOptionImgA(optA?.imageUrl ?? '');
    setEditOptionImgB(optB?.imageUrl ?? '');
    setEditOptionImgC(optC?.imageUrl ?? '');
    setEditCorrectKey(q.correctKey);
    setEditImageUrl(q.promptImageUrl ?? '');
    setEditAudioUrl(q.audioUrl ?? '');
    setEditorError(null);
    setShowEditorModal(true);
  };

  const handleUploadQuestionMedia = async (
    file: File,
    target: 'image' | 'audio' | 'optA' | 'optB' | 'optC',
  ) => {
    setUploadingMedia(target);
    setEditorError(null);
    try {
      const publicUrl = await uploadToS3(file, target === 'audio' ? 'audio' : 'image');
      if (target === 'image') setEditImageUrl(publicUrl);
      else if (target === 'audio') setEditAudioUrl(publicUrl);
      else if (target === 'optA') setEditOptionImgA(publicUrl);
      else if (target === 'optB') setEditOptionImgB(publicUrl);
      else if (target === 'optC') setEditOptionImgC(publicUrl);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Upload media thất bại.');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    setEditorSaving(true);
    setEditorError(null);
    try {
      await apiRequest(`/questions/packs/${selectedAssignment.packId}/items`, {
        method: 'PUT',
        body: JSON.stringify({
          orderIndex: Number(editOrder),
          promptText: editPrompt.trim(),
          promptImageUrl: editImageUrl.trim() || null,
          audioUrl: editAudioUrl.trim() || null,
          correctKey: editCorrectKey,
          options: [
            { key: 'A', text: editOptionA.trim(), imageUrl: editOptionImgA.trim() || null },
            { key: 'B', text: editOptionB.trim(), imageUrl: editOptionImgB.trim() || null },
            { key: 'C', text: editOptionC.trim(), imageUrl: editOptionImgC.trim() || null },
          ],
        }),
      });
      setShowEditorModal(false);
      setToast(`Đã lưu câu hỏi #${editOrder}.`);
      await Promise.all([loadPackDetail(selectedAssignment.packId), loadWorkspace()]);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Không lưu được câu hỏi.');
    } finally {
      setEditorSaving(false);
    }
  };

  const handleDeleteQuestion = async (q: QuestionItem) => {
    if (!selectedAssignment) return;
    if (!window.confirm(`Xóa câu hỏi #${q.orderIndex}: "${q.promptText}"?`)) return;
    try {
      await apiRequest(`/questions/packs/${selectedAssignment.packId}/items/${q.id}`, {
        method: 'DELETE',
      });
      setToast(`Đã xóa câu hỏi #${q.orderIndex}.`);
      await Promise.all([loadPackDetail(selectedAssignment.packId), loadWorkspace()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xóa được câu hỏi.');
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedAssignment || !importPreview || importPreview.items.length === 0) return;
    setImporting(true);
    try {
      await apiRequest(`/questions/packs/${selectedAssignment.packId}/import`, {
        method: 'POST',
        body: JSON.stringify({ questions: importPreview.items }),
      });
      setShowImportModal(false);
      setToast(`Đã import thành công ${importPreview.items.length} câu hỏi.`);
      setImportPreview(null);
      await Promise.all([loadPackDetail(selectedAssignment.packId), loadWorkspace()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import hàng loạt thất bại.');
    } finally {
      setImporting(false);
    }
  };

  const downloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mau-import-cau-hoi.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleGames = assignments.filter((a) => {
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (engineFilter && a.game.key !== engineFilter) return false;
    const kw = gameSearch.trim().toLowerCase();
    if (!kw) return true;
    return (
      a.displayTitle.toLowerCase().includes(kw) ||
      a.game.name.toLowerCase().includes(kw) ||
      (a.classroom?.name.toLowerCase().includes(kw) ?? false)
    );
  });

  const safeGamePage = Math.min(
    gamePage,
    Math.max(1, Math.ceil(visibleGames.length / GAMES_PAGE_SIZE)),
  );
  const pagedGames = visibleGames.slice(
    (safeGamePage - 1) * GAMES_PAGE_SIZE,
    safeGamePage * GAMES_PAGE_SIZE,
  );

  const canEditSelectedPack = Boolean(packDetail?.canEdit);
  const filteredQuestions = (packDetail?.questions ?? []).filter((q) => {
    const kw = questionSearch.trim().toLowerCase();
    if (!kw) return true;
    return (
      q.promptText.toLowerCase().includes(kw) ||
      String(q.orderIndex).includes(kw) ||
      q.optionsJson.some((o) => o.text.toLowerCase().includes(kw))
    );
  });

  const safeQuestionPage = Math.min(
    questionPage,
    Math.max(1, Math.ceil(filteredQuestions.length / QUESTIONS_PAGE_SIZE)),
  );
  const pagedQuestions = filteredQuestions.slice(
    (safeQuestionPage - 1) * QUESTIONS_PAGE_SIZE,
    safeQuestionPage * QUESTIONS_PAGE_SIZE,
  );

  const countByStatus = (st: AssignmentStatus) => assignments.filter((a) => a.status === st).length;

  return (
    <AdultSidebarLayout
      portalLabel="Góc Giáo Viên"
      navItems={[
        {
          id: 'stats',
          label: 'Thống kê & Thành tích',
          Icon: BarChart3,
          onClick: () => navigate('/dashboard/journey'),
        },
        {
          id: 'questions',
          label: 'Trò chơi & Câu hỏi',
          Icon: Gamepad2,
          active: true,
          onClick: () => undefined,
        },
      ]}
    >
      {/* Tiêu đề + Lọc lớp + Tạo trò chơi mới */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            Trò chơi & Câu hỏi của lớp
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Chọn trò chơi ở cột trái để đổi tên, ảnh bìa, nhân bản, ẩn/lưu trữ/xóa và biên soạn câu
            hỏi ngay bên phải mà không cần cuộn trang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {classes.length > 0 && (
            <select
              aria-label="Lọc theo lớp"
              value={filterClassId}
              onChange={(e) => {
                setFilterClassId(e.target.value);
                setGamePage(1);
              }}
              className="h-11 max-w-full sm:max-w-[220px] rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)]"
            >
              <option value="">Tất cả lớp ({classes.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.joinCode})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={classes.length === 0 || gameTemplates.length === 0}
            onClick={openCreateGameModal}
            className="btn-tactile inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-extrabold text-white disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tạo trò chơi mới
          </button>
        </div>
      </div>

      {!loading && classes.length === 0 && (
        <div className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--surface-hero)]/60 p-4 text-sm font-bold text-[var(--text-secondary)]">
          Tài khoản Giáo viên này chưa được Admin gán lớp học nào. Sau khi Admin tạo lớp và gán bạn
          phụ trách, bạn sẽ có thể tạo trò chơi và nạp bài giảng ngay tại đây.
        </div>
      )}

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--primary)] bg-[var(--status-success-soft)] px-4 py-3 text-sm font-bold text-[var(--primary)]">
          <span className="inline-flex items-center gap-2 min-w-0 break-words">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} aria-label="Đóng thông báo">
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[var(--status-danger-soft)] p-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-[var(--status-danger)]">{error}</span>
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tải lại
          </button>
        </div>
      )}

      {/* Bố cục Master–Detail 2 cột trên Desktop (quản lý mượt 20–50 trò chơi) & 2 bước gọn trên Mobile */}
      <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-5 items-start">
        {/* CỘT TRÁI (MASTER): Bộ lọc + Danh sách trò chơi gọn + Phân trang */}
        <section
          aria-label="Danh sách trò chơi của lớp"
          className={`card-tactile rounded-3xl p-4 space-y-3.5 ${
            mobileShowDetail && selectedAssignment ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Tìm tên trò chơi */}
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={gameSearch}
              onChange={(e) => {
                setGameSearch(e.target.value);
                setGamePage(1);
              }}
              placeholder="Tìm tên trò chơi hoặc tên lớp..."
              className="w-full h-10 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-3.5 text-sm focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          {/* 4 tab trạng thái gọn 2x2 */}
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { key: 'ACTIVE', label: `Đang mở (${countByStatus('ACTIVE')})` },
                { key: 'HIDDEN', label: `Đang ẩn (${countByStatus('HIDDEN')})` },
                { key: 'ARCHIVED', label: `Lưu trữ (${countByStatus('ARCHIVED')})` },
                { key: 'ALL', label: `Tất cả (${assignments.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setGamePage(1);
                }}
                className={`h-9 rounded-xl border px-2.5 text-xs font-extrabold transition-colors truncate ${
                  statusFilter === tab.key
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                    : 'border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Lọc nhanh theo khung lõi trò chơi */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: '', label: 'Tất cả lõi' },
              { key: 'safe_garden', label: 'Bong bóng' },
              { key: 'egg_picker', label: 'Gắp trứng' },
              { key: 'care_garden', label: 'Trồng cây' },
            ].map((eng) => (
              <button
                key={eng.key || 'all'}
                type="button"
                onClick={() => {
                  setEngineFilter(eng.key);
                  setGamePage(1);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  engineFilter === eng.key
                    ? 'bg-[var(--surface-subtle)] text-[var(--primary)] border border-[var(--primary)]/30'
                    : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {eng.label}
              </button>
            ))}
          </div>

          {/* Danh sách thẻ trò chơi nhỏ gọn */}
          {loading ? (
            <div className="space-y-2.5 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-20 rounded-2xl bg-[var(--surface-muted)]" />
              ))}
            </div>
          ) : visibleGames.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center space-y-2.5">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                Không có trò chơi nào khớp bộ lọc.
              </p>
              {statusFilter === 'ACTIVE' && classes.length > 0 && !gameSearch && (
                <button
                  type="button"
                  onClick={openCreateGameModal}
                  className="btn-tactile inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-extrabold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Tạo trò chơi đầu tiên
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {pagedGames.map((item) => {
                  const selected = item.id === selectedAssignmentId;
                  const cover = item.customCoverUrl || DEFAULT_GAME_COVERS[item.game.key];
                  const badge = STATUS_BADGES[item.status];

                  return (
                    <article
                      key={item.id}
                      onClick={() => {
                        setSelectedAssignmentId(item.id);
                        setQuestionSearch('');
                        setQuestionPage(1);
                        setMobileShowDetail(true);
                      }}
                      className={`cursor-pointer rounded-2xl border-2 p-2.5 flex items-center gap-3 transition-all ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--surface-subtle)]/75 shadow-sm'
                          : 'border-[var(--border-subtle)] bg-white hover:border-[var(--primary)]/50'
                      }`}
                    >
                      <div className="relative h-16 w-16 shrink-0 rounded-xl overflow-hidden bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                        {cover && (
                          <img
                            src={cover}
                            alt={item.displayTitle}
                            className="h-full w-full object-cover"
                          />
                        )}
                        {item.timeLimitSeconds && (
                          <span className="absolute bottom-1 right-1 rounded-md bg-white/95 px-1 py-0.5 text-[9px] font-extrabold text-amber-900 shadow-sm">
                            {Math.max(1, Math.round(item.timeLimitSeconds / 60))}p
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold">
                          {item.classroom && (
                            <span
                              title={item.classroom.name}
                              className="max-w-[115px] truncate rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[var(--primary)]"
                            >
                              {item.classroom.name}
                            </span>
                          )}
                          <span className={`shrink-0 rounded border px-1.5 py-0.5 ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="ml-auto shrink-0 text-[var(--text-secondary)]">
                            {item.pack._count.questions} câu
                          </span>
                        </div>
                        <h2
                          title={item.displayTitle}
                          className="text-sm font-extrabold text-[var(--text-primary)] line-clamp-2 leading-snug break-words"
                        >
                          {item.displayTitle}
                        </h2>
                      </div>
                    </article>
                  );
                })}
              </div>

              <PaginationBar
                currentPage={safeGamePage}
                totalItems={visibleGames.length}
                pageSize={GAMES_PAGE_SIZE}
                onPageChange={setGamePage}
                itemLabel="trò chơi"
                compact
              />
            </>
          )}
        </section>

        {/* CỘT PHẢI (DETAIL): Thông tin trò chơi + 5 nút thao tác + Toàn bộ câu hỏi */}
        <section
          aria-label="Chi tiết trò chơi và danh sách câu hỏi"
          className={`min-w-0 ${
            !mobileShowDetail && selectedAssignment ? 'hidden xl:block' : 'block'
          }`}
        >
          {!selectedAssignment ? (
            <div className="card-tactile rounded-3xl p-10 text-center space-y-2">
              <Gamepad2 className="h-10 w-10 text-[var(--text-muted)] mx-auto" />
              <p className="text-base font-extrabold text-[var(--text-primary)]">
                Chọn một trò chơi ở cột bên trái
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                Hoặc bấm &ldquo;Tạo trò chơi mới&rdquo; để bắt đầu thiết kế bộ câu hỏi riêng cho
                lớp.
              </p>
            </div>
          ) : (
            <div className="card-tactile rounded-3xl overflow-hidden">
              {/* Nút quay lại danh sách trên màn hình nhỏ (< xl) */}
              <div className="xl:hidden px-4 pt-3.5 pb-1">
                <button
                  type="button"
                  onClick={() => setMobileShowDetail(false)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 text-xs font-extrabold text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Danh sách trò chơi ({visibleGames.length})
                </button>
              </div>

              {/* Header Chi tiết Trò chơi đang chọn + 5 nút thao tác rõ ràng */}
              <div className="p-4 sm:p-5 border-b-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="relative h-24 w-full sm:h-20 sm:w-32 shrink-0 rounded-2xl overflow-hidden bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                    {(selectedAssignment.customCoverUrl ||
                      DEFAULT_GAME_COVERS[selectedAssignment.game.key]) && (
                      <img
                        src={
                          selectedAssignment.customCoverUrl ||
                          DEFAULT_GAME_COVERS[selectedAssignment.game.key]
                        }
                        alt={selectedAssignment.displayTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 ${STATUS_BADGES[selectedAssignment.status].cls}`}
                      >
                        {STATUS_BADGES[selectedAssignment.status].label}
                      </span>
                      {selectedAssignment.classroom && (
                        <span
                          title={selectedAssignment.classroom.name}
                          className="max-w-[180px] truncate rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[var(--primary)]"
                        >
                          {selectedAssignment.classroom.name}
                        </span>
                      )}
                      <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[var(--text-secondary)]">
                        {CORE_ENGINE_LABELS[selectedAssignment.game.key] ??
                          selectedAssignment.game.name}
                      </span>
                      {selectedAssignment.timeLimitSeconds && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[var(--accent-amber)] px-2.5 py-0.5 text-amber-900">
                          <Clock className="h-3 w-3 text-[var(--accent-amber)]" />
                          {Math.max(1, Math.round(selectedAssignment.timeLimitSeconds / 60))} phút
                          thi đấu
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] break-words leading-snug">
                      {selectedAssignment.displayTitle}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {packDetail?.questions.length ?? selectedAssignment.pack._count.questions} câu
                      hỏi · {selectedAssignment._count?.sessions ?? 0} lượt chơi
                    </p>
                  </div>
                </div>

                {/* Cụm 5 nút thao tác trò chơi rõ nhãn, thẳng hàng, dùng tốt cả chuột & cảm ứng */}
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    disabled={busyActionId === selectedAssignment.id}
                    onClick={() => openEditGameModal(selectedAssignment)}
                    aria-label="Sửa trò chơi"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span>Sửa</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === selectedAssignment.id}
                    onClick={() => void handleDuplicateGame(selectedAssignment)}
                    aria-label="Nhân bản"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold text-[var(--primary)] hover:border-[var(--primary)]"
                  >
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                    <span>Nhân bản</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === selectedAssignment.id}
                    onClick={() =>
                      void handleChangeGameStatus(
                        selectedAssignment,
                        selectedAssignment.status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN',
                      )
                    }
                    aria-label={selectedAssignment.status === 'HIDDEN' ? 'Hiện' : 'Ẩn'}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold text-amber-700 hover:border-[var(--accent-amber)]"
                  >
                    {selectedAssignment.status === 'HIDDEN' ? (
                      <Eye className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{selectedAssignment.status === 'HIDDEN' ? 'Hiện' : 'Ẩn'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === selectedAssignment.id}
                    onClick={() =>
                      void handleChangeGameStatus(
                        selectedAssignment,
                        selectedAssignment.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED',
                      )
                    }
                    aria-label={selectedAssignment.status === 'ARCHIVED' ? 'Khôi phục' : 'Lưu trữ'}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--primary)]"
                  >
                    {selectedAssignment.status === 'ARCHIVED' ? (
                      <ArchiveRestore className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Archive className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{selectedAssignment.status === 'ARCHIVED' ? 'Mở lại' : 'Lưu trữ'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyActionId === selectedAssignment.id}
                    onClick={() => void handleDeleteGame(selectedAssignment)}
                    aria-label="Xóa"
                    className="col-span-2 sm:col-span-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold text-[var(--status-danger)] hover:border-[var(--status-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Xóa</span>
                  </button>
                </div>

                {/* Thanh tìm câu hỏi + Thêm / Import */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="relative flex-1">
                    <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={questionSearch}
                      onChange={(e) => {
                        setQuestionSearch(e.target.value);
                        setQuestionPage(1);
                      }}
                      placeholder="Tìm nhanh theo số câu hoặc nội dung..."
                      className="w-full h-10 rounded-xl border-2 border-[var(--border-subtle)] bg-white pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canEditSelectedPack ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setImportPreview(null);
                            setShowImportModal(true);
                          }}
                          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)] whitespace-nowrap"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-[var(--accent-amber)] shrink-0" />
                          Import Excel/CSV
                        </button>
                        <button
                          type="button"
                          onClick={openCreateQuestionModal}
                          className="btn-tactile inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-extrabold text-white whitespace-nowrap"
                        >
                          <Plus className="h-4 w-4 shrink-0" />
                          Thêm câu hỏi
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busyActionId === selectedAssignment.id}
                        onClick={() => void handleUnlockPackForEditing(selectedAssignment)}
                        className="btn-tactile inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-extrabold text-white"
                      >
                        <Copy className="h-4 w-4 shrink-0" />
                        Mở khóa chỉnh sửa câu hỏi riêng cho trò này
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Danh sách câu hỏi có phân trang */}
              {detailLoading ? (
                <div className="p-6 space-y-3 animate-pulse">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-24 rounded-2xl bg-[var(--surface-muted)]" />
                  ))}
                </div>
              ) : !packDetail || packDetail.questions.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-bold text-[var(--text-secondary)]">
                    Trò chơi này chưa có câu hỏi nào.
                  </p>
                  {canEditSelectedPack && (
                    <button
                      type="button"
                      onClick={openCreateQuestionModal}
                      className="btn-tactile inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-extrabold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      Tạo câu hỏi đầu tiên
                    </button>
                  )}
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="p-10 text-center text-sm font-semibold text-[var(--text-secondary)]">
                  Không tìm thấy câu hỏi nào khớp &ldquo;{questionSearch}&rdquo;.
                </div>
              ) : (
                <>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {pagedQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="p-4 sm:p-5 space-y-3 hover:bg-[var(--bg-canvas)]/50"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            <span className="inline-flex h-7 min-w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] px-2 text-xs font-extrabold text-[var(--primary)] mt-0.5">
                              #{q.orderIndex}
                            </span>
                            <p className="font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)] break-words">
                              {q.promptText}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                            <button
                              type="button"
                              onClick={() => audioManager.speak(q.promptText, q.audioUrl)}
                              aria-label={`Nghe câu hỏi #${q.orderIndex}`}
                              title="Nghe đọc câu hỏi"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--border-subtle)] bg-white text-[var(--accent-amber)] hover:border-[var(--accent-amber)]"
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                            {canEditSelectedPack && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditQuestionModal(q)}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteQuestion(q)}
                                  aria-label={`Xóa câu hỏi #${q.orderIndex}`}
                                  title="Xóa câu hỏi"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* 3 cột đáp án A / B / C thẳng tắp, tự xuống dòng sạch nếu dài */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:pl-11">
                          {q.optionsJson.map((opt) => {
                            const isRight = opt.key === q.correctKey;
                            return (
                              <div
                                key={opt.key}
                                className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-bold border min-w-0 ${
                                  isRight
                                    ? 'border-[var(--primary)] bg-[var(--status-success-soft)] text-[var(--primary)]'
                                    : 'border-[var(--border-subtle)] bg-white text-[var(--text-secondary)]'
                                }`}
                              >
                                <span
                                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                                    isRight
                                      ? 'bg-[var(--primary)] text-white'
                                      : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {opt.key}
                                </span>
                                <span className="leading-snug break-words min-w-0">{opt.text}</span>
                              </div>
                            );
                          })}
                        </div>

                        {(q.promptImageUrl || q.audioUrl) && (
                          <div className="flex flex-wrap items-center gap-2 sm:pl-11 text-xs font-semibold text-[var(--text-secondary)]">
                            {q.promptImageUrl && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-sky-700">
                                <ImageIcon className="h-3.5 w-3.5" />
                                Có ảnh minh họa
                              </span>
                            )}
                            {q.audioUrl && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800">
                                <Music className="h-3.5 w-3.5" />
                                Có giọng đọc thu sẵn
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="px-4 sm:px-5 pb-4 border-t border-[var(--border-subtle)]">
                    <PaginationBar
                      currentPage={safeQuestionPage}
                      totalItems={filteredQuestions.length}
                      pageSize={QUESTIONS_PAGE_SIZE}
                      onPageChange={setQuestionPage}
                      itemLabel="câu hỏi"
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Modal Tạo / Chỉnh sửa Trò chơi của lớp */}
      {showGameModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">
                {editingGameItem ? 'Chỉnh sửa trò chơi của lớp' : 'Tạo trò chơi mới cho lớp'}
              </h2>
              <button type="button" onClick={() => setShowGameModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGame} className="space-y-4">
              {!editingGameItem && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Chọn lớp học</label>
                    <select
                      required
                      value={formClassId}
                      onChange={(e) => setFormClassId(e.target.value)}
                      className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm font-bold"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.joinCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Khung trò chơi cốt lõi</label>
                    <select
                      required
                      value={formTemplateId}
                      onChange={(e) => setFormTemplateId(e.target.value)}
                      className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm font-bold"
                    >
                      {gameTemplates.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({CORE_ENGINE_LABELS[g.key] ?? g.key})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">
                  Tên trò chơi hiển thị cho bé (giáo viên tự đặt)
                </label>
                <input
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="VD: Thi đấu cuối tuần — Bé an toàn giao thông"
                  className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Thời gian thi đấu ngắn (để tính bảng thành tích)
                  </label>
                  <select
                    value={formTimeLimit}
                    onChange={(e) => setFormTimeLimit(e.target.value)}
                    className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm font-bold"
                  >
                    <option value="">Không giới hạn thời gian</option>
                    <option value="120">2 phút (Thi đấu nhanh)</option>
                    <option value="180">3 phút (Thi đấu ngắn)</option>
                    <option value="300">5 phút (Tiết học ngắn)</option>
                    <option value="600">10 phút (Tổng kết buổi)</option>
                  </select>
                </div>

                {!editingGameItem && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Nguồn câu hỏi ban đầu</label>
                    <select
                      value={formPackSource}
                      onChange={(e) => setFormPackSource(e.target.value)}
                      className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                    >
                      <option value="">Tạo mới hoàn toàn (trống)</option>
                      {packs.map((p) => (
                        <option key={p.id} value={p.id}>
                          Dùng bộ: {p.title} ({p._count.questions} câu)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Upload ảnh bìa trò chơi từ máy của giảng viên lên S3/R2 */}
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-2.5">
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
                  <ImageIcon className="h-4 w-4 text-[var(--primary)]" />
                  Ảnh bìa trò chơi (tùy chọn — tải lên từ máy giảng viên)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs font-bold cursor-pointer hover:border-[var(--primary)]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingCover ? 'Đang tải ảnh lên...' : 'Chọn ảnh bìa tải lên'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingCover(true);
                        try {
                          const url = await uploadToS3(f, 'image');
                          setFormCoverUrl(url);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Không tải được ảnh bìa.');
                        } finally {
                          setUploadingCover(false);
                        }
                      }}
                    />
                  </label>
                  {formCoverUrl && (
                    <button
                      type="button"
                      onClick={() => setFormCoverUrl('')}
                      className="text-xs font-bold text-[var(--status-danger)] underline"
                    >
                      Dùng ảnh mặc định
                    </button>
                  )}
                </div>
                {formCoverUrl && (
                  <img
                    src={formCoverUrl}
                    alt="Xem trước ảnh bìa trò chơi"
                    className="h-28 w-full rounded-xl object-cover border border-[var(--border-subtle)]"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={gameSaving || uploadingCover}
                className="btn-tactile w-full h-12 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-white disabled:opacity-60"
              >
                {gameSaving
                  ? 'Đang lưu...'
                  : editingGameItem
                    ? 'Lưu thay đổi'
                    : 'Tạo trò chơi ngay'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thêm / Sửa câu hỏi + Upload Ảnh/Audio S3 */}
      {showEditorModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold">Biên soạn câu hỏi #{editOrder}</h2>
              <button type="button" onClick={() => setShowEditorModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Số thứ tự</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editOrder}
                    onChange={(e) => setEditOrder(Number(e.target.value))}
                    className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3 text-sm font-bold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold mb-1">Nội dung câu hỏi</label>
                  <input
                    required
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder="Nhập câu hỏi ngắn gọn dễ hiểu cho bé 3–6 tuổi..."
                    className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                  />
                </div>
              </div>

              {/* Xếp 3 đáp án thành 3 hàng ngang full-width để câu dài không bị cắt chữ và giảm chiều cao modal */}
              <div className="space-y-2.5">
                {(
                  [
                    ['A', editOptionA, setEditOptionA, editOptionImgA, setEditOptionImgA, 'optA'],
                    ['B', editOptionB, setEditOptionB, editOptionImgB, setEditOptionImgB, 'optB'],
                    ['C', editOptionC, setEditOptionC, editOptionImgC, setEditOptionImgC, 'optC'],
                  ] as const
                ).map(([k, val, setter, imgVal, imgSetter, uploadKey]) => (
                  <div
                    key={k}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 p-3 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-xs font-extrabold text-[var(--primary)]">
                        {k}
                      </span>
                      <input
                        required
                        value={val}
                        onChange={(e) => setter(e.target.value)}
                        placeholder={`Nội dung đáp án ${k}...`}
                        className="flex-1 min-w-0 h-10 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold cursor-pointer hover:border-[var(--primary)]">
                          <ImageIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
                          {uploadingMedia === uploadKey ? 'Đang tải...' : 'Ảnh'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadQuestionMedia(f, uploadKey);
                            }}
                          />
                        </label>
                        {imgVal && (
                          <button
                            type="button"
                            onClick={() => imgSetter('')}
                            className="text-xs font-bold text-[var(--status-danger)] underline"
                          >
                            Bỏ
                          </button>
                        )}
                        <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white border border-[var(--border-subtle)] px-2.5 text-xs font-bold cursor-pointer text-[var(--primary)]">
                          <input
                            type="radio"
                            name="correctKey"
                            checked={editCorrectKey === k}
                            onChange={() => setEditCorrectKey(k)}
                            className="accent-[var(--primary)]"
                          />
                          Đúng
                        </label>
                      </div>
                    </div>
                    {imgVal && (
                      <img
                        src={imgVal}
                        alt={`Ảnh đáp án ${k}`}
                        className="h-14 rounded-xl object-contain bg-white border border-[var(--border-subtle)] p-1"
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4">
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
                    <ImageIcon className="h-4 w-4 text-[var(--primary)]" />
                    Ảnh minh họa câu hỏi (≤ 2MB)
                  </label>
                  <label className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs font-bold cursor-pointer hover:border-[var(--primary)]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingMedia === 'image' ? 'Đang tải lên...' : 'Chọn ảnh tải lên'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadQuestionMedia(f, 'image');
                      }}
                    />
                  </label>
                  {editImageUrl && (
                    <img
                      src={editImageUrl}
                      alt="Xem trước ảnh câu hỏi"
                      className="h-20 rounded-xl object-contain border border-[var(--border-subtle)] bg-white p-1"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
                    <Music className="h-4 w-4 text-[var(--accent-amber)]" />
                    Giọng đọc thu sẵn (MP3/WAV ≤ 5MB)
                  </label>
                  <label className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs font-bold cursor-pointer hover:border-[var(--primary)]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingMedia === 'audio' ? 'Đang tải lên...' : 'Chọn file âm thanh'}
                    <input
                      type="file"
                      accept="audio/mpeg,audio/wav,audio/ogg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadQuestionMedia(f, 'audio');
                      }}
                    />
                  </label>
                  {editAudioUrl && (
                    <button
                      type="button"
                      onClick={() => audioManager.speak(editPrompt || 'Nghe thử', editAudioUrl)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-amber-soft)] px-3 py-1.5 text-xs font-bold text-amber-950"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Nghe thử âm thanh
                    </button>
                  )}
                </div>
              </div>

              {editorError && (
                <p className="text-sm font-bold text-[var(--status-danger)]">{editorError}</p>
              )}

              <button
                type="submit"
                disabled={editorSaving || uploadingMedia !== null}
                className="btn-tactile w-full h-12 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-white"
              >
                {editorSaving ? 'Đang lưu...' : 'Lưu câu hỏi'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Import hàng loạt từ Excel (.xlsx) / CSV / JSON */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Import hàng loạt (.xlsx / .csv / .json)</h2>
              <button type="button" onClick={() => setShowImportModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4">
              <p className="text-xs text-[var(--text-secondary)]">
                Cột bắt buộc:{' '}
                <code>orderIndex, promptText, optionA, optionB, optionC, correctKey</code>
              </p>
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--primary)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                Tải file mẫu CSV
              </button>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--primary)]/50 bg-[var(--surface-subtle)]/40 p-6 cursor-pointer hover:bg-[var(--surface-subtle)]">
              <FileSpreadsheet className="h-8 w-8 text-[var(--primary)]" />
              <span className="text-sm font-bold text-[var(--text-primary)]">
                Chọn file Excel (.xlsx), CSV hoặc JSON
              </span>
              <input
                type="file"
                accept=".xlsx,.csv,.json"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setImportPreview(await parseImportFile(f));
                }}
              />
            </label>

            {importPreview && (
              <div className="space-y-3">
                <p className="text-sm font-extrabold text-[var(--primary)]">
                  Hợp lệ: {importPreview.items.length} câu hỏi
                </p>
                {importPreview.errors.length > 0 && (
                  <div className="rounded-2xl bg-[var(--status-danger-soft)] p-3.5 space-y-1 max-h-40 overflow-y-auto">
                    <p className="text-xs font-extrabold text-[var(--status-danger)]">
                      Phát hiện {importPreview.errors.length} dòng lỗi (sẽ bỏ qua):
                    </p>
                    {importPreview.errors.map((errLine, idx) => (
                      <p key={idx} className="text-xs text-[var(--status-danger)]">
                        • {errLine}
                      </p>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  disabled={importing || importPreview.items.length === 0}
                  onClick={() => void handleConfirmImport()}
                  className="btn-tactile w-full h-12 rounded-xl bg-[var(--primary)] text-sm font-extrabold text-white disabled:opacity-50"
                >
                  {importing
                    ? 'Đang lưu vào trò chơi...'
                    : `Xác nhận import ${importPreview.items.length} câu hỏi`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AdultSidebarLayout>
  );
}
