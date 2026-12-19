import type { AnswerKey } from '@webchotreem/shared-types';
import { Award, Clock, RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../core/api';
import { audioManager } from '../core/audio-manager';
import { telemetryQueue } from '../core/telemetry-queue';
import type { AttemptResult, PlayQuestion } from '../engine/game-types';
import { QuizModal } from '../engine/QuizModal';
import { resolveGameScene } from '../games/GameRegistry';

interface StartSessionResponse {
  child?: {
    displayName: string;
    ageGroup?: string;
  };
  session: {
    id: string;
    status: 'IN_PROGRESS' | 'COMPLETED';
    totalQuestions: number;
    answeredCount: number;
    firstTryCorrectCount: number;
    answeredQuestionIds: string[];
  };
  game: {
    id: string;
    key: string;
    name: string;
  };
  assignment?: {
    id: string;
    customTitle: string | null;
    customCoverUrl: string | null;
    timeLimitSeconds: number | null;
  };
  packTitle: string;
  questions: PlayQuestion[];
}

function detectDeviceType(): 'DESKTOP' | 'TABLET' | 'MOBILE' {
  if (typeof window === 'undefined') return 'DESKTOP';
  if (window.innerWidth < 640) return 'MOBILE';
  if (window.innerWidth < 1024) return 'TABLET';
  return 'DESKTOP';
}

export function GamePlayPage() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [data, setData] = useState<StartSessionResponse | null>(null);
  const [solvedIds, setSolvedIds] = useState<Set<string>>(new Set());
  const [activeQuestion, setActiveQuestion] = useState<PlayQuestion | null>(null);
  const [celebrationTick, setCelebrationTick] = useState(0);
  const [muted, setMuted] = useState(audioManager.isMuted());
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const shouldRestartOnMount = searchParams.get('restart') === '1';

  const loadSession = useCallback(
    async (forceRestart = false) => {
      if (!assignmentId) return;
      setLoading(true);
      setError(null);
      setActiveQuestion(null);
      try {
        const res = await apiRequest<StartSessionResponse>('/play/sessions/start', {
          method: 'POST',
          body: JSON.stringify({
            assignmentId,
            deviceType: detectDeviceType(),
            ...(forceRestart ? { forceRestart: true } : {}),
          }),
        });
        setData(res);
        setSolvedIds(new Set(res.session.answeredQuestionIds));
        setTimeUp(false);
        setRemainingSeconds(res.assignment?.timeLimitSeconds ?? null);
        if (forceRestart) {
          // Xóa ?restart=1 khỏi URL để nếu trẻ tải lại trang giữa chừng thì tiếp tục phiên mới thay vì reset lại
          navigate(`/play/game/${assignmentId}`, { replace: true });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không tải được màn chơi.');
      } finally {
        setLoading(false);
      }
    },
    [assignmentId, navigate],
  );

  useEffect(() => {
    const syncQueuedAttempts = async () => {
      await telemetryQueue.flush(async (item) => {
        await apiRequest(`/play/sessions/${item.sessionId}/attempts`, {
          method: 'POST',
          body: JSON.stringify({
            clientAttemptId: item.clientAttemptId,
            questionId: item.questionId,
            selectedKey: item.selectedKey,
            responseTimeMs: item.responseTimeMs,
          }),
        });
      });
    };

    void syncQueuedAttempts().then(() => loadSession(shouldRestartOnMount));
    window.addEventListener('online', syncQueuedAttempts);
    return () => window.removeEventListener('online', syncQueuedAttempts);
  }, [loadSession, shouldRestartOnMount]);

  const handleSubmitAnswer = async (
    questionId: string,
    selectedKey: AnswerKey,
    responseTimeMs: number,
  ): Promise<AttemptResult> => {
    if (!data) throw new Error('Phiên chơi chưa sẵn sàng.');
    const clientAttemptId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    try {
      const res = await apiRequest<AttemptResult>(`/play/sessions/${data.session.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({
          clientAttemptId,
          questionId,
          selectedKey,
          responseTimeMs,
        }),
      });

      if (res.isCorrect) {
        setSolvedIds((prev) => new Set(prev).add(questionId));
      }
      return res;
    } catch (err) {
      // Nếu mất mạng hoặc lỗi kết nối, lưu vào hàng đợi localStorage (idempotent) và hiển thị thông báo tiếng Việt nhẹ nhàng
      const isNetworkErr =
        (typeof navigator !== 'undefined' && !navigator.onLine) || err instanceof TypeError;
      if (isNetworkErr) {
        telemetryQueue.enqueue({
          sessionId: data.session.id,
          clientAttemptId,
          questionId,
          selectedKey,
          responseTimeMs,
        });
        throw new Error(
          'Mạng đang tạm chập chờn, hệ thống đã lưu tạm câu trả lời. Bé chờ vài giây rồi chạm lại nhé!',
        );
      }
      throw err;
    }
  };

  const allCompleted = Boolean(
    data && data.questions.length > 0 && solvedIds.size >= data.questions.length,
  );

  // Đếm ngược thời gian cho các trò chơi thi đấu ngắn cuối buổi học
  useEffect(() => {
    if (remainingSeconds === null || timeUp || allCompleted) return;
    if (remainingSeconds <= 0) {
      setTimeUp(true);
      setActiveQuestion(null);
      audioManager.playCorrect();
      audioManager.speak('Hết giờ thi đấu rồi! Bé đã làm rất xuất sắc!');
      return;
    }
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(id);
  }, [allCompleted, remainingSeconds, timeUp]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center p-6 gap-4">
        <div className="h-14 w-14 rounded-full border-4 border-[var(--border-subtle)] border-t-[var(--primary)] animate-spin" />
        <p className="text-base font-bold text-[var(--text-secondary)]">
          Đang mở khu vườn cho bé...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <div className="card-tactile max-w-md w-full rounded-3xl p-8 text-center space-y-4">
          <p className="text-base font-bold text-[var(--status-danger)]">
            {error || 'Không tìm thấy trò chơi.'}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/play')}
              className="min-h-12 rounded-full border-2 border-[var(--border-subtle)] px-5 font-bold"
            >
              Về chọn trò chơi
            </button>
            <button
              type="button"
              onClick={() => void loadSession()}
              className="btn-tactile inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--primary)] px-6 font-bold text-white"
            >
              <RefreshCw className="h-4 w-4" />
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (data.questions.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <div className="card-tactile max-w-md w-full rounded-3xl p-8 text-center space-y-4">
          <p className="text-lg font-extrabold text-[var(--text-primary)]">
            Cô giáo đang chuẩn bị câu hỏi cho khu vườn này!
          </p>
          <p className="text-sm font-semibold text-[var(--text-secondary)]">
            Bé quay lại chọn khu vườn khác hoặc chờ cô nạp xong bài giảng nhé.
          </p>
          <button
            type="button"
            onClick={() => navigate('/play')}
            className="btn-tactile inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--primary)] px-6 font-extrabold text-white"
          >
            Về chọn trò chơi
          </button>
        </div>
      </div>
    );
  }

  const SceneComponent = resolveGameScene(data.game.key);
  const childName = data.child?.displayName || 'Bé';
  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <>
      {remainingSeconds !== null && !allCompleted && !timeUp && (
        <div
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-extrabold shadow-lg ${
            remainingSeconds <= 15
              ? 'border-[var(--accent-coral)] bg-[var(--status-danger-soft)] text-[var(--status-danger)] animate-pulse'
              : 'border-[var(--accent-amber)] bg-white/95 text-amber-900'
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" />
          <span>{formatTime(remainingSeconds)}</span>
        </div>
      )}

      <SceneComponent
        gameName={data.game.name}
        childDisplayName={childName}
        questions={data.questions}
        solvedIds={solvedIds}
        lastCelebrationTick={celebrationTick}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          audioManager.setMuted(next);
          setMuted(next);
        }}
        onRestart={() => void loadSession(true)}
        onBack={() => navigate('/play')}
        onSelectQuestion={(q) => {
          if (!timeUp) setActiveQuestion(q);
        }}
      />

      {activeQuestion && !timeUp && (
        <QuizModal
          gameName={data.game.name}
          question={activeQuestion}
          totalQuestions={data.questions.length}
          solvedCount={solvedIds.size}
          onSubmitAnswer={handleSubmitAnswer}
          onSolvedContinue={() => {
            setActiveQuestion(null);
            setCelebrationTick((t) => t + 1);
          }}
          onClose={() => setActiveQuestion(null)}
        />
      )}

      {/* Bảng kết thúc khi hết giờ thi đấu ngắn */}
      {timeUp && !allCompleted && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-[var(--primary)] p-6 shadow-2xl text-center space-y-4">
            <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Trophy className="h-9 w-9" />
            </span>
            <h2 className="text-2xl font-extrabold text-[var(--primary)]">Hết giờ thi đấu rồi!</h2>
            <p className="text-base font-bold text-[var(--text-secondary)]">
              {childName} đã chinh phục được {solvedIds.size} ngôi sao. Thành tích của bé đã được
              gửi lên bảng khen thưởng của cô giáo!
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => void loadSession(true)}
                className="inline-flex flex-1 min-h-13 items-center justify-center gap-2 rounded-full border-2 border-[var(--primary)] bg-white text-base font-extrabold text-[var(--primary)] hover:bg-[var(--status-success-soft)]"
              >
                <RotateCcw className="h-5 w-5" />
                Chơi lại
              </button>
              <button
                type="button"
                onClick={() => navigate('/play')}
                className="btn-tactile flex-1 min-h-13 rounded-full bg-[var(--primary)] text-base font-extrabold text-white"
              >
                Về chọn trò chơi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bảng chúc mừng khi hoàn thành đủ bộ câu hỏi */}
      {allCompleted && !activeQuestion && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-xl rounded-3xl bg-white border-2 border-[var(--primary)] p-5 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Award className="h-7 w-7" />
            </span>
            <div>
              <p className="text-base font-extrabold text-[var(--primary)]">
                Chúc mừng {childName} đã hoàn thành khu vườn!
              </p>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Bé đã xuất sắc thắp sáng tất cả ngôi sao!
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => void loadSession(true)}
              className="inline-flex flex-1 sm:flex-none min-h-12 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--primary)] bg-white px-4 py-2.5 text-sm font-extrabold text-[var(--primary)] hover:bg-[var(--status-success-soft)]"
            >
              <RotateCcw className="h-4 w-4" />
              Chơi lại
            </button>
            <button
              type="button"
              onClick={() => navigate('/play')}
              className="btn-tactile flex-1 sm:flex-none min-h-12 rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-extrabold text-white"
            >
              Chọn trò khác
            </button>
          </div>
        </div>
      )}
    </>
  );
}
