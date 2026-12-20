import type {
  AnswerKey,
  ImageSizeScale,
  QuestionMetadata,
  RichTextSpan,
} from '@webchotreem/shared-types';
import {
  Check,
  ChevronDown,
  Image as ImageIcon,
  Monitor,
  Music,
  PenLine,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { apiRequest } from '../core/api';
import { audioManager } from '../core/audio-manager';
import type { PlayQuestion } from '../engine/game-types';
import { resolveOptionVisual } from '../engine/option-visuals';
import {
  OPTION_SHAPES,
  OPTION_TEXT_OVERRIDE_CLASSES,
  PROMPT_TEXT_OVERRIDE_CLASSES,
  QuizModal,
} from '../engine/QuizModal';
import { InlineRichEditor } from './InlineRichEditor';
import { clampRichTextSpans } from './RichTextView';

export interface QuestionStudioItem {
  id?: string;
  orderIndex: number;
  promptText: string;
  promptImageUrl: string | null;
  audioUrl: string | null;
  optionsJson: Array<{
    key: AnswerKey;
    text: string;
    imageUrl?: string | null;
    imageSize?: ImageSizeScale | null;
    imageWidthPx?: number | null;
    imageHeightPx?: number | null;
    imagePosX?: number | null;
    imagePosY?: number | null;
    textScale?: ImageSizeScale | null;
    textSpans?: RichTextSpan[] | null;
    audioUrl?: string | null;
  }>;
  correctKey: AnswerKey;
  metadataJson?: QuestionMetadata | null;
}

interface QuestionStudioModalProps {
  gameName: string;
  packId: string;
  questions: QuestionStudioItem[];
  initialQuestion: QuestionStudioItem | null;
  defaultOrderIndex: number;
  onSelectQuestion: (question: QuestionStudioItem) => void;
  onUploadMedia: (file: File, kind: 'image' | 'audio') => Promise<string>;
  onSaved: (orderIndex: number, keepOpen?: boolean) => Promise<void> | void;
  onClose: () => void;
}

type EditableTarget = 'prompt' | AnswerKey;

interface OptionDraft {
  text: string;
  imageUrl: string;
  imageSize: ImageSizeScale;
  imageWidthPx: number | null;
  imageHeightPx: number | null;
  imagePosX: number | null;
  imagePosY: number | null;
  textScale: ImageSizeScale;
  textSpans: RichTextSpan[];
  audioUrl: string;
}

interface DraftSnapshot {
  orderIndex: number;
  promptText: string;
  promptImageUrl: string;
  promptImageSize: ImageSizeScale;
  promptImageWidthPx: number | null;
  promptImageHeightPx: number | null;
  promptImagePosX: number | null;
  promptImagePosY: number | null;
  promptTextScale: ImageSizeScale;
  promptTextSpans: RichTextSpan[];
  promptAudioUrl: string;
  correctKey: AnswerKey;
  options: Record<AnswerKey, OptionDraft>;
}

const SCALE_PRESETS: Array<{ key: ImageSizeScale; label: string }> = [
  { key: 'sm', label: 'Nhỏ' },
  { key: 'md', label: 'Chuẩn' },
  { key: 'lg', label: 'To' },
];

const IMG_HEIGHT_BY_SCALE: Record<ImageSizeScale, number> = {
  sm: 48,
  md: 68,
  lg: 96,
};

const PROMPT_FONT_PX: Record<ImageSizeScale, number> = {
  sm: 18,
  md: 20,
  lg: 24,
};

const OPTION_FONT_PX: Record<ImageSizeScale, number> = {
  sm: 14,
  md: 16,
  lg: 18,
};

/** Lấy cỡ chữ pixel tùy chỉnh gần nhất nếu người dùng đã bôi đen chỉnh ngoài 3 chuẩn */
function getCustomFontSizePx(spans: RichTextSpan[] | null | undefined): number | null {
  if (!spans || spans.length === 0) return null;
  for (let i = spans.length - 1; i >= 0; i -= 1) {
    if (spans[i].fontSizePx) return spans[i].fontSizePx ?? null;
  }
  return null;
}

/** Xóa các fontSizePx tùy chỉnh khi người dùng bấm chọn 1 trong 3 chuẩn Nhỏ / Chuẩn / To (giữ lại in đậm) */
function stripCustomFontSizes(spans: RichTextSpan[]): RichTextSpan[] {
  return spans
    .map((s) => ({ start: s.start, end: s.end, ...(s.bold ? { bold: true } : {}) }))
    .filter((s) => s.end > s.start && s.bold);
}

function makeInitialOption(item: QuestionStudioItem | null, key: AnswerKey): OptionDraft {
  const found = item?.optionsJson.find((o) => o.key === key);
  const text = found?.text ?? '';
  return {
    text,
    imageUrl: found?.imageUrl ?? '',
    imageSize: found?.imageSize ?? 'md',
    imageWidthPx: found?.imageWidthPx ?? null,
    imageHeightPx: found?.imageHeightPx ?? null,
    imagePosX: found?.imagePosX ?? null,
    imagePosY: found?.imagePosY ?? null,
    textScale: found?.textScale ?? item?.metadataJson?.optionTextScale ?? 'md',
    textSpans: clampRichTextSpans(found?.textSpans, text.length),
    audioUrl: found?.audioUrl ?? '',
  };
}

function buildSnapshot(item: QuestionStudioItem | null, defaultOrderIndex: number): DraftSnapshot {
  const promptText = item?.promptText ?? '';
  return {
    orderIndex: item?.orderIndex ?? defaultOrderIndex,
    promptText,
    promptImageUrl: item?.promptImageUrl ?? '',
    promptImageSize: item?.metadataJson?.promptImageSize ?? 'md',
    promptImageWidthPx: item?.metadataJson?.promptImageWidthPx ?? null,
    promptImageHeightPx: item?.metadataJson?.promptImageHeightPx ?? null,
    promptImagePosX: item?.metadataJson?.promptImagePosX ?? null,
    promptImagePosY: item?.metadataJson?.promptImagePosY ?? null,
    promptTextScale: item?.metadataJson?.promptTextScale ?? 'md',
    promptTextSpans: clampRichTextSpans(item?.metadataJson?.promptTextSpans, promptText.length),
    promptAudioUrl: item?.audioUrl ?? '',
    correctKey: item?.correctKey ?? 'A',
    options: {
      A: makeInitialOption(item, 'A'),
      B: makeInitialOption(item, 'B'),
      C: makeInitialOption(item, 'C'),
    },
  };
}

type DragMode = 'move' | 'resize-e' | 'resize-s' | 'resize-se';

/**
 * Ảnh kéo thả & co giãn tự do (ngang / dọc / góc) nằm ở lớp dưới chữ (z-0).
 * Chữ luôn nằm ở z-10 để khi kéo ảnh chạm chữ thì chữ đè lên trên rõ ràng.
 */
function DraggableImageLayer({
  src,
  alt,
  selected,
  widthPx,
  heightPx,
  fallbackHeightPx,
  posX,
  posY,
  containerRef,
  onSelect,
  onChange,
}: {
  src: string;
  alt: string;
  selected: boolean;
  widthPx: number | null;
  heightPx: number | null;
  fallbackHeightPx: number;
  posX: number | null;
  posY: number | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onSelect: () => void;
  onChange: (patch: {
    imagePosX?: number | null;
    imagePosY?: number | null;
    imageWidthPx?: number | null;
    imageHeightPx?: number | null;
  }) => void;
}) {
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    initPosX: number;
    initPosY: number;
    initW: number;
    initH: number;
    rectW: number;
    rectH: number;
  } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const isFloating = posX !== null || posY !== null;

  const startDrag = (e: ReactPointerEvent, mode: DragMode) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect();

    const container = containerRef.current;
    const imgEl = imgRef.current;
    if (!container || !imgEl) return;

    const cRect = container.getBoundingClientRect();
    const iRect = imgEl.getBoundingClientRect();

    const currentCenterX = ((iRect.left + iRect.width / 2 - cRect.left) / cRect.width) * 100;
    const currentCenterY = ((iRect.top + iRect.height / 2 - cRect.top) / cRect.height) * 100;

    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initPosX: posX ?? Math.round(currentCenterX * 10) / 10,
      initPosY: posY ?? Math.round(currentCenterY * 10) / 10,
      initW: Math.round(iRect.width),
      initH: Math.round(iRect.height),
      rectW: cRect.width || 1,
      rectH: cRect.height || 1,
    };

    const handleMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = ev.clientX - d.startX;
      const dy = ev.clientY - d.startY;

      if (d.mode === 'move') {
        const nextX = Math.max(
          -20,
          Math.min(120, Math.round((d.initPosX + (dx / d.rectW) * 100) * 10) / 10),
        );
        const nextY = Math.max(
          -20,
          Math.min(120, Math.round((d.initPosY + (dy / d.rectH) * 100) * 10) / 10),
        );
        onChange({ imagePosX: nextX, imagePosY: nextY });
      } else if (d.mode === 'resize-e') {
        const nextW = Math.max(28, Math.min(380, Math.round(d.initW + dx)));
        onChange({ imageWidthPx: nextW, imageHeightPx: d.initH });
      } else if (d.mode === 'resize-s') {
        const nextH = Math.max(28, Math.min(240, Math.round(d.initH + dy)));
        onChange({ imageHeightPx: nextH, imageWidthPx: d.initW });
      } else {
        const nextW = Math.max(28, Math.min(380, Math.round(d.initW + dx)));
        const nextH = Math.max(28, Math.min(240, Math.round(d.initH + dy)));
        onChange({ imageWidthPx: nextW, imageHeightPx: nextH });
      }
    };

    const handleUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const style: React.CSSProperties = {
    position: 'absolute',
    left: `${posX ?? 50}%`,
    top: `${posY ?? 50}%`,
    transform: 'translate(-50%, -50%)',
    // Khi không kéo đè chữ thì giữ z-10 để luôn bắt được chuột; khi đang kéo vào vùng chữ thì vẫn để chữ đè lên trên
    zIndex: isFloating ? 5 : 12,
  };

  return (
    <div
      style={style}
      onPointerDown={(e) => startDrag(e, 'move')}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`group shrink-0 select-none touch-none cursor-move rounded-xl transition-shadow ${
        selected
          ? 'ring-2 ring-dashed ring-[var(--primary)] bg-white/40'
          : 'hover:ring-2 hover:ring-dashed hover:ring-[var(--border-subtle)]'
      }`}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        style={{
          width: widthPx ? `${widthPx}px` : undefined,
          height: heightPx ? `${heightPx}px` : `${fallbackHeightPx}px`,
          maxWidth: 'none',
        }}
        className={`${widthPx ? 'object-fill' : 'w-auto object-contain'} block rounded-xl pointer-events-none`}
      />

      {selected && (
        <>
          {/* Kéo cạnh phải (chỉnh chiều ngang) */}
          <span
            onPointerDown={(e) => startDrag(e, 'resize-e')}
            className="absolute top-1/2 -right-2 z-30 h-6 w-3 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-white bg-[var(--primary)] shadow-sm"
          />
          {/* Kéo cạnh dưới (chỉnh chiều dọc) */}
          <span
            onPointerDown={(e) => startDrag(e, 'resize-s')}
            className="absolute -bottom-2 left-1/2 z-30 h-3 w-6 -translate-x-1/2 cursor-ns-resize rounded-full border-2 border-white bg-[var(--primary)] shadow-sm"
          />
          {/* Kéo góc dưới-phải (chỉnh đồng thời ngang & dọc) */}
          <span
            onPointerDown={(e) => startDrag(e, 'resize-se')}
            className="absolute -bottom-2 -right-2 z-30 h-4 w-4 cursor-nwse-resize rounded-full border-2 border-white bg-[var(--primary)] shadow-sm"
          />
        </>
      )}
    </div>
  );
}

