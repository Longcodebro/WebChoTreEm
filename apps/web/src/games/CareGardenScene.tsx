import { buildCareStageGroups } from '@webchotreem/shared-types';
import {
  Apple,
  ArrowLeft,
  Check,
  Droplets,
  Flower2,
  Leaf,
  Lock,
  RotateCcw,
  Sparkles,
  Sprout,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio-manager';
import { SYSTEM_AUDIO } from '../core/system-audio';
import type { GameSceneProps } from '../engine/game-types';

type ToolId = 'seed' | 'water' | 'fertilizer' | 'harvest';

export function CareGardenScene({
  childDisplayName,
  questions,
  solvedIds,
  lastCelebrationTick,
  muted,
  onToggleMute,
  onRestart,
  onBack,
  onSelectQuestion,
}: GameSceneProps) {
  const stages = useMemo(() => buildCareStageGroups(questions.length), [questions.length]);
  const [celebratingTool, setCelebratingTool] = useState<ToolId | null>(null);
  const lastToolUsedRef = useRef<ToolId>('seed');

  const solvedCount = solvedIds.size;
  const stage1Total = stages[0]?.questionIndices.length ?? 10;
  const stage2Total = stages[1]?.questionIndices.length ?? 10;
  const stage3Total = stages[2]?.questionIndices.length ?? 10;

  const currentStage: 1 | 2 | 3 =
    solvedCount < stage1Total ? 1 : solvedCount < stage1Total + stage2Total ? 2 : 3;

  const nextQuestion = useMemo(
    () => questions.find((q) => !solvedIds.has(q.id)) ?? null,
    [questions, solvedIds],
  );

  // Nhu cầu thực tế của cây (ở Chặng 2 luân phiên tưới nước và bón phân)
  const expectedTool: ToolId =
    currentStage === 1
      ? 'seed'
      : currentStage === 3
        ? 'harvest'
        : solvedCount % 2 === 0
          ? 'water'
          : 'fertilizer';

  const voiceCue = !nextQuestion
    ? `Chúc mừng ${childDisplayName}! Cây đã lớn và sai trĩu quả rồi!`
    : expectedTool === 'seed'
      ? 'Bé bấm vào hình mầm cây đang phát sáng để gieo hạt nhé!'
      : expectedTool === 'water'
        ? 'Cây khát nước rồi! Bé bấm vào bình tưới nước đang phát sáng nhé!'
        : expectedTool === 'fertilizer'
          ? 'Bé bấm vào hình chiếc lá đang phát sáng để bón phân cho cây nhé!'
          : 'Quả chín rồi! Bé bấm vào quả táo đang phát sáng để thu hoạch nhé!';

  const NeedIcon =
    expectedTool === 'seed'
      ? Sprout
      : expectedTool === 'water'
        ? Droplets
        : expectedTool === 'fertilizer'
          ? Leaf
          : Apple;

  // Chạy hiệu ứng đúng với dụng cụ bé vừa dùng (gieo hạt / tưới nước / bón phân / hái quả)
  useEffect(() => {
    if (lastCelebrationTick <= 0) return;
    setCelebratingTool(lastToolUsedRef.current);
    audioManager.playWater();
    const timer = window.setTimeout(() => setCelebratingTool(null), 1600);
    return () => window.clearTimeout(timer);
  }, [lastCelebrationTick]);

  const treeSprite =
    currentStage === 1
      ? '/assets/games/sprite-tree-1.png'
      : currentStage === 2
        ? '/assets/games/sprite-tree-2.png'
        : '/assets/games/sprite-tree-3.png';

  const handleSelectTool = (toolId: ToolId) => {
    if (!nextQuestion) return;
    if (toolId !== expectedTool) {
      audioManager.playWrong();
      audioManager.speak(voiceCue);
      return;
    }
    lastToolUsedRef.current = toolId;
    audioManager.playPop();
    onSelectQuestion(nextQuestion);
  };

  const s1Done = Math.min(solvedCount, stage1Total);
  const stageSolved =
    currentStage === 1
      ? s1Done
      : currentStage === 2
        ? Math.min(solvedCount - stage1Total, stage2Total)
        : Math.min(solvedCount - stage1Total - stage2Total, stage3Total);
  const stageGoal =
    currentStage === 1 ? stage1Total : currentStage === 2 ? stage2Total : stage3Total;
  const stageRatio = stageSolved / Math.max(1, stageGoal);
  // Cây lớn dần nhẹ theo từng câu đúng (0.85 -> 1.12) để trẻ thấy tiến bộ rõ sau MỖI câu hỏi
  const growthScale = 0.85 + stageRatio * 0.27;
  const bloomCount = Math.min(5, Math.round(stageRatio * 5));
  const progressPct = Math.min(
    100,
    Math.round((solvedCount / Math.max(1, questions.length)) * 100),
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col">
      {/* Thanh HUD 3 biểu tượng giai đoạn sinh trưởng + nút >= 48px */}
      <header className="sticky top-0 z-20 bg-[var(--surface-card)]/95 backdrop-blur border-b-2 border-[var(--border-subtle)] px-3 sm:px-6 py-2.5">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại chọn trò chơi"
            className="inline-flex h-12 w-12 sm:w-auto sm:px-4 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline">Vườn</span>
          </button>

          {/* 3 huy hiệu giai đoạn sinh trưởng thuần hình ảnh */}
          <div className="flex items-center gap-2 sm:gap-3" aria-label="Tiến trình lớn lên của cây">
            {[
              { stage: 1 as const, label: 'Gieo hạt', Icon: Sprout, done: currentStage > 1 },
              { stage: 2 as const, label: 'Tưới cây', Icon: Droplets, done: currentStage > 2 },
              { stage: 3 as const, label: 'Hái quả', Icon: Apple, done: !nextQuestion },
            ].map(({ stage, label, Icon, done }, idx) => {
              const active = currentStage === stage;
              return (
                <div key={stage} className="flex items-center gap-2">
                  <span
                    title={label}
                    aria-label={label}
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-full border-2 transition-all ${
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-white scale-110 shadow-sm'
                        : done
                          ? 'border-[var(--primary)] bg-[var(--status-success-soft)] text-[var(--primary)]'
                          : 'border-[var(--border-subtle)] bg-white text-[var(--text-muted)]'
                    }`}
                  >
                    {done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  </span>
                  {idx < 2 && (
                    <span className="h-1 w-5 sm:w-8 rounded-full bg-[var(--border-subtle)]" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div
              className="hidden md:flex items-center gap-2 rounded-full border-2 border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-3 py-1.5"
              aria-label={`Đã chăm sóc ${solvedCount} trên ${questions.length} lượt`}
            >
              <Sun className="h-5 w-5 text-[var(--accent-amber)] shrink-0" />
              <div className="h-2.5 w-24 overflow-hidden rounded-full bg-white/80">
                <div
                  className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {onRestart && solvedCount > 0 && (
              <button
                type="button"
                onClick={onRestart}
                aria-label="Chơi lại từ đầu"
                title="Chơi lại từ đầu"
                className="inline-flex h-12 w-12 sm:w-auto sm:px-3.5 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
              >
                <RotateCcw className="h-5 w-5 text-[var(--primary)]" />
                <span className="hidden lg:inline">Chơi lại</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-[var(--border-subtle)] bg-white"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-4 flex flex-col gap-3">
        {/* Sân khấu Khu vườn vẽ tay vừa gọn màn hình 1440x900 để 4 nút dụng cụ luôn hiển thị trọn trên fold */}
        <section
          aria-label="Sân khấu Vườn chăm sóc"
          className="relative overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] min-h-[350px] sm:min-h-[400px] flex flex-col justify-between p-4 sm:p-6 shadow-sm"
          style={{
            backgroundImage: 'url(/assets/games/game3-care-garden-bg.webp)',
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
          }}
        >
          {/* Hàng trên: 5 nụ hoa tiến độ chặng + Bong bóng nhu cầu loa đọc */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-1.5 rounded-full bg-white/95 border-2 border-[var(--border-subtle)] px-3.5 py-2 shadow-sm"
              aria-label="Nụ hoa tiến độ chặng hiện tại"
            >
              {[0, 1, 2, 3, 4].map((idx) => {
                const bloomed = idx < bloomCount || (idx === 0 && stageSolved > 0);
                return (
                  <Flower2
                    key={idx}
                    className={`h-5 w-5 transition-all ${
                      bloomed ? 'text-rose-500 scale-110' : 'text-slate-400'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => audioManager.speak(voiceCue, !nextQuestion ? SYSTEM_AUDIO.careDone : null)}
              aria-label="Nghe cây đang cần gì"
              className="inline-flex min-h-14 items-center gap-3 rounded-full bg-white/95 border-2 border-[var(--primary)] px-4 py-2 shadow-lg hover:scale-105 transition-transform"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--status-success-soft)] text-[var(--primary)]">
                {nextQuestion ? <NeedIcon className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
              </span>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-amber)] text-white">
                <Volume2 className="h-5 w-5" />
              </span>
            </button>
          </div>

          {/* Cây lớn dần giữa luống đất + Hiệu ứng chúc mừng khớp đúng dụng cụ */}
          <div className="relative z-10 flex flex-col items-center justify-end pt-6 pb-2">
            <div className="relative flex items-end justify-center">
              {celebratingTool === 'water' && (
                <div className="pointer-events-none absolute -right-24 -top-12 sm:-right-32 sm:-top-14 z-20 flex flex-col items-center">
                  <img
                    src="/assets/games/sprite-watering-can.png"
                    alt="Bình tưới đang tưới nước"
                    className="h-24 sm:h-32 w-auto object-contain -rotate-18 drop-shadow-lg"
                  />
                  <div className="flex gap-2 -mt-4 -ml-14">
                    <span className="h-3 w-3 rounded-full bg-sky-400 animate-water-fall" />
                    <span
                      className="h-2.5 w-2.5 rounded-full bg-sky-300 animate-water-fall"
                      style={{ animationDelay: '0.2s' }}
                    />
                    <span
                      className="h-3 w-3 rounded-full bg-sky-500 animate-water-fall"
                      style={{ animationDelay: '0.4s' }}
                    />
                  </div>
                </div>
              )}

              {celebratingTool && celebratingTool !== 'water' && (
                <div className="pointer-events-none absolute -top-12 z-20 flex items-center gap-3">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 border-2 border-[var(--accent-amber)] text-[var(--accent-amber)] shadow-md animate-bounce"
                      style={{ animationDelay: `${i * 0.12}s` }}
                    >
                      {celebratingTool === 'seed' ? (
                        <Sprout className="h-5 w-5 text-[var(--primary)]" />
                      ) : celebratingTool === 'fertilizer' ? (
                        <Leaf className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Apple className="h-5 w-5 text-rose-500" />
                      )}
                    </span>
                  ))}
                </div>
              )}

              <img
                src={treeSprite}
                alt={`Cây ở chặng ${currentStage}`}
                style={{ transform: `scale(${growthScale})`, transformOrigin: 'bottom center' }}
                className={`object-contain drop-shadow-xl transition-all duration-500 select-none ${
                  currentStage === 1
                    ? 'h-28 sm:h-36'
                    : currentStage === 2
                      ? 'h-52 sm:h-68'
                      : 'h-60 sm:h-80'
                }`}
              />
            </div>
          </div>
        </section>

        {/* Khay 4 Dụng cụ lớn bằng biểu tượng */}
        <section
          aria-label="Khay dụng cụ làm vườn"
          className="card-tactile rounded-3xl p-3.5 sm:p-5 bg-[var(--surface-hero)]/70"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                id: 'seed' as ToolId,
                label: 'Gieo hạt',
                Icon: Sprout,
                locked: false,
                completed: s1Done >= stage1Total,
              },
              {
                id: 'water' as ToolId,
                label: 'Tưới nước',
                Icon: Droplets,
                locked: currentStage < 2,
                completed: currentStage > 2,
              },
              {
                id: 'fertilizer' as ToolId,
                label: 'Bón phân',
                Icon: Leaf,
                locked: currentStage < 2,
                completed: currentStage > 2,
              },
              {
                id: 'harvest' as ToolId,
                label: 'Hái quả',
                Icon: Apple,
                locked: currentStage < 3,
                completed: !nextQuestion,
              },
            ].map(({ id, label, Icon, locked, completed }) => {
              const isExpected = Boolean(nextQuestion) && expectedTool === id;

              return (
                <button
                  key={id}
                  type="button"
                  disabled={locked || !nextQuestion}
                  onClick={() => handleSelectTool(id)}
                  className={`relative flex flex-col sm:flex-row items-center justify-center gap-2.5 rounded-2xl border-2 p-4 min-h-20 transition-all ${
                    isExpected
                      ? 'btn-tactile border-[var(--primary)] bg-[var(--primary)] text-white ring-4 ring-amber-300/80'
                      : completed
                        ? 'border-[var(--primary)]/50 bg-[var(--status-success-soft)] text-[var(--primary)]'
                        : locked
                          ? 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-muted)] cursor-not-allowed opacity-65'
                          : 'border-[var(--border-subtle)] bg-white text-[var(--text-primary)] hover:border-[var(--primary)]'
                  }`}
                >
                  {isExpected && (
                    <span className="absolute -top-2.5 right-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-amber)] text-white shadow">
                      <Sparkles className="h-4 w-4" />
                    </span>
                  )}
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      isExpected ? 'bg-white/20 text-white' : 'bg-white/90'
                    }`}
                  >
                    {locked ? <Lock className="h-6 w-6" /> : <Icon className="h-7 w-7" />}
                  </div>
                  <span className="font-extrabold text-base">{label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
