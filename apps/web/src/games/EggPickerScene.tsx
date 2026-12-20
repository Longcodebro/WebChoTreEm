import { buildEggLevelGroups } from '@webchotreem/shared-types';
import {
  ArrowLeft,
  Bike,
  Blocks,
  Castle,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Footprints,
  GripHorizontal,
  Music,
  Palette,
  Rocket,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Tent,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio-manager';
import { SYSTEM_AUDIO } from '../core/system-audio';
import type { GameSceneProps } from '../engine/game-types';

const PLAYGROUND_TOYS = [
  { name: 'Cầu trượt', Icon: Rocket },
  { name: 'Xích đu', Icon: Sun },
  { name: 'Bập bênh', Icon: Sparkles },
  { name: 'Bể cát', Icon: Castle },
  { name: 'Vòng nhảy', Icon: CircleDot },
  { name: 'Bộ xếp hình', Icon: Blocks },
  { name: 'Nhà banh', Icon: Tent },
  { name: 'Xe chòi chân', Icon: Bike },
  { name: 'Thú nhún', Icon: Footprints },
  { name: 'Sân khấu hát', Icon: Music },
  { name: 'Góc vẽ', Icon: Palette },
];

const ANIMAL_META = {
  chicken: {
    label: 'Gà mái',
    sprite: '/assets/games/sprite-hen.png',
    eggSprite: '/assets/games/sprite-egg-chicken.png',
  },
  duck: {
    label: 'Vịt mẹ',
    sprite: '/assets/games/sprite-duck.png',
    eggSprite: '/assets/games/sprite-egg-duck.png',
  },
  ostrich: {
    label: 'Đà điểu',
    sprite: '/assets/games/sprite-ostrich.png',
    eggSprite: '/assets/games/sprite-egg-ostrich.png',
  },
};

export function EggPickerScene({
  questions,
  solvedIds,
  muted,
  onToggleMute,
  onRestart,
  onBack,
  onSelectQuestion,
}: GameSceneProps) {
  const levels = useMemo(() => buildEggLevelGroups(questions.length, 3), [questions.length]);

  const completedLevelsCount = useMemo(
    () =>
      levels.filter(
        (lv) =>
          lv.questionIndices.length > 0 &&
          lv.questionIndices.every((idx) => solvedIds.has(questions[idx]?.id ?? '')),
      ).length,
    [levels, questions, solvedIds],
  );

  const firstOpenLevelIdx = useMemo(() => {
    const idx = levels.findIndex((lv) =>
      lv.questionIndices.some((qIdx) => !solvedIds.has(questions[qIdx]?.id ?? '')),
    );
    return idx >= 0 ? idx : Math.max(0, levels.length - 1);
  }, [levels, questions, solvedIds]);

  const [selectedLevelIdx, setSelectedLevelIdx] = useState<number>(firstOpenLevelIdx);
  const [clawSlot, setClawSlot] = useState<number>(0);
  const [grabbing, setGrabbing] = useState<boolean>(false);
  const [draggingSlot, setDraggingSlot] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; slotIdx: number } | null>(null);
  const draggedRef = useRef<boolean>(false);

  const currentLevel = levels[selectedLevelIdx] ?? levels[0];
  const animalInfo = ANIMAL_META[currentLevel?.animalType ?? 'chicken'];
  const levelQuestions = useMemo(
    () => (currentLevel?.questionIndices ?? []).map((idx) => questions[idx]).filter(Boolean),
    [currentLevel, questions],
  );

  // Tự động đưa kẹp tới quả trứng chưa gắp đầu tiên trong màn, và tự sang màn mới khi gắp xong đủ 3 trứng
  useEffect(() => {
    if (levelQuestions.length === 0) return;
    const nextEggIdx = levelQuestions.findIndex((q) => !solvedIds.has(q.id));
    if (nextEggIdx >= 0) {
      setClawSlot(nextEggIdx);
      return;
    }
    if (firstOpenLevelIdx !== selectedLevelIdx && completedLevelsCount < levels.length) {
      const timer = window.setTimeout(() => {
        setSelectedLevelIdx(firstOpenLevelIdx);
        audioManager.speak(
          'Tuyệt vời quá! Bé mở khóa thêm đồ chơi mới và sang ổ trứng tiếp theo nhé!',
          SYSTEM_AUDIO.eggNextLevel,
        );
      }, 700);
      return () => window.clearTimeout(timer);
    }
  }, [
    completedLevelsCount,
    firstOpenLevelIdx,
    levelQuestions,
    levels.length,
    selectedLevelIdx,
    solvedIds,
  ]);

  const triggerGrabSlot = (slotIdx: number) => {
    const targetQ = levelQuestions[slotIdx];
    if (!targetQ || solvedIds.has(targetQ.id)) return;
    setClawSlot(slotIdx);
    setGrabbing(true);
    audioManager.playPop();
    window.setTimeout(() => {
      setGrabbing(false);
      onSelectQuestion(targetQ);
    }, 320);
  };

  // Đặt thanh ray căn chính xác theo 3 ô trứng (16.6%, 50%, 83.3%) nên không bao giờ bị lệch ở Mobile/Desktop
  const slotCount = Math.max(1, levelQuestions.length);
  const clampedSlot = Math.min(slotCount - 1, Math.max(0, clawSlot));
  const clawLeftPercent = ((clampedSlot + 0.5) / slotCount) * 100;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col">
      {/* Thanh HUD hình ảnh con vật + 3 hình quả trứng, tất cả nút >= 48px */}
      <header className="sticky top-0 z-20 bg-[var(--surface-card)]/95 backdrop-blur border-b-2 border-[var(--border-subtle)] px-3 sm:px-6 py-2.5">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại chọn trò chơi"
            className="inline-flex h-12 w-12 sm:w-auto sm:px-4 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline">Vườn</span>
          </button>

          {/* 3 nút chọn khu vực bằng hình vẽ thật của Gà / Vịt / Đà điểu */}
          <div className="flex items-center gap-2">
            {(
              [
                { key: 'chicken', target: 0 },
                { key: 'duck', target: Math.min(3, levels.length - 1) },
                { key: 'ostrich', target: Math.min(6, levels.length - 1) },
              ] as const
            ).map((tier) => {
              const meta = ANIMAL_META[tier.key];
              const active = currentLevel?.animalType === tier.key;
              return (
                <button
                  key={tier.key}
                  type="button"
                  onClick={() => {
                    setSelectedLevelIdx(tier.target);
                    audioManager.speak(meta.label);
                  }}
                  aria-label={meta.label}
                  className={`inline-flex h-12 items-center gap-2 rounded-full px-3 border-2 transition-all ${
                    active
                      ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-sm scale-105'
                      : 'bg-white border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                  }`}
                >
                  <img src={meta.sprite} alt={meta.label} className="h-8 w-8 object-contain" />
                  <span className="hidden sm:inline text-xs font-extrabold">{meta.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div
              className="inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-3 py-1"
              aria-label="Số trứng đã gắp trong màn"
            >
              {levelQuestions.map((q) => {
                const done = solvedIds.has(q.id);
                return (
                  <span
                    key={q.id}
                    className={`inline-flex h-7 w-6 items-center justify-center rounded-full border-2 ${
                      done
                        ? 'border-[var(--primary)] bg-white shadow-xs'
                        : 'border-amber-500/80 bg-white/85'
                    }`}
                  >
                    <img
                      src={animalInfo.eggSprite}
                      alt=""
                      className={`h-5 w-auto object-contain ${done ? '' : 'grayscale opacity-55'}`}
                    />
                  </span>
                );
              })}
            </div>

            {onRestart && solvedIds.size > 0 && (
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
        {/* Sân khấu Máy Gắp Trứng Nông Trại vừa gọn màn hình 1440x900 để cụm nút GẮP TRỨNG! luôn nằm trên fold */}
        <section
          aria-label="Sân khấu Máy Gắp Trứng"
          className="relative overflow-hidden rounded-3xl border-4 border-amber-700/75 min-h-[360px] sm:min-h-[410px] flex flex-col justify-end p-4 sm:p-6 shadow-md"
          style={{
            backgroundImage: 'url(/assets/games/game2-farmyard-bg.webp)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Tầng tương tác: Cột trái (Thanh ray + Kẹp + Con vật + Ổ 3 trứng căn thẳng trục) | Cột phải (Rổ mây) */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
            {/* Bên trái: Thanh ray căn đúng tâm 3 quả trứng trên mọi màn hình */}
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[290px] sm:max-w-[340px] flex flex-col items-center">
                {/* Thanh ray gỗ + Càng kẹp di chuyển chính xác phía trên 3 quả trứng */}
                <div className="relative h-28 sm:h-32 w-full mb-1">
                  <div className="absolute left-0 right-0 top-3 h-4 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border-2 border-amber-800 shadow" />
                  <div
                    className="absolute top-2 transition-all duration-300 ease-out flex flex-col items-center"
                    style={{ left: `${clawLeftPercent}%`, transform: 'translateX(-50%)' }}
                  >
                    <div className="h-6 w-10 rounded-lg bg-amber-500 border-2 border-amber-900 shadow flex items-center justify-center">
                      <GripHorizontal className="h-4 w-4 text-amber-950" />
                    </div>
                    <div
                      className="w-1.5 bg-amber-800 transition-all duration-300"
                      style={{ height: grabbing ? '72px' : '24px' }}
                    />
                    <img
                      src="/assets/games/sprite-tongs.png"
                      alt="Kẹp gắp trứng bằng gỗ"
                      className={`h-16 sm:h-20 w-auto object-contain drop-shadow-md transition-transform duration-300 ${
                        grabbing ? 'scale-95' : 'animate-gentle-sway'
                      }`}
                    />
                  </div>
                </div>

                {/* Con vật + Ổ 3 trứng chia 3 cột đều khớp 100% với trục kẹp */}
                <div className="relative w-full flex flex-col items-center">
                  <img
                    src={animalInfo.sprite}
                    alt={animalInfo.label}
                    className="h-24 sm:h-36 w-auto object-contain drop-shadow-lg animate-float-slow select-none -mb-5 z-10"
                  />

                  <div className="relative z-20 grid grid-cols-3 w-full items-end -mb-9">
                    {levelQuestions.map((q, slotIdx) => {
                      const isSolved = solvedIds.has(q.id);
                      const isTargeted = clampedSlot === slotIdx && !isSolved;
                      const isDragging = draggingSlot === slotIdx;

                      return (
                        <div key={q.id} className="flex justify-center">
                          <button
                            type="button"
                            onPointerDown={(e) => {
                              if (isSolved) return;
                              e.currentTarget.setPointerCapture?.(e.pointerId);
                              dragStartRef.current = { x: e.clientX, y: e.clientY, slotIdx };
                              draggedRef.current = false;
                              setDraggingSlot(slotIdx);
                              setDragOffset({ x: 0, y: 0 });
                            }}
                            onPointerMove={(e) => {
                              if (!dragStartRef.current || draggingSlot !== slotIdx) return;
                              const dx = e.clientX - dragStartRef.current.x;
                              const dy = e.clientY - dragStartRef.current.y;
                              if (Math.hypot(dx, dy) > 8) {
                                setDragOffset({
                                  x: Math.max(-80, Math.min(180, dx)),
                                  y: Math.max(-120, Math.min(60, dy)),
                                });
                              }
                            }}
                            onPointerUp={(e) => {
                              if (!dragStartRef.current || isSolved) return;
                              const dx = e.clientX - dragStartRef.current.x;
                              const dy = dragStartRef.current.y - e.clientY;
                              const movedSlot = dragStartRef.current.slotIdx;
                              dragStartRef.current = null;
                              setDraggingSlot(null);
                              setDragOffset({ x: 0, y: 0 });
                              if (dx > 36 || dy > 36) {
                                draggedRef.current = true;
                                triggerGrabSlot(movedSlot);
                              }
                            }}
                            onPointerCancel={() => {
                              dragStartRef.current = null;
                              setDraggingSlot(null);
                              setDragOffset({ x: 0, y: 0 });
                            }}
                            onClick={() => {
                              if (draggedRef.current) {
                                draggedRef.current = false;
                                return;
                              }
                              triggerGrabSlot(slotIdx);
                            }}
                            disabled={isSolved}
                            style={
                              isDragging
                                ? {
                                    transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(1.12)`,
                                    zIndex: 40,
                                  }
                                : undefined
                            }
                            className={`relative flex flex-col items-center rounded-full p-1.5 min-h-16 min-w-14 transition-transform touch-none ${
                              isSolved
                                ? 'opacity-25 scale-90 cursor-default'
                                : isTargeted
                                  ? '-translate-y-2 scale-110 ring-4 ring-amber-400 bg-amber-100/45 cursor-grab active:cursor-grabbing'
                                  : 'hover:-translate-y-1 cursor-grab active:cursor-grabbing'
                            }`}
                            aria-label={`Quả trứng số ${slotIdx + 1}`}
                          >
                            <img
                              src={animalInfo.eggSprite}
                              alt={`Trứng ${slotIdx + 1}`}
                              className="h-14 sm:h-20 w-auto object-contain drop-shadow-md pointer-events-none"
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <img
                    src="/assets/games/sprite-nest.png"
                    alt="Ổ rơm đựng trứng"
                    className="h-24 sm:h-32 w-auto object-contain drop-shadow-md select-none"
                  />
                </div>
              </div>
            </div>

            {/* Bên phải: Rổ mây với 3 bóng trứng mờ */}
            <div className="flex flex-col items-center">
              <div className="relative flex flex-col items-center">
                <div className="relative z-20 flex items-center gap-2 -mb-12">
                  {levelQuestions.map((q) => {
                    const placed = solvedIds.has(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`flex h-14 w-11 sm:h-16 sm:w-13 items-center justify-center rounded-full border-2 border-dashed transition-all ${
                          placed
                            ? 'border-[var(--primary)] bg-[var(--status-success-soft)]/95 shadow'
                            : 'border-white/90 bg-white/35 backdrop-blur-[1px]'
                        }`}
                      >
                        {placed ? (
                          <div className="relative flex items-center justify-center">
                            <img
                              src={animalInfo.eggSprite}
                              alt="Trứng đã vào rổ"
                              className="h-11 sm:h-13 w-auto object-contain"
                            />
                            <span className="absolute -right-1 -top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)] text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          </div>
                        ) : (
                          <Star className="h-4 w-4 text-white/75" />
                        )}
                      </div>
                    );
                  })}
                </div>
                <img
                  src="/assets/games/sprite-basket.png"
                  alt="Rổ mây đựng trứng"
                  className="h-28 sm:h-44 w-auto object-contain drop-shadow-lg select-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Thanh dưới: Nút bấm lớn không bị bóp méo trên Mobile + Bộ sưu tập đồ chơi */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 card-tactile rounded-3xl p-3 sm:p-4 flex items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setClawSlot((s) => Math.max(0, s - 1))}
              aria-label="Di chuyển kẹp sang trái"
              className="inline-flex h-14 w-13 sm:w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-400 bg-[var(--accent-amber-soft)] text-amber-950 hover:bg-amber-200"
            >
              <ChevronLeft className="h-8 w-8" />
            </button>

            <button
              type="button"
              onClick={() => triggerGrabSlot(clampedSlot)}
              className="btn-tactile-coral inline-flex min-h-14 shrink-0 items-center justify-center rounded-full px-5 sm:px-8 py-3 text-base sm:text-lg font-extrabold tracking-wide whitespace-nowrap"
            >
              GẮP TRỨNG!
            </button>

            <button
              type="button"
              onClick={() => setClawSlot((s) => Math.min(levelQuestions.length - 1, s + 1))}
              aria-label="Di chuyển kẹp sang phải"
              className="inline-flex h-14 w-13 sm:w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-400 bg-[var(--accent-amber-soft)] text-amber-950 hover:bg-amber-200"
            >
              <ChevronRight className="h-8 w-8" />
            </button>

            <button
              type="button"
              onClick={() =>
                audioManager.speak(
                  'Bé bấm nút mũi tên để di chuyển kẹp gỗ, rồi bấm nút màu đỏ để gắp trứng, hoặc chạm kéo thẳng quả trứng vào rổ nhé!',
                  SYSTEM_AUDIO.eggGuide,
                )
              }
              aria-label="Nghe cách gắp trứng"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] border-2 border-[var(--primary)] text-[var(--primary)]"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>

          {/* Kệ đồ chơi Sân Chơi Mơ Ước dạng biểu tượng tròn, bấm vào nghe tên đồ chơi */}
          <div className="lg:col-span-6 card-tactile rounded-3xl p-4 flex items-center justify-center">
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 w-full">
              {PLAYGROUND_TOYS.slice(0, levels.length).map(({ name, Icon }, idx) => {
                const unlocked = idx < completedLevelsCount;
                const active = idx === selectedLevelIdx;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setSelectedLevelIdx(idx);
                      audioManager.speak(unlocked ? `${name} đã mở khóa!` : `Màn chơi mở ${name}`);
                    }}
                    title={name}
                    aria-label={name}
                    className={`flex h-12 w-full items-center justify-center rounded-2xl border-2 transition-all ${
                      unlocked
                        ? 'border-[var(--primary)] bg-[var(--status-success-soft)] text-[var(--primary)]'
                        : active
                          ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] scale-105'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/70 text-[var(--text-muted)]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