/**
 * Studio Soạn Câu Hỏi Trực Quan 1:1 theo bản Stitch mới nhất:
 * - Thanh trên gọn: Dropdown Câu X / N (5 dòng, ẩn thanh trượt) bên trái; Soạn thảo / Chơi thử ngay bên phải.
 * - Sân khấu 1:1 sạch: bôi đen chữ hiện slider cỡ chữ + B; ảnh kéo tự do ngang/dọc/góc luôn nằm lớp dưới chữ.
 * - Thanh công cụ 2 hàng: Hàng 1 biến động theo ô đang chọn (rê chuột phát audio ô đó); Hàng 2 cố định chỉ đồng bộ 3 đáp án A/B/C.
 * - Nút Lưu câu hỏi mờ/khóa khi chưa có thay đổi; cảnh báo lưu khi chuyển câu / đóng lúc đang sửa dở.
 */
export function QuestionStudioModal({
  gameName,
  packId,
  questions,
  initialQuestion,
  defaultOrderIndex,
  onSelectQuestion,
  onUploadMedia,
  onSaved,
  onClose,
}: QuestionStudioModalProps) {
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewRunKey, setPreviewRunKey] = useState(0);

  const [activeTarget, setActiveTarget] = useState<EditableTarget>('prompt');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const [syncSource, setSyncSource] = useState<AnswerKey | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  const syncTimerRef = useRef<number | null>(null);

  const [initialSnapshot, setInitialSnapshot] = useState<DraftSnapshot>(() =>
    buildSnapshot(initialQuestion, defaultOrderIndex),
  );
  const [draft, setDraft] = useState<DraftSnapshot>(() =>
    buildSnapshot(initialQuestion, defaultOrderIndex),
  );

  const [pendingAction, setPendingAction] = useState<
    { type: 'close' } | { type: 'switch'; question: QuestionStudioItem } | null
  >(null);

  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const promptBoxRef = useRef<HTMLDivElement | null>(null);
  const optionCardRefs = useRef<Record<AnswerKey, HTMLDivElement | null>>({
    A: null,
    B: null,
    C: null,
  });
  const dropdownTimerRef = useRef<number | null>(null);

  // Nạp lại dữ liệu mỗi khi giáo viên đổi sang câu hỏi khác từ dropdown hoặc mở mới
  useEffect(() => {
    const snap = buildSnapshot(initialQuestion, defaultOrderIndex);
    setInitialSnapshot(snap);
    setDraft(snap);
    setError(null);
  }, [initialQuestion, defaultOrderIndex]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(initialSnapshot),
    [draft, initialSnapshot],
  );

  const sortedQuestions = useMemo(
    () => [...questions].sort((a, b) => a.orderIndex - b.orderIndex),
    [questions],
  );

  const currentIdx = useMemo(() => {
    if (!initialQuestion?.id) return -1;
    return sortedQuestions.findIndex((q) => q.id === initialQuestion.id);
  }, [sortedQuestions, initialQuestion]);

  const totalCount = Math.max(sortedQuestions.length, 1);
  const displayPos = currentIdx >= 0 ? currentIdx + 1 : draft.orderIndex;

  const updateOption = useCallback((key: AnswerKey, patch: Partial<OptionDraft>) => {
    setDraft((prev) => ({
      ...prev,
      options: {
        ...prev.options,
        [key]: { ...prev.options[key], ...patch },
      },
    }));
  }, []);

  const handleUpload = async (
    file: File,
    kind: 'image' | 'audio',
    targetKey: string,
    onUrl: (url: string) => void,
  ) => {
    setUploadingTarget(targetKey);
    setError(null);
    try {
      const publicUrl = await onUploadMedia(file, kind);
      onUrl(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải file lên thất bại.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const validateDraft = (): string | null => {
    if (!draft.promptText.trim()) {
      return 'Vui lòng nhập nội dung câu hỏi.';
    }
    for (const k of ['A', 'B', 'C'] as const) {
      if (!draft.options[k].text.trim()) {
        return `Vui lòng nhập nội dung đáp án ${k}.`;
      }
    }
    return null;
  };

  const persistCurrent = async (keepOpen = false): Promise<boolean> => {
    const errMsg = validateDraft();
    if (errMsg) {
      setError(errMsg);
      setMode('edit');
      return false;
    }

    setSaving(true);
    setError(null);
    try {
      const mergedMetadata: QuestionMetadata = {
        ...(initialQuestion?.metadataJson ?? {}),
        promptImageSize: draft.promptImageSize,
        promptImageWidthPx: draft.promptImageWidthPx,
        promptImageHeightPx: draft.promptImageHeightPx,
        promptImagePosX: draft.promptImagePosX,
        promptImagePosY: draft.promptImagePosY,
        promptTextScale: draft.promptTextScale,
        promptTextSpans: clampRichTextSpans(draft.promptTextSpans, draft.promptText.trim().length),
      };

      await apiRequest(`/questions/packs/${packId}/items`, {
        method: 'PUT',
        body: JSON.stringify({
          orderIndex: Number(draft.orderIndex),
          promptText: draft.promptText.trim(),
          promptImageUrl: draft.promptImageUrl.trim() || null,
          audioUrl: draft.promptAudioUrl.trim() || null,
          correctKey: draft.correctKey,
          metadata: mergedMetadata,
          options: (['A', 'B', 'C'] as const).map((k) => {
            const opt = draft.options[k];
            const cleanText = opt.text.trim();
            return {
              key: k,
              text: cleanText,
              imageUrl: opt.imageUrl.trim() || null,
              imageSize: opt.imageUrl.trim() ? opt.imageSize : null,
              imageWidthPx: opt.imageUrl.trim() ? opt.imageWidthPx : null,
              imageHeightPx: opt.imageUrl.trim() ? opt.imageHeightPx : null,
              imagePosX: opt.imageUrl.trim() ? opt.imagePosX : null,
              imagePosY: opt.imageUrl.trim() ? opt.imagePosY : null,
              textScale: opt.textScale,
              textSpans: clampRichTextSpans(opt.textSpans, cleanText.length),
              audioUrl: opt.audioUrl.trim() || null,
            };
          }),
        }),
      });

      const savedSnap: DraftSnapshot = {
        ...draft,
        promptText: draft.promptText.trim(),
      };
      setInitialSnapshot(savedSnap);
      audioManager.stopSpeech();
      await onSaved(Number(draft.orderIndex), keepOpen);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được câu hỏi.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const requestClose = () => {
    audioManager.stopSpeech();
    if (isDirty) {
      setPendingAction({ type: 'close' });
      return;
    }
    onClose();
  };

  const requestSwitchQuestion = (q: QuestionStudioItem) => {
    setDropdownOpen(false);
    if (initialQuestion?.id && q.id === initialQuestion.id) return;
    audioManager.stopSpeech();
    if (isDirty) {
      setPendingAction({ type: 'switch', question: q });
      return;
    }
    onSelectQuestion(q);
  };

  const handleConfirmSaveAndContinue = async () => {
    if (!pendingAction) return;
    const action = pendingAction;
    const ok = await persistCurrent(action.type === 'switch');
    if (ok) {
      setPendingAction(null);
      if (action.type === 'switch') {
        onSelectQuestion(action.question);
      }
    }
  };

  const handleDiscardAndContinue = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    audioManager.stopSpeech();
    if (action.type === 'close') {
      onClose();
    } else {
      onSelectQuestion(action.question);
    }
  };

  const handleSwitchMode = (nextMode: 'edit' | 'preview') => {
    audioManager.stopSpeech();
    if (nextMode === 'preview') {
      const errMsg = validateDraft();
      if (errMsg) {
        setError(errMsg);
        return;
      }
      setError(null);
      setPreviewRunKey((n) => n + 1);
    }
    setMode(nextMode);
  };

  // Phát audio của ô đang chọn khi rê chuột vào thanh công cụ hàng 1
  const activeAudioUrl =
    activeTarget === 'prompt' ? draft.promptAudioUrl : draft.options[activeTarget].audioUrl;
  const activeTextValue =
    activeTarget === 'prompt' ? draft.promptText : draft.options[activeTarget].text;
  const activeImageUrl =
    activeTarget === 'prompt' ? draft.promptImageUrl : draft.options[activeTarget].imageUrl;
  const activeImageScale: ImageSizeScale =
    activeTarget === 'prompt' ? draft.promptImageSize : draft.options[activeTarget].imageSize;
  const activeTextScale: ImageSizeScale =
    activeTarget === 'prompt' ? draft.promptTextScale : draft.options[activeTarget].textScale;

  const playActiveAudio = () => {
    if (!activeAudioUrl) return;
    audioManager.speak(activeTextValue.trim() || 'Nghe thử', activeAudioUrl);
  };

  // Hàng 2 cố định: chỉ đồng bộ 3 đáp án A/B/C, tuyệt đối không động đến ô Câu hỏi
  const syncAllOptionsImageScale = (scale: ImageSizeScale) => {
    setSyncSource(null);
    setDraft((prev) => ({
      ...prev,
      options: {
        A: { ...prev.options.A, imageSize: scale, imageWidthPx: null, imageHeightPx: null },
        B: { ...prev.options.B, imageSize: scale, imageWidthPx: null, imageHeightPx: null },
        C: { ...prev.options.C, imageSize: scale, imageWidthPx: null, imageHeightPx: null },
      },
    }));
  };

  const syncAllOptionsTextScale = (scale: ImageSizeScale) => {
    setSyncSource(null);
    setDraft((prev) => ({
      ...prev,
      options: {
        A: {
          ...prev.options.A,
          textScale: scale,
          textSpans: stripCustomFontSizes(prev.options.A.textSpans),
        },
        B: {
          ...prev.options.B,
          textScale: scale,
          textSpans: stripCustomFontSizes(prev.options.B.textSpans),
        },
        C: {
          ...prev.options.C,
          textScale: scale,
          textSpans: stripCustomFontSizes(prev.options.C.textSpans),
        },
      },
    }));
    setEditorVersion((v) => v + 1);
  };

  const syncOptionsFromSource = (sourceKey: AnswerKey) => {
    setSyncMenuOpen(false);
    setSyncSource(sourceKey);
    setDraft((prev) => {
      const src = prev.options[sourceKey];
      const copyStyle = (target: OptionDraft): OptionDraft => ({
        ...target,
        imageSize: src.imageSize,
        imageWidthPx: src.imageWidthPx,
        imageHeightPx: src.imageHeightPx,
        textScale: src.textScale,
        textSpans: stripCustomFontSizes(target.textSpans),
      });
      return {
        ...prev,
        options: {
          A: copyStyle(prev.options.A),
          B: copyStyle(prev.options.B),
          C: copyStyle(prev.options.C),
        },
      };
    });
    setEditorVersion((v) => v + 1);
  };

  // Tự động xác minh 3 đáp án còn đồng nhất hay không để nhãn dropdown luôn đúng thực tế
  const allOptionsStyleMatch = useMemo(() => {
    const { A, B, C } = draft.options;
    return (
      A.imageSize === B.imageSize &&
      B.imageSize === C.imageSize &&
      A.imageWidthPx === B.imageWidthPx &&
      B.imageWidthPx === C.imageWidthPx &&
      A.imageHeightPx === B.imageHeightPx &&
      B.imageHeightPx === C.imageHeightPx &&
      A.textScale === B.textScale &&
      B.textScale === C.textScale
    );
  }, [draft.options]);

  const effectiveSyncSource = allOptionsStyleMatch ? syncSource : null;

  const formatOptionStyleTag = (opt: OptionDraft): string => {
    const scaleLabel = (k: ImageSizeScale) => (k === 'sm' ? 'Nhỏ' : k === 'lg' ? 'To' : 'Chuẩn');
    const imgTag =
      opt.imageWidthPx && opt.imageHeightPx
        ? `${opt.imageWidthPx}×${opt.imageHeightPx}`
        : scaleLabel(opt.imageSize);
    return `${imgTag} · ${scaleLabel(opt.textScale)}`;
  };

  const activeCommonImgScale = useMemo<ImageSizeScale | null>(() => {
    const { A, B, C } = draft.options;
    if (
      A.imageSize === B.imageSize &&
      B.imageSize === C.imageSize &&
      A.imageWidthPx === null &&
      B.imageWidthPx === null &&
      C.imageWidthPx === null &&
      A.imageHeightPx === null &&
      B.imageHeightPx === null &&
      C.imageHeightPx === null
    ) {
      return A.imageSize;
    }
    return null;
  }, [draft.options]);

  const activeCommonTextScale = useMemo<ImageSizeScale | null>(() => {
    const { A, B, C } = draft.options;
    if (A.textScale === B.textScale && B.textScale === C.textScale) return A.textScale;
    return null;
  }, [draft.options]);

  const previewQuestion: PlayQuestion = useMemo(
    () => ({
      id: initialQuestion?.id ?? 'preview-draft',
      orderIndex: Number(draft.orderIndex) || 1,
      promptText: draft.promptText.trim() || 'Câu hỏi đang soạn...',
      promptImageUrl: draft.promptImageUrl.trim() || null,
      audioUrl: draft.promptAudioUrl.trim() || null,
      metadata: {
        ...(initialQuestion?.metadataJson ?? {}),
        promptImageSize: draft.promptImageSize,
        promptImageWidthPx: draft.promptImageWidthPx,
        promptImageHeightPx: draft.promptImageHeightPx,
        promptImagePosX: draft.promptImagePosX,
        promptImagePosY: draft.promptImagePosY,
        promptTextScale: draft.promptTextScale,
        promptTextSpans: draft.promptTextSpans,
      },
      options: (['A', 'B', 'C'] as const).map((k) => ({
        key: k,
        text: draft.options[k].text.trim() || `Đáp án ${k}`,
        imageUrl: draft.options[k].imageUrl.trim() || null,
        imageSize: draft.options[k].imageSize,
        imageWidthPx: draft.options[k].imageWidthPx,
        imageHeightPx: draft.options[k].imageHeightPx,
        imagePosX: draft.options[k].imagePosX,
        imagePosY: draft.options[k].imagePosY,
        textScale: draft.options[k].textScale,
        textSpans: draft.options[k].textSpans,
        audioUrl: draft.options[k].audioUrl.trim() || null,
      })),
    }),
    [draft, initialQuestion],
  );

  // Đóng dropdown khi nhấn Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingAction) {
          setPendingAction(null);
        } else if (dropdownOpen) {
          setDropdownOpen(false);
        } else if (syncMenuOpen) {
          setSyncMenuOpen(false);
        } else {
          requestClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSetActiveImageUrl = (url: string) => {
    if (activeTarget === 'prompt') {
      setDraft((prev) => ({ ...prev, promptImageUrl: url }));
    } else {
      updateOption(activeTarget, { imageUrl: url });
    }
  };

  const handleSetActiveImageScale = (scale: ImageSizeScale) => {
    if (activeTarget === 'prompt') {
      setDraft((prev) => ({
        ...prev,
        promptImageSize: scale,
        promptImageWidthPx: null,
        promptImageHeightPx: null,
      }));
    } else {
      updateOption(activeTarget, {
        imageSize: scale,
        imageWidthPx: null,
        imageHeightPx: null,
      });
    }
  };

  const handleSetActiveTextScale = (scale: ImageSizeScale) => {
    if (activeTarget === 'prompt') {
      setDraft((prev) => ({
        ...prev,
        promptTextScale: scale,
        promptTextSpans: stripCustomFontSizes(prev.promptTextSpans),
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        options: {
          ...prev.options,
          [activeTarget]: {
            ...prev.options[activeTarget],
            textScale: scale,
            textSpans: stripCustomFontSizes(prev.options[activeTarget].textSpans),
          },
        },
      }));
    }
    setEditorVersion((v) => v + 1);
  };

  const activeTextSpans =
    activeTarget === 'prompt' ? draft.promptTextSpans : draft.options[activeTarget].textSpans;
  const activeCustomFontPx = getCustomFontSizePx(activeTextSpans);
  const activePresetFontPx =
    activeTarget === 'prompt'
      ? PROMPT_FONT_PX[draft.promptTextScale]
      : OPTION_FONT_PX[draft.options[activeTarget].textScale];
  const displayFontPx = activeCustomFontPx ?? activePresetFontPx;

  const handleSetActiveAudioUrl = (url: string) => {
    if (activeTarget === 'prompt') {
      setDraft((prev) => ({ ...prev, promptAudioUrl: url }));
    } else {
      updateOption(activeTarget, { audioUrl: url });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Studio soạn câu hỏi"
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div className="relative w-full max-w-[1100px] max-h-[96vh] flex flex-col overflow-hidden rounded-3xl bg-white border-2 border-[var(--border-subtle)] shadow-2xl">
        {/* Thanh tiêu đề tối giản: Dropdown Câu X / N bên trái, chế độ bên phải */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-white px-4 py-2.5 shrink-0">
          <div
            className="relative"
            onMouseEnter={() => {
              if (dropdownTimerRef.current) window.clearTimeout(dropdownTimerRef.current);
              if (sortedQuestions.length > 0) setDropdownOpen(true);
            }}
            onMouseLeave={() => {
              dropdownTimerRef.current = window.setTimeout(() => setDropdownOpen(false), 180);
            }}
          >
            <button
              type="button"
              onClick={() => sortedQuestions.length > 0 && setDropdownOpen((v) => !v)}
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-xs font-extrabold leading-none text-[var(--text-primary)] hover:border-[var(--primary)]"
            >
              <span>
                Câu {displayPos} / {totalCount}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
            </button>

            {dropdownOpen && sortedQuestions.length > 0 && (
              <div className="absolute left-0 top-full z-40 mt-1.5 w-80 max-w-[82vw] overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-white shadow-xl">
                <div className="max-h-[210px] overflow-y-auto scrollbar-none p-1.5 space-y-0.5">
                  {sortedQuestions.map((q, idx) => {
                    const isActive = initialQuestion?.id ? q.id === initialQuestion.id : false;
                    return (
                      <button
                        key={q.id ?? `${q.orderIndex}-${idx}`}
                        type="button"
                        onClick={() => requestSwitchQuestion(q)}
                        className={`flex h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-bold transition-colors ${
                          isActive
                            ? 'bg-[var(--surface-subtle)] text-[var(--primary)]'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
                          {isActive ? <Check className="h-3.5 w-3.5" /> : null}
                        </span>
                        <span className="truncate">
                          #{q.orderIndex} · {q.promptText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              <button
                type="button"
                onClick={() => handleSwitchMode('edit')}
                className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-3 text-xs font-extrabold leading-none transition-colors ${
                  mode === 'edit'
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PenLine className="h-3.5 w-3.5 shrink-0" />
                Soạn thảo
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('preview')}
                className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-3 text-xs font-extrabold leading-none transition-colors ${
                  mode === 'preview'
                    ? 'bg-[var(--accent-amber)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                Chơi thử ngay
              </button>
            </div>

            <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-full px-2.5 text-xs font-bold leading-none ${
                  previewViewport === 'desktop'
                    ? 'bg-[var(--surface-subtle)] text-[var(--primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Máy tính</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-full px-2.5 text-xs font-bold leading-none ${
                  previewViewport === 'mobile'
                    ? 'bg-[var(--surface-subtle)] text-[var(--primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">390px</span>
              </button>
            </div>

            <button
              type="button"
              onClick={requestClose}
              aria-label="Đóng"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thân modal gọn trong 1 khung hình, ẩn thanh trượt */}
        <div className="flex-1 overflow-y-auto scrollbar-none bg-[var(--bg-canvas)]/45 px-4 py-3 flex flex-col justify-center gap-3">
          {mode === 'preview' ? (
            <div className="mx-auto w-full max-w-4xl space-y-2">
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  onClick={() => setPreviewRunKey((n) => n + 1)}
                  className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[var(--border-subtle)] bg-white px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  Thử lại
                </button>
              </div>
              <div
                className={`mx-auto transition-all ${
                  previewViewport === 'mobile'
                    ? 'w-[374px] max-w-full rounded-[2rem] border-4 border-slate-700 bg-slate-900/5 p-1.5 shadow-xl'
                    : 'w-full'
                }`}
              >
                <QuizModal
                  key={previewRunKey}
                  embedded
                  gameName={gameName}
                  question={previewQuestion}
                  totalQuestions={totalCount}
                  solvedCount={0}
                  onSubmitAnswer={async (_qId, picked) => {
                    const isCorrect = picked === draft.correctKey;
                    return {
                      attemptId: `preview-${Date.now()}`,
                      idempotentReplay: false,
                      isCorrect,
                      attemptNumber: 1,
                      feedbackText: isCorrect
                        ? 'Đúng rồi! Bé giỏi quá!'
                        : 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
                    };
                  }}
                  onSolvedContinue={() => setPreviewRunKey((n) => n + 1)}
                  onClose={() => handleSwitchMode('edit')}
                />
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-5xl space-y-3">
              {/* SÂN KHẤU 1:1 (không còn thanh trên cùng Vườn an toàn / tiến độ / Câu số) */}
              <div
                className={`@container mx-auto transition-all space-y-2.5 ${
                  previewViewport === 'mobile' ? 'w-[374px] max-w-full' : 'w-full'
                }`}
              >
                {/* HỘP CÂU HỎI */}
                <div
                  ref={promptBoxRef}
                  onClick={() => setActiveTarget('prompt')}
                  className={`relative rounded-2xl border-2 bg-[var(--surface-subtle)] p-3 flex items-center gap-3 min-h-[88px] cursor-pointer transition-all ${
                    activeTarget === 'prompt'
                      ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20'
                      : 'border-[var(--border-subtle)] hover:border-[var(--primary)]/60'
                  }`}
                >
                  {draft.promptImageUrl && (
                    <DraggableImageLayer
                      src={draft.promptImageUrl}
                      alt="Ảnh câu hỏi"
                      selected={activeTarget === 'prompt'}
                      widthPx={draft.promptImageWidthPx}
                      heightPx={draft.promptImageHeightPx}
                      fallbackHeightPx={IMG_HEIGHT_BY_SCALE[draft.promptImageSize]}
                      posX={draft.promptImagePosX ?? 88}
                      posY={draft.promptImagePosY ?? 50}
                      containerRef={promptBoxRef}
                      onSelect={() => setActiveTarget('prompt')}
                      onChange={(p) =>
                        setDraft((prev) => ({
                          ...prev,
                          promptImagePosX:
                            p.imagePosX !== undefined ? p.imagePosX : (prev.promptImagePosX ?? 88),
                          promptImagePosY:
                            p.imagePosY !== undefined ? p.imagePosY : (prev.promptImagePosY ?? 50),
                          promptImageWidthPx:
                            p.imageWidthPx !== undefined ? p.imageWidthPx : prev.promptImageWidthPx,
                          promptImageHeightPx:
                            p.imageHeightPx !== undefined
                              ? p.imageHeightPx
                              : prev.promptImageHeightPx,
                        }))
                      }
                    />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioManager.speak(
                        draft.promptText.trim() || 'Nghe thử câu hỏi',
                        draft.promptAudioUrl || null,
                      );
                    }}
                    aria-label="Nghe câu hỏi"
                    className="relative z-10 btn-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-white"
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>

                  <div className="relative z-10 flex-1 min-w-0 pr-2">
                    <InlineRichEditor
                      resetKey={`prompt-${initialQuestion?.id ?? 'new'}-${defaultOrderIndex}-${mode}-${editorVersion}`}
                      value={draft.promptText}
                      spans={draft.promptTextSpans}
                      placeholder="Nhập nội dung câu hỏi..."
                      defaultFontSizePx={PROMPT_FONT_PX[draft.promptTextScale]}
                      className={`font-bold leading-snug text-[var(--text-primary)] ${PROMPT_TEXT_OVERRIDE_CLASSES[draft.promptTextScale]}`}
                      onActivate={() => setActiveTarget('prompt')}
                      onChange={(nextText, nextSpans) =>
                        setDraft((prev) => ({
                          ...prev,
                          promptText: nextText,
                          promptTextSpans: nextSpans,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* 3 THẺ ĐÁP ÁN A / B / C */}
                <div className="grid grid-cols-1 @md:grid-cols-3 gap-2.5">
                  {(['A', 'B', 'C'] as const).map((k) => {
                    const opt = draft.options[k];
                    const isRight = draft.correctKey === k;
                    const isSelected = activeTarget === k;
                    const shape = OPTION_SHAPES[k];
                    const ShapeIcon = shape.Icon;
                    const visual = resolveOptionVisual(opt.text, k);
                    const VisualIcon = visual.Icon;

                    return (
                      <div
                        key={k}
                        ref={(el) => {
                          optionCardRefs.current[k] = el;
                        }}
                        onClick={() => setActiveTarget(k)}
                        className={`relative rounded-2xl border-2 bg-white p-3 min-h-[168px] flex flex-col justify-between gap-2 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20'
                            : isRight
                              ? 'border-[var(--primary)]/60'
                              : 'border-[var(--border-subtle)] hover:border-[var(--primary)]/50'
                        }`}
                      >
                        {opt.imageUrl && (
                          <DraggableImageLayer
                            src={opt.imageUrl}
                            alt={`Ảnh đáp án ${k}`}
                            selected={isSelected}
                            widthPx={opt.imageWidthPx}
                            heightPx={opt.imageHeightPx}
                            fallbackHeightPx={IMG_HEIGHT_BY_SCALE[opt.imageSize]}
                            posX={opt.imagePosX ?? 50}
                            posY={opt.imagePosY ?? 50}
                            containerRef={{ current: optionCardRefs.current[k] }}
                            onSelect={() => setActiveTarget(k)}
                            onChange={(p) =>
                              setDraft((prev) => ({
                                ...prev,
                                options: {
                                  ...prev.options,
                                  [k]: {
                                    ...prev.options[k],
                                    imagePosX:
                                      p.imagePosX !== undefined
                                        ? p.imagePosX
                                        : (prev.options[k].imagePosX ?? 50),
                                    imagePosY:
                                      p.imagePosY !== undefined
                                        ? p.imagePosY
                                        : (prev.options[k].imagePosY ?? 50),
                                    imageWidthPx:
                                      p.imageWidthPx !== undefined
                                        ? p.imageWidthPx
                                        : prev.options[k].imageWidthPx,
                                    imageHeightPx:
                                      p.imageHeightPx !== undefined
                                        ? p.imageHeightPx
                                        : prev.options[k].imageHeightPx,
                                  },
                                },
                              }))
                            }
                          />
                        )}

                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${shape.bg} ${shape.color}`}
                            >
                              <ShapeIcon className="h-3.5 w-3.5 fill-current" />
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDraft((prev) => ({ ...prev, correctKey: k }));
                              }}
                              className={`inline-flex h-7 items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-full px-2.5 text-[11px] font-extrabold leading-none border transition-colors ${
                                isRight
                                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                              }`}
                            >
                              {isRight && <Check className="h-3 w-3 shrink-0" />}
                              {isRight ? 'Đúng' : `Đáp án ${k}`}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              audioManager.speak(opt.text || `Đáp án ${k}`, opt.audioUrl || null);
                            }}
                            aria-label={`Nghe đáp án ${k}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-amber)] hover:text-[var(--accent-amber)]"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="relative flex flex-1 items-center justify-center min-h-[62px]">
                          {!opt.imageUrl && (
                            <span
                              className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${visual.bgClass} ${visual.iconClass}`}
                            >
                              <VisualIcon className="h-6 w-6" />
                            </span>
                          )}
                        </div>

                        <div className="relative z-10 text-center">
                          <InlineRichEditor
                            resetKey={`opt-${k}-${initialQuestion?.id ?? 'new'}-${defaultOrderIndex}-${mode}-${editorVersion}`}
                            value={opt.text}
                            spans={opt.textSpans}
                            placeholder={`Nhập đáp án ${k}...`}
                            defaultFontSizePx={OPTION_FONT_PX[opt.textScale]}
                            className={`text-center font-bold leading-snug text-[var(--text-primary)] ${OPTION_TEXT_OVERRIDE_CLASSES[opt.textScale]}`}
                            onActivate={() => setActiveTarget(k)}
                            onChange={(nextText, nextSpans) =>
                              updateOption(k, {
                                text: nextText,
                                textSpans: nextSpans,
                              })
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* THANH CÔNG CỤ 2 HÀNG (Theo đúng bản Stitch mới nhất của Long) */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-white px-3 py-2 space-y-2">
                {/* Hàng 1: Biến động theo ô đang click (rê chuột phát audio ô đó nếu có) */}
                <div
                  onMouseEnter={playActiveAudio}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-bold leading-none cursor-pointer hover:border-[var(--primary)]">
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                      {uploadingTarget === `${activeTarget}-img`
                        ? 'Đang tải...'
                        : activeImageUrl
                          ? '+ Đổi ảnh'
                          : '+ Ảnh'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void handleUpload(
                              f,
                              'image',
                              `${activeTarget}-img`,
                              handleSetActiveImageUrl,
                            );
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={!activeImageUrl}
                      onClick={() => handleSetActiveImageUrl('')}
                      className="inline-flex h-8 items-center justify-center whitespace-nowrap shrink-0 rounded-full border border-[var(--border-subtle)] bg-white px-3 text-xs font-bold leading-none text-[var(--text-secondary)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)] disabled:opacity-40"
                    >
                      Bỏ ảnh
                    </button>

                    <div className="inline-flex items-center gap-1 ml-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)] whitespace-nowrap">
                        Ảnh:
                      </span>
                      <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                        {SCALE_PRESETS.map((sz) => (
                          <button
                            key={sz.key}
                            type="button"
                            onClick={() => handleSetActiveImageScale(sz.key)}
                            className={`inline-flex h-7 items-center justify-center whitespace-nowrap shrink-0 rounded-full px-2.5 text-xs font-bold leading-none transition-colors ${
                              activeImageScale === sz.key
                                ? 'bg-[var(--surface-subtle)] text-[var(--primary)] border border-[var(--primary)]/40'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {sz.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[var(--text-secondary)] whitespace-nowrap">
                      Chữ:
                    </span>
                    <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      {SCALE_PRESETS.map((sz) => (
                        <button
                          key={sz.key}
                          type="button"
                          onClick={() => handleSetActiveTextScale(sz.key)}
                          className={`inline-flex h-7 items-center justify-center whitespace-nowrap shrink-0 rounded-full px-2.5 text-xs font-bold leading-none transition-colors ${
                            activeCustomFontPx === null && activeTextScale === sz.key
                              ? 'bg-[var(--surface-subtle)] text-[var(--primary)] border border-[var(--primary)]/40'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                    <span
                      className={`inline-flex h-7 min-w-[44px] items-center justify-center whitespace-nowrap shrink-0 rounded-full border px-2 text-xs font-extrabold tabular-nums leading-none transition-colors ${
                        activeCustomFontPx !== null
                          ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-amber-950'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {displayFontPx}px
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-bold leading-none cursor-pointer hover:border-[var(--accent-amber)]">
                      <Music className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                      {uploadingTarget === `${activeTarget}-audio` ? 'Đang tải...' : '+ Audio'}
                      <input
                        type="file"
                        accept="audio/mpeg,audio/wav,audio/ogg"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void handleUpload(
                              f,
                              'audio',
                              `${activeTarget}-audio`,
                              handleSetActiveAudioUrl,
                            );
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={!activeAudioUrl}
                      onClick={playActiveAudio}
                      className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-full bg-[var(--accent-amber)] px-3 text-xs font-extrabold leading-none text-white disabled:opacity-40"
                    >
                      <Play className="h-3 w-3 shrink-0 fill-current" />
                      Nghe
                    </button>

                    <button
                      type="button"
                      disabled={!activeAudioUrl}
                      onClick={() => handleSetActiveAudioUrl('')}
                      className="inline-flex h-8 items-center justify-center whitespace-nowrap shrink-0 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 text-xs font-bold leading-none text-[var(--text-secondary)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)] disabled:opacity-40"
                    >
                      Xóa
                    </button>
                  </div>
                </div>

                <div className="h-px bg-[var(--border-subtle)]/70" />

                {/* Hàng 2: Cố định — CHỈ đồng bộ 3 đáp án A/B/C, không ảnh hưởng ô Câu hỏi */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[var(--text-secondary)] whitespace-nowrap">
                      Đồng bộ:
                    </span>
                    <div className="inline-flex items-center gap-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)] whitespace-nowrap">
                        Ảnh:
                      </span>
                      <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                        {SCALE_PRESETS.map((sz) => (
                          <button
                            key={sz.key}
                            type="button"
                            onClick={() => syncAllOptionsImageScale(sz.key)}
                            className={`inline-flex h-7 items-center justify-center whitespace-nowrap shrink-0 rounded-full px-2.5 text-xs font-bold leading-none transition-colors ${
                              activeCommonImgScale === sz.key
                                ? 'bg-[var(--surface-subtle)] text-[var(--primary)] border border-[var(--primary)]/40'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {sz.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1">
                    <span className="text-xs font-bold text-[var(--text-secondary)] whitespace-nowrap">
                      Chữ:
                    </span>
                    <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      {SCALE_PRESETS.map((sz) => (
                        <button
                          key={sz.key}
                          type="button"
                          onClick={() => syncAllOptionsTextScale(sz.key)}
                          className={`inline-flex h-7 items-center justify-center whitespace-nowrap shrink-0 rounded-full px-2.5 text-xs font-bold leading-none transition-colors ${
                            activeCommonTextScale === sz.key
                              ? 'bg-[var(--surface-subtle)] text-[var(--primary)] border border-[var(--primary)]/40'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className="relative"
                    onMouseEnter={() => {
                      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
                      setSyncMenuOpen(true);
                    }}
                    onMouseLeave={() => {
                      syncTimerRef.current = window.setTimeout(() => setSyncMenuOpen(false), 160);
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSyncMenuOpen((v) => !v)}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-3 text-xs font-bold leading-none transition-colors ${
                        effectiveSyncSource
                          ? 'border-[var(--primary)]/50 bg-[var(--surface-subtle)] text-[var(--primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--primary)]'
                      }`}
                    >
                      {effectiveSyncSource ? `Theo Đáp án ${effectiveSyncSource}` : 'Đồng bộ theo'}
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    </button>

                    {syncMenuOpen && (
                      <div className="absolute right-0 bottom-full z-40 mb-1.5 w-52 overflow-hidden rounded-xl border-2 border-[var(--border-subtle)] bg-white p-1 shadow-lg scrollbar-none">
                        {(['A', 'B', 'C'] as const).map((k) => {
                          const isCurrent = effectiveSyncSource === k;
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => syncOptionsFromSource(k)}
                              className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-bold transition-colors ${
                                isCurrent
                                  ? 'bg-[var(--surface-subtle)] text-[var(--primary)]'
                                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                                {isCurrent ? (
                                  <Check className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <span className="w-3.5 shrink-0" />
                                )}
                                Đáp án {k}
                              </span>
                              <span className="text-[10px] font-semibold text-[var(--text-muted)] whitespace-nowrap">
                                {formatOptionStyleTag(draft.options[k])}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chân modal tối giản: bên trái trống (chỉ hiện lỗi nếu có) */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-white px-4 py-2.5 shrink-0">
          <div className="flex-1 min-w-0">
            {error && (
              <p className="text-xs font-bold text-[var(--status-danger)] truncate">{error}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={requestClose}
              className="inline-flex h-10 items-center justify-center whitespace-nowrap shrink-0 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-4 text-xs sm:text-sm font-bold leading-none text-[var(--text-primary)] hover:border-[var(--primary)]"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!isDirty || saving || uploadingTarget !== null}
              onClick={() => void persistCurrent(false)}
              className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-5 text-xs sm:text-sm font-extrabold leading-none transition-all ${
                isDirty && !saving && uploadingTarget === null
                  ? 'btn-tactile bg-[var(--primary)] text-white cursor-pointer'
                  : 'bg-[#d8efe6] text-[#4e7a6b] border border-[#b9ddd0] cursor-not-allowed'
              }`}
            >
              <Save className="h-4 w-4 shrink-0" />
              {saving ? 'Đang lưu...' : 'Lưu câu hỏi'}
            </button>
          </div>
        </div>

        {/* Hộp xác nhận khi đang sửa dở mà chuyển câu / đóng */}
        {pendingAction && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-md rounded-2xl border-2 border-[var(--border-subtle)] bg-white p-5 shadow-2xl space-y-4">
              <p className="text-sm font-extrabold text-[var(--text-primary)]">
                Bạn có thay đổi chưa lưu. Bạn có muốn lưu lại trước khi rời đi không?
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--primary)]"
                >
                  Ở lại sửa
                </button>
                <button
                  type="button"
                  onClick={handleDiscardAndContinue}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3.5 text-xs font-bold text-[var(--status-danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Bỏ thay đổi
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmSaveAndContinue()}
                  className="btn-tactile inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[var(--primary)] px-4 text-xs font-extrabold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu &amp; tiếp tục
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
