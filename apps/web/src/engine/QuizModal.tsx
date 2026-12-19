import type { AnswerKey } from '@webchotreem/shared-types';
import { ArrowRight, CheckCircle2, Circle, Heart, RotateCcw, Star, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audioManager } from '../core/audio-manager';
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
  onSubmitAnswer: (
    questionId: string,
    selectedKey: AnswerKey,
    responseTimeMs: number,
  ) => Promise<AttemptResult>;
  onSolvedContinue: () => void;
  onClose: () => void;
}

const OPTION_SHAPES: Record<AnswerKey, { bg: string; color: string; Icon: typeof Circle }> = {
  A: { bg: 'bg-sky-100', color: 'text-sky-600', Icon: Circle },
  B: { bg: 'bg-amber-100', color: 'text-amber-600', Icon: Star },
  C: { bg: 'bg-emerald-100', color: 'text-emerald-600', Icon: Heart },
};

export function QuizModal({
  gameName,
  question,
  totalQuestions,
  solvedCount,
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

  const speakSingleOption = useCallback((optKey: AnswerKey, optText: string) => {
    setSpeakingTarget(optKey);
    audioManager.speakSequence(
      [
        {
          text: optText,
          onStart: () => setSpeakingTarget(optKey),
          onEnd: () => setSpeakingTarget((cur) => (cur === optKey ? null : cur)),
        },
      ],
      () => setSpeakingTarget((cur) => (cur === optKey ? null : cur)),
    );
  }, []);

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

  const handleOptionHover = (optKey: AnswerKey, optText: string) => {
    if (!settings.hoverReadOptions || submitting || status === 'correct') return;
    if (!pointerArmedRef.current) return;
    speakSingleOption(optKey, optText);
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
        audioManager.speak(result.feedbackText);
      } else {
        setStatus('wrong');
        audioManager.playWrong();
        audioManager.speak(result.feedbackText);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chưa gửi được, bé thử lại nhé!');
    } finally {
      setSubmitting(false);
    }
  };

  const pct = Math.min(100, Math.round((solvedCount / Math.max(1, totalQuestions)) * 100));
  const promptSizeClass = getPromptTextSizeClass(settings.fontSizeScale);
  const optionSizeClass = getOptionTextSizeClass(settings.fontSizeScale);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-question-title"
      onMouseMove={() => {
        // Mở khóa rê chuột đọc đáp án ngay khi người dùng thực sự di chuyển chuột
        if (performance.now() - openedAtRef.current > 120) {
          pointerArmedRef.current = true;
        }
      }}
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--surface-card)] border-2 border-[var(--border-subtle)] p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--surface-subtle)] px-3.5 py-1 text-sm font-bold text-[var(--primary)]">
              {gameName}
            </span>
            <div className="h-3 flex-1 max-w-xs overflow-hidden rounded-full bg-amber-200/75 border border-amber-400/60">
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
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hộp câu hỏi: khi mở chỉ tự động đọc câu hỏi; bấm loa để nghe lại câu hỏi */}
        <div
          className={`mb-3.5 rounded-2xl p-3.5 sm:p-4 border-2 transition-all flex flex-col sm:flex-row items-start sm:items-center gap-3.5 ${
            speakingTarget === 'prompt'
              ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]/50 ring-4 ring-[var(--accent-amber)]/30'
              : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)]'
          }`}
        >
          <button
            type="button"
            onClick={speakPromptOnly}
            aria-label="Nghe lại câu hỏi"
            className="btn-tactile inline-flex h-14 px-4 sm:w-14 sm:px-0 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--primary)] text-white"
          >
            <Volume2 className="h-7 w-7 shrink-0" />
            <span className="sm:hidden text-sm font-extrabold">Nghe câu hỏi</span>
          </button>

          <h2
            id="quiz-question-title"
            className={`flex-1 min-w-0 font-bold leading-snug text-[var(--text-primary)] ${promptSizeClass}`}
          >
            {question.promptText}
          </h2>

          {question.promptImageUrl && (
            <img
              src={question.promptImageUrl}
              alt="Hình minh họa câu hỏi"
              className="max-h-28 sm:max-h-32 w-auto shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-white/90 p-1.5 object-contain self-center"
            />
          )}
        </div>

        {/* 3 Thẻ đáp án: trỏ chuột vào thẻ nào mới đọc đáp án của thẻ đó */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3.5">
          {question.options.map((opt) => {
            const isPicked = selectedKey === opt.key;
            const isCorrectPicked = isPicked && status === 'correct';
            const isWrongPicked = isPicked && status === 'wrong';
            const isSpeaking = speakingTarget === opt.key;
            const shape = OPTION_SHAPES[opt.key];
            const ShapeIcon = shape.Icon;
            const visual = resolveOptionVisual(opt.text, opt.key);
            const VisualIcon = visual.Icon;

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
                onMouseEnter={() => handleOptionHover(opt.key, opt.text)}
                className={`relative rounded-3xl transition-all ${stateClass}`}
              >
                <button
                  type="button"
                  aria-label={`Nghe đáp án ${opt.key}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    pointerArmedRef.current = true;
                    speakSingleOption(opt.key, opt.text);
                  }}
                  className="absolute right-3 top-3 z-10 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-amber)] text-white shadow-md hover:opacity-95 active:scale-95"
                >
                  <Volume2 className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  disabled={submitting || status === 'correct'}
                  onClick={() => void handleChoose(opt.key)}
                  aria-label={`Chọn đáp án ${opt.key}: ${opt.text}`}
                  className="flex w-full h-full min-h-32 sm:min-h-48 flex-col items-start sm:items-center justify-between gap-3 rounded-3xl p-4 pr-16 sm:pr-4 text-left sm:text-center focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
                >
                  <div className="flex items-center gap-3 sm:flex-col sm:w-full">
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:self-start ${shape.bg} ${shape.color}`}
                      aria-hidden="true"
                    >
                      <ShapeIcon className="h-5 w-5 fill-current" />
                    </span>

                    {opt.imageUrl ? (
                      <img
                        src={opt.imageUrl}
                        alt={opt.text}
                        className="h-20 sm:h-24 w-auto max-w-full rounded-xl object-contain mx-auto"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl ${visual.bgClass} ${visual.iconClass}`}
                      >
                        <VisualIcon className="h-8 w-8 sm:h-9 sm:w-9" />
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-bold leading-snug text-[var(--text-primary)] ${optionSizeClass}`}
                  >
                    {opt.text}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-2xl bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-bold text-[var(--status-danger)]">
            {errorMsg}
          </div>
        )}

        {status === 'wrong' && (
          <div className="flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent-amber-soft)] border-2 border-[var(--accent-amber)] px-4 py-3.5 text-[var(--text-primary)] font-extrabold text-base sm:text-lg">
            <RotateCcw className="h-6 w-6 text-[var(--accent-amber)] shrink-0" />
            <span>{feedback || 'Ôi, chưa đúng rồi! Bé chọn lại nhé!'}</span>
          </div>
        )}

        {status === 'correct' && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl bg-[var(--status-success-soft)] border-2 border-[var(--primary)] px-5 py-4">
            <div className="flex items-center gap-3 text-[var(--primary)] font-extrabold text-lg">
              <CheckCircle2 className="h-8 w-8 shrink-0" />
              <span>{feedback || 'Đúng rồi! Bé giỏi quá!'}</span>
            </div>
            <button
              type="button"
              onClick={onSolvedContinue}
              className="btn-tactile inline-flex min-h-14 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-8 py-2.5 text-base font-extrabold text-white"
            >
              <span>Tiếp tục</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
