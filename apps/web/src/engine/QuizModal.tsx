import type { AnswerKey, ImageSizeScale } from '@webchotreem/shared-types';
import { ArrowRight, CheckCircle2, Circle, Heart, RotateCcw, Star, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RichTextView } from '../components/RichTextView';
import { audioManager } from '../core/audio-manager';
import { SYSTEM_AUDIO } from '../core/system-audio';
import {
  getOptionTextSizeClass,
  getPromptTextSizeClass,
  useChildSettings,
} from '../core/child-settings-context';
import type { AttemptResult, PlayQuestion } from './game-types';
import { resolveOptionVisual } from './option-visuals';

interface QuizModalProps {
  gameName: string;
  question: PlayQuestion;
  totalQuestions: number;
  solvedCount: number;
  /** Chế độ nhúng trong Studio của Giáo viên (không phủ toàn màn hình, tự co theo khung preview) */
  embedded?: boolean;
  onSubmitAnswer: (
    questionId: string,
    selectedKey: AnswerKey,
    responseTimeMs: number,
  ) => Promise<AttemptResult>;
  onSolvedContinue: () => void;
  onClose: () => void;
}

const PROMPT_IMAGE_SIZE_CLASSES: Record<ImageSizeScale, string> = {
  sm: 'max-h-12 @md:max-h-14',
  md: 'max-h-16 @md:max-h-20',
  lg: 'max-h-20 @md:max-h-26',
};

const OPTION_IMAGE_SIZE_CLASSES: Record<ImageSizeScale, string> = {
  sm: 'h-8 w-8 @md:h-10 @md:w-auto',
  md: 'h-10 w-10 @md:h-14 @md:w-auto',
  lg: 'h-12 w-12 @md:h-18 @md:w-auto',
};

export const PROMPT_TEXT_OVERRIDE_CLASSES: Record<ImageSizeScale, string> = {
  sm: 'text-base @md:text-lg',
  md: 'text-lg @md:text-xl',
  lg: 'text-xl @md:text-2xl',
};

export const OPTION_TEXT_OVERRIDE_CLASSES: Record<ImageSizeScale, string> = {
  sm: 'text-xs @md:text-sm',
  md: 'text-sm @md:text-base',
  lg: 'text-base @md:text-lg',
};

export const OPTION_SHAPES: Record<AnswerKey, { bg: string; color: string; Icon: typeof Circle }> =
  {
    A: { bg: 'bg-sky-100', color: 'text-sky-600', Icon: Circle },
    B: { bg: 'bg-amber-100', color: 'text-amber-600', Icon: Star },
    C: { bg: 'bg-emerald-100', color: 'text-emerald-600', Icon: Heart },
  };

