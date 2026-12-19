import type { AnswerKey } from '@webchotreem/shared-types';
import {
  Archive,
  ArchiveRestore,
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

export function QuestionBankPage() {
  const navigate = useNavigate();

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [gameTemplates, setGameTemplates] = useState<GameTemplateOption[]>([]);
  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [assignments, setAssignments] = useState<ClassGameItem[]>([]);

  const [filterClassId, setFilterClassId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AssignmentStatus>('ACTIVE');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [packDetail, setPackDetail] = useState<QuestionPackDetail | null>(null);
  const [questionSearch, setQuestionSearch] = useState('');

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

  const visibleGames = assignments.filter(
    (a) => statusFilter === 'ALL' || a.status === statusFilter,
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
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            Trò chơi & Câu hỏi của lớp
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Tạo mới, nhân bản, đổi tên/ảnh bìa, đặt thời gian thi đấu, ẩn/lưu trữ/xóa trò chơi và
            biên soạn toàn bộ câu hỏi ngay tại đây.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {classes.length > 0 && (
            <select
              aria-label="Lọc theo lớp"
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)]"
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

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--primary)] bg-[var(--status-success-soft)] px-4 py-3 text-sm font-bold text-[var(--primary)]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} aria-label="Đóng thông báo">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[var(--status-danger-soft)] p-4 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-[var(--status-danger)]">{error}</span>
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tải lại
          </button>
        </div>
      )}

      {/* Thanh lọc trạng thái Trò chơi: Đang mở / Đang ẩn / Lưu trữ / Tất cả */}
      <div className="flex flex-wrap items-center gap-2">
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
            onClick={() => setStatusFilter(tab.key)}
            className={`h-10 rounded-xl border-2 px-4 text-xs sm:text-sm font-extrabold transition-colors ${
              statusFilter === tab.key
                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                : 'border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Lưới Trò chơi của lớp: đều cột 100%, hiển thị ảnh bìa, đổi tên, nhân bản, ẩn, lưu trữ, xóa */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-3xl bg-[var(--surface-muted)]" />
          ))}
        </div>
      ) : visibleGames.length === 0 ? (
        <div className="card-tactile rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[var(--text-secondary)]">
            Không có trò chơi nào ở mục này.
          </p>
          {statusFilter === 'ACTIVE' && classes.length > 0 && (
            <button
              type="button"
              onClick={openCreateGameModal}
              className="btn-tactile inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-extrabold text-white"
            >
              <Plus className="h-4 w-4" />
              Tạo trò chơi đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleGames.map((item) => {
            const selected = item.id === selectedAssignmentId;
            const cover = item.customCoverUrl || DEFAULT_GAME_COVERS[item.game.key];
            const badge = STATUS_BADGES[item.status];
            const isBusy = busyActionId === item.id;

            return (
              <article
                key={item.id}
                onClick={() => {
                  setSelectedAssignmentId(item.id);
                  setQuestionSearch('');
                }}
                className={`cursor-pointer rounded-3xl border-2 bg-white overflow-hidden flex flex-col justify-between transition-all ${
                  selected
                    ? 'border-[var(--primary)] ring-4 ring-[var(--primary)]/15 shadow-md'
                    : 'border-[var(--border-subtle)] hover:border-[var(--primary)]/60 shadow-sm'
                }`}
              >
                <div>
                  {/* Ảnh bìa trò chơi (do giảng viên tải lên hoặc mặc định theo khung lõi) */}
                  <div className="relative h-32 w-full bg-[var(--surface-muted)] overflow-hidden">
                    {cover && (
                      <img
                        src={cover}
                        alt={item.displayTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span
                      className={`absolute left-3 top-3 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold shadow-sm ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    {item.timeLimitSeconds && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 border border-[var(--accent-amber)] px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 shadow-sm">
                        <Clock className="h-3 w-3 text-[var(--accent-amber)]" />
                        {Math.max(1, Math.round(item.timeLimitSeconds / 60))} phút
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      {item.classroom && (
                        <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[var(--primary)]">
                          {item.classroom.name}
                        </span>
                      )}
                      <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[var(--text-secondary)]">
                        {CORE_ENGINE_LABELS[item.game.key] ?? item.game.name}
                      </span>
                      <span className="ml-auto text-[var(--text-secondary)]">
                        {item.pack._count.questions} câu
                      </span>
                    </div>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)] line-clamp-1">
                      {item.displayTitle}
                    </h2>
                  </div>
                </div>

                {/* Cụm 5 nút thao tác đều gọn, có nhãn chữ rõ ràng cho cả máy tính & máy tính bảng */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="px-3 pb-3 pt-2 border-t border-[var(--border-subtle)] grid grid-cols-5 gap-1.5"
                >
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEditGameModal(item)}
                    aria-label="Sửa trò chơi"
                    title="Đổi tên, ảnh bìa, thời gian"
                    className="inline-flex flex-col min-h-12 items-center justify-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 text-[10px] font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Sửa</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDuplicateGame(item)}
                    aria-label="Nhân bản"
                    title="Nhân bản thành trò chơi mới"
                    className="inline-flex flex-col min-h-12 items-center justify-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 text-[10px] font-bold text-[var(--primary)] hover:border-[var(--primary)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Nhân bản</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleChangeGameStatus(
                        item,
                        item.status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN',
                      )
                    }
                    aria-label={item.status === 'HIDDEN' ? 'Hiện' : 'Ẩn'}
                    title={item.status === 'HIDDEN' ? 'Hiện cho trẻ chơi' : 'Tạm ẩn khỏi trẻ'}
                    className="inline-flex flex-col min-h-12 items-center justify-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 text-[10px] font-bold text-amber-700 hover:border-[var(--accent-amber)]"
                  >
                    {item.status === 'HIDDEN' ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>{item.status === 'HIDDEN' ? 'Hiện' : 'Ẩn'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleChangeGameStatus(
                        item,
                        item.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED',
                      )
                    }
                    aria-label={item.status === 'ARCHIVED' ? 'Khôi phục' : 'Lưu trữ'}
                    title={
                      item.status === 'ARCHIVED'
                        ? 'Khôi phục từ lưu trữ'
                        : 'Lưu trữ (giữ lại thành tích)'
                    }
                    className="inline-flex flex-col min-h-12 items-center justify-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 text-[10px] font-bold text-[var(--text-secondary)] hover:border-[var(--primary)]"
                  >
                    {item.status === 'ARCHIVED' ? (
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" />
                    )}
                    <span>{item.status === 'ARCHIVED' ? 'Mở lại' : 'Lưu trữ'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDeleteGame(item)}
                    aria-label="Xóa"
                    title="Xóa trò chơi"
                    className="inline-flex flex-col min-h-12 items-center justify-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 text-[10px] font-bold text-[var(--status-danger)] hover:border-[var(--status-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Khung Quản lý câu hỏi của đúng trò chơi đang chọn */}
      {selectedAssignment && (
        <section className="card-tactile rounded-3xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                  Câu hỏi của trò: {selectedAssignment.displayTitle}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedAssignment.classroom?.name} ·{' '}
                  {CORE_ENGINE_LABELS[selectedAssignment.game.key] ?? selectedAssignment.game.name}{' '}
                  · {packDetail?.questions.length ?? selectedAssignment.pack._count.questions} câu
                  hỏi
                </p>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={questionSearch}
                  onChange={(e) => setQuestionSearch(e.target.value)}
                  placeholder="Tìm nhanh theo số câu hoặc nội dung..."
                  className="w-full h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                {canEditSelectedPack ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setImportPreview(null);
                        setShowImportModal(true);
                      }}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-4 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)] whitespace-nowrap"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-[var(--accent-amber)] shrink-0" />
                      Import Excel/CSV
                    </button>
                    <button
                      type="button"
                      onClick={openCreateQuestionModal}
                      className="btn-tactile inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-xs sm:text-sm font-extrabold text-white whitespace-nowrap"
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
                    className="col-span-2 btn-tactile inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-xs sm:text-sm font-extrabold text-white whitespace-nowrap"
                  >
                    <Copy className="h-4 w-4 shrink-0" />
                    Mở khóa chỉnh sửa câu hỏi riêng cho trò này
                  </button>
                )}
              </div>
            </div>
          </div>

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
            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredQuestions.map((q) => (
                <div key={q.id} className="p-4 sm:p-5 space-y-3 hover:bg-[var(--bg-canvas)]/50">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <span className="inline-flex h-7 min-w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] px-2 text-xs font-extrabold text-[var(--primary)] mt-0.5">
                        #{q.orderIndex}
                      </span>
                      <p className="font-bold text-sm sm:text-base leading-snug text-[var(--text-primary)]">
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

                  {/* 3 cột đáp án A / B / C thẳng tắp */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:pl-11">
                    {q.optionsJson.map((opt) => {
                      const isRight = opt.key === q.correctKey;
                      return (
                        <div
                          key={opt.key}
                          className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-bold border ${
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
                          <span className="leading-snug">{opt.text}</span>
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
          )}
        </section>
      )}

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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    ['A', editOptionA, setEditOptionA, editOptionImgA, setEditOptionImgA, 'optA'],
                    ['B', editOptionB, setEditOptionB, editOptionImgB, setEditOptionImgB, 'optB'],
                    ['C', editOptionC, setEditOptionC, editOptionImgC, setEditOptionImgC, 'optC'],
                  ] as const
                ).map(([k, val, setter, imgVal, imgSetter, uploadKey]) => (
                  <div
                    key={k}
                    className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 p-3"
                  >
                    <label className="flex items-center justify-between text-xs font-bold">
                      <span>Đáp án {k}</span>
                      <label className="inline-flex items-center gap-1 cursor-pointer text-[var(--primary)]">
                        <input
                          type="radio"
                          name="correctKey"
                          checked={editCorrectKey === k}
                          onChange={() => setEditCorrectKey(k)}
                          className="accent-[var(--primary)]"
                        />
                        Đúng
                      </label>
                    </label>
                    <input
                      required
                      value={val}
                      onChange={(e) => setter(e.target.value)}
                      className="w-full h-10 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                    />
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 text-[11px] font-bold cursor-pointer hover:border-[var(--primary)]">
                        <ImageIcon className="h-3 w-3 text-[var(--primary)]" />
                        {uploadingMedia === uploadKey ? 'Đang tải...' : 'Ảnh đáp án'}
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
                          className="text-[11px] font-bold text-[var(--status-danger)] underline"
                        >
                          Bỏ ảnh
                        </button>
                      )}
                    </div>
                    {imgVal && (
                      <img
                        src={imgVal}
                        alt={`Ảnh đáp án ${k}`}
                        className="h-14 w-full rounded-xl object-contain bg-white border border-[var(--border-subtle)] p-1"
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