export function QuizModal({
  gameName,
  question,
  totalQuestions,
  solvedCount,
  embedded = false,
  onSubmitAnswer,
  onSolvedContinue,
  onClose,
}: QuizModalProps) {
  const { settings } = useChildSettings();

  const [submitting, setSubmitting] = useState(false);
  const [selectedKey, setSelectedKey] = useState<AnswerKey | null>(null);
  const [status, setStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [feedback, setFeedback] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingTarget, setSpeakingTarget] = useState<'prompt' | AnswerKey | null>(null);

  const openedAtRef = useRef<number>(performance.now());
  // Chống việc con trỏ chuột vô tình nằm sẵn trên thẻ đáp án lúc modal vừa bật làm ngắt câu hỏi đang đọc
  const pointerArmedRef = useRef<boolean>(false);

  const speakPromptOnly = useCallback(() => {
    setSpeakingTarget('prompt');
    audioManager.speakSequence(
      [
        {
          text: question.promptText,
          audioUrl: question.audioUrl,
          onStart: () => setSpeakingTarget('prompt'),
          onEnd: () => setSpeakingTarget((cur) => (cur === 'prompt' ? null : cur)),
        },
      ],
      () => {
        setSpeakingTarget((cur) => (cur === 'prompt' ? null : cur));
        pointerArmedRef.current = true;
      },
    );
  }, [question.audioUrl, question.promptText]);

  const speakSingleOption = useCallback(
    (optKey: AnswerKey, optText: string, optAudioUrl?: string | null) => {
      setSpeakingTarget(optKey);
      audioManager.speakSequence(
        [
          {
            text: optText,
            audioUrl: optAudioUrl,
            onStart: () => setSpeakingTarget(optKey),
            onEnd: () => setSpeakingTarget((cur) => (cur === optKey ? null : cur)),
          },
        ],
        () => setSpeakingTarget((cur) => (cur === optKey ? null : cur)),
      );
    },
    [],
  );

  useEffect(() => {
    openedAtRef.current = performance.now();
    pointerArmedRef.current = false;
    setSelectedKey(null);
    setStatus('idle');
    setFeedback('');
    setErrorMsg(null);
    setSpeakingTarget(null);

    if (settings.autoReadPrompt) {
      speakPromptOnly();
    } else {
      pointerArmedRef.current = true;
    }

    return () => {
      audioManager.stopSpeech();
    };
  }, [question.id, settings.autoReadPrompt, speakPromptOnly]);

  const handleOptionHover = (optKey: AnswerKey, optText: string, optAudioUrl?: string | null) => {
    if (!settings.hoverReadOptions || submitting || status === 'correct') return;
    if (!pointerArmedRef.current) return;
    speakSingleOption(optKey, optText, optAudioUrl);
  };

  const handleChoose = async (key: AnswerKey) => {
    if (submitting || status === 'correct') return;

    audioManager.stopSpeech();
    setSpeakingTarget(null);
    setSubmitting(true);
    setSelectedKey(key);
    setErrorMsg(null);
    const elapsedMs = Math.max(0, Math.round(performance.now() - openedAtRef.current));

    try {
      const result = await onSubmitAnswer(question.id, key, elapsedMs);
      setFeedback(result.feedbackText);
      if (result.isCorrect) {
        setStatus('correct');
        audioManager.playCorrect();
        audioManager.speak(result.feedbackText, SYSTEM_AUDIO.correct);
      } else {
        setStatus('wrong');
        audioManager.playWrong();
        audioManager.speak(result.feedbackText, SYSTEM_AUDIO.wrong);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chưa gửi được, bé thử lại nhé!');
    } finally {
      setSubmitting(false);
    }
  };

  const pct = Math.min(100, Math.round((solvedCount / Math.max(1, totalQuestions)) * 100));
  const promptSizeClass = question.metadata?.promptTextScale
    ? PROMPT_TEXT_OVERRIDE_CLASSES[question.metadata.promptTextScale]
    : getPromptTextSizeClass(settings.fontSizeScale);
  const optionSizeClass = question.metadata?.optionTextScale
    ? OPTION_TEXT_OVERRIDE_CLASSES[question.metadata.optionTextScale]
    : getOptionTextSizeClass(settings.fontSizeScale);
  const promptImgScale = question.metadata?.promptImageSize ?? 'md';
  const promptImgPx = question.metadata?.promptImageHeightPx ?? null;
  const promptImgWidthPx = question.metadata?.promptImageWidthPx ?? null;
  const promptImgPosX = question.metadata?.promptImagePosX ?? null;
  const promptImgPosY = question.metadata?.promptImagePosY ?? null;
  const promptImgFloating = promptImgPosX !== null || promptImgPosY !== null;

  const cardNode = (
    <div
      onMouseMove={() => {
        // Mở khóa rê chuột đọc đáp án ngay khi người dùng thực sự di chuyển chuột
        if (performance.now() - openedAtRef.current > 120) {
          pointerArmedRef.current = true;
        }
      }}
      className={`@container w-full max-w-4xl ${
        embedded ? '' : 'max-h-[96vh]'
      } overflow-y-auto scrollbar-none rounded-3xl bg-[var(--surface-card)] border-2 border-[var(--border-subtle)] p-2.5 @md:p-4 ${
        embedded ? 'shadow-sm' : 'shadow-2xl'
      }`}
    >
      {!embedded && (
        <div className="flex items-center justify-between gap-2.5 mb-2">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <span
              title={gameName}
              className="block max-w-[54%] @md:max-w-[320px] truncate rounded-full bg-[var(--surface-subtle)] px-3 py-0.5 text-xs @md:text-sm font-bold text-[var(--primary)]"
            >
              {gameName}
            </span>
            <div className="h-2.5 flex-1 min-w-[60px] max-w-xs overflow-hidden rounded-full bg-amber-200/75 border border-amber-400/60">
              <div
                className="h-full rounded-full bg-[var(--accent-amber)] transition-all duration-300"
                style={{ width: `${Math.max(pct, solvedCount > 0 ? 8 : 0)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng câu hỏi"
            className="inline-flex h-9 w-9 @md:h-10 @md:w-10 shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <X className="h-4 w-4 @md:h-5 @md:w-5" />
          </button>
        </div>
      )}

      {/* Hộp câu hỏi: ảnh kéo tự do nằm lớp dưới (z-0), chữ luôn nằm đè lên trên (z-10) */}
      <div
        className={`relative overflow-hidden mb-2 @md:mb-2.5 rounded-2xl p-2 @md:p-3 border-2 transition-all flex items-center gap-2.5 @md:gap-3 ${
          speakingTarget === 'prompt'
            ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]/50 ring-4 ring-[var(--accent-amber)]/30'
            : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)]'
        }`}
      >
        {question.promptImageUrl && promptImgFloating && (
          <img
            src={question.promptImageUrl}
            alt="Hình minh họa câu hỏi"
            style={{
              left: `${promptImgPosX ?? 88}%`,
              top: `${promptImgPosY ?? 50}%`,
              width: promptImgWidthPx ? `${promptImgWidthPx}px` : undefined,
              height: promptImgPx ? `${promptImgPx}px` : '68px',
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute z-0 rounded-xl object-contain"
          />
        )}

        <button
          type="button"
          onClick={speakPromptOnly}
          aria-label="Nghe lại câu hỏi"
          className="relative z-10 btn-tactile inline-flex h-10 w-10 @md:h-11 @md:w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-white"
        >
          <Volume2 className="h-5 w-5 shrink-0" />
        </button>

        <h2
          id="quiz-question-title"
          className={`relative z-10 flex-1 min-w-0 font-bold leading-snug break-anywhere text-[var(--text-primary)] ${promptSizeClass}`}
        >
          <RichTextView text={question.promptText} spans={question.metadata?.promptTextSpans} />
        </h2>

        {question.promptImageUrl && !promptImgFloating && (
          <img
            src={question.promptImageUrl}
            alt="Hình minh họa câu hỏi"
            style={{
              width: promptImgWidthPx ? `${promptImgWidthPx}px` : undefined,
              height: promptImgPx ? `${promptImgPx}px` : undefined,
            }}
            className={`relative z-0 ${promptImgPx ? '' : PROMPT_IMAGE_SIZE_CLASSES[promptImgScale]} ${
              promptImgWidthPx ? '' : 'w-auto max-w-[32%]'
            } shrink-0 rounded-xl border border-[var(--border-subtle)] bg-white/90 p-1 object-contain`}
          />
        )}
      </div>

      {/* 3 Thẻ đáp án gọn trong 1 khung hình: hàng ngang trên Mobile, 3 cột cân đối trên Desktop */}
      <div className="grid grid-cols-1 @md:grid-cols-3 gap-2 @md:gap-2.5 mb-2">
        {question.options.map((opt) => {
          const isPicked = selectedKey === opt.key;
          const isCorrectPicked = isPicked && status === 'correct';
          const isWrongPicked = isPicked && status === 'wrong';
          const isSpeaking = speakingTarget === opt.key;
          const shape = OPTION_SHAPES[opt.key];
          const ShapeIcon = shape.Icon;
          const visual = resolveOptionVisual(opt.text, opt.key);
          const VisualIcon = visual.Icon;
          const optImgScale = opt.imageSize ?? 'md';
          const optTextClass = opt.textScale
            ? OPTION_TEXT_OVERRIDE_CLASSES[opt.textScale]
            : optionSizeClass;
          const optImgFloating =
            (opt.imagePosX !== null && opt.imagePosX !== undefined) ||
            (opt.imagePosY !== null && opt.imagePosY !== undefined);

          let stateClass = 'card-tactile card-tactile-interactive';
          if (isCorrectPicked) {
            stateClass =
              'border-2 border-[var(--primary)] bg-[var(--status-success-soft)] shadow-[0_3px_0_var(--primary)]';
          } else if (isWrongPicked) {
            stateClass =
              'border-2 border-[var(--accent-coral)] bg-[var(--status-danger-soft)] animate-shake-gentle';
          } else if (isSpeaking) {
            stateClass =
              'border-2 border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]/45 ring-4 ring-[var(--accent-amber)]/35 scale-[1.01]';
          }

          return (
            <div
              key={opt.key}
              onMouseEnter={() => handleOptionHover(opt.key, opt.text, opt.audioUrl)}
              className={`relative overflow-hidden rounded-2xl @md:rounded-3xl transition-all flex items-center @md:block ${stateClass}`}
            >
              {opt.imageUrl && optImgFloating && (
                <img
                  src={opt.imageUrl}
                  alt={opt.text}
                  style={{
                    left: `${opt.imagePosX ?? 50}%`,
                    top: `${opt.imagePosY ?? 42}%`,
                    width: opt.imageWidthPx ? `${opt.imageWidthPx}px` : undefined,
                    height: opt.imageHeightPx ? `${opt.imageHeightPx}px` : '64px',
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="pointer-events-none absolute z-0 rounded-xl object-contain"
                />
              )}

              <button
                type="button"
                disabled={submitting || status === 'correct'}
                onClick={() => void handleChoose(opt.key)}
                aria-label={`Chọn đáp án ${opt.key}: ${opt.text}`}
                className="relative z-10 flex flex-1 min-w-0 @md:w-full @md:h-full min-h-14 @md:min-h-32 flex-row @md:flex-col items-center justify-start @md:justify-between gap-2 rounded-2xl @md:rounded-3xl p-2 @md:p-3 text-left @md:text-center focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
              >
                <div className="flex items-center gap-2 @md:flex-col @md:w-full shrink-0">
                  <span
                    className={`inline-flex h-7 w-7 @md:h-8 @md:w-8 shrink-0 items-center justify-center rounded-full @md:self-start ${shape.bg} ${shape.color}`}
                    aria-hidden="true"
                  >
                    <ShapeIcon className="h-3.5 w-3.5 @md:h-4 @md:w-4 fill-current" />
                  </span>

                  {opt.imageUrl ? (
                    optImgFloating ? (
                      <span className="hidden @md:block h-12" aria-hidden="true" />
                    ) : (
                      <img
                        src={opt.imageUrl}
                        alt={opt.text}
                        style={{
                          width: opt.imageWidthPx ? `${opt.imageWidthPx}px` : undefined,
                          height: opt.imageHeightPx ? `${opt.imageHeightPx}px` : undefined,
                        }}
                        className={`${
                          opt.imageHeightPx || opt.imageWidthPx
                            ? ''
                            : OPTION_IMAGE_SIZE_CLASSES[optImgScale]
                        } ${opt.imageWidthPx ? '' : 'w-auto'} max-w-full rounded-xl object-contain mx-auto`}
                      />
                    )
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-9 w-9 @md:h-11 @md:w-11 shrink-0 items-center justify-center rounded-xl @md:rounded-2xl ${visual.bgClass} ${visual.iconClass}`}
                    >
                      <VisualIcon className="h-5 w-5 @md:h-6 @md:w-6" />
                    </span>
                  )}
                </div>

                <span
                  className={`relative z-10 font-bold leading-snug break-anywhere min-w-0 text-[var(--text-primary)] ${optTextClass}`}
                >
                  <RichTextView text={opt.text} spans={opt.textSpans} />
                </span>
              </button>

              <button
                type="button"
                aria-label={`Nghe đáp án ${opt.key}`}
                onClick={(e) => {
                  e.stopPropagation();
                  pointerArmedRef.current = true;
                  speakSingleOption(opt.key, opt.text, opt.audioUrl);
                }}
                className="relative z-20 mr-2 @md:mr-0 @md:absolute @md:right-2 @md:top-2 inline-flex h-9 w-9 @md:h-10 @md:w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber)] text-white shadow-md hover:opacity-95 active:scale-95"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-[var(--status-danger-soft)] px-3 py-2 text-xs @md:text-sm font-bold text-[var(--status-danger)]">
          {errorMsg}
        </div>
      )}

      {status === 'wrong' && (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-amber-soft)] border-2 border-[var(--accent-amber)] px-3 py-2 text-[var(--text-primary)] font-extrabold text-xs @md:text-sm">
          <RotateCcw className="h-4 w-4 text-[var(--accent-amber)] shrink-0" />
          <span>{feedback || 'Ôi, chưa đúng rồi! Bé chọn lại nhé!'}</span>
        </div>
      )}

      {status === 'correct' && (
        <div className="flex flex-col @md:flex-row items-center justify-between gap-2 rounded-2xl bg-[var(--status-success-soft)] border-2 border-[var(--primary)] px-3.5 py-2">
          <div className="flex items-center gap-2 text-[var(--primary)] font-extrabold text-xs @md:text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{feedback || 'Đúng rồi! Bé giỏi quá!'}</span>
          </div>
          <button
            type="button"
            onClick={onSolvedContinue}
            className="btn-tactile inline-flex min-h-10 w-full @md:w-auto items-center justify-center gap-1.5 rounded-full bg-[var(--primary)] px-5 py-1.5 text-xs @md:text-sm font-extrabold text-white shrink-0"
          >
            <span>Tiếp tục</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return cardNode;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-question-title"
    >
      {cardNode}
    </div>
  );
}
