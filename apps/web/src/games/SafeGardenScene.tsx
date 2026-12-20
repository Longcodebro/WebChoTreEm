import {
  ArrowLeft,
  Award,
  Backpack,
  BadgeCheck,
  BellRing,
  HardHat,
  Heart,
  Home,
  IdCard,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Store,
  Trees,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { audioManager } from '../core/audio-manager';
import { SYSTEM_AUDIO } from '../core/system-audio';
import type { GameSceneProps } from '../engine/game-types';

const ZONE_META = [
  {
    id: 0,
    label: 'Sân trường',
    Icon: Trees,
    tint: 'bg-sky-50/0',
    bg: '/assets/games/safe-garden-san-truong.webp',
  },
  {
    id: 1,
    label: 'Công viên',
    Icon: Store,
    tint: 'bg-emerald-50/0',
    bg: '/assets/games/safe-garden-cong-vien.webp',
  },
  {
    id: 2,
    label: 'Khu phố',
    Icon: Home,
    tint: 'bg-amber-50/0',
    bg: '/assets/games/safe-garden-khu-pho.webp',
  },
];

const SAFETY_ITEMS_BASE = [
  { name: 'Mũ bảo hiểm', Icon: HardHat },
  { name: 'Thẻ tên lớp', Icon: IdCard },
  { name: 'Còi báo hiệu', Icon: BellRing },
  { name: 'Ba lô đi học', Icon: Backpack },
  { name: 'Khiên An toàn', Icon: Shield },
  { name: 'Huy hiệu Dũng cảm', Icon: Award },
];

const BALLOON_STYLES = [
  'from-rose-400 to-rose-500 border-rose-600',
  'from-sky-400 to-sky-500 border-sky-600',
  'from-emerald-400 to-emerald-600 border-emerald-700',
  'from-amber-300 to-amber-500 border-amber-600',
  'from-violet-400 to-violet-500 border-violet-600',
  'from-teal-400 to-teal-600 border-teal-700',
];

export function SafeGardenScene({
  childDisplayName,
  questions,
  solvedIds,
  muted,
  onToggleMute,
  onRestart,
  onBack,
  onSelectQuestion,
}: GameSceneProps) {
  const solvedCount = solvedIds.size;
  const totalCount = Math.max(1, questions.length);

  // Co giãn khu vực linh hoạt theo số câu hỏi N (ADR-009): không hardcode 30 câu
  const zones = useMemo(() => {
    const count = questions.length;
    if (count <= 10) {
      return [{ ...ZONE_META[0], start: 0, end: count }];
    }
    if (count <= 20) {
      const mid = Math.ceil(count / 2);
      return [
        { ...ZONE_META[0], start: 0, end: mid },
        { ...ZONE_META[1], start: mid, end: count },
      ];
    }
    const c1 = Math.ceil(count / 3);
    const c2 = Math.ceil((count * 2) / 3);
    return [
      { ...ZONE_META[0], start: 0, end: c1 },
      { ...ZONE_META[1], start: c1, end: c2 },
      { ...ZONE_META[2], start: c2, end: count },
    ];
  }, [questions.length]);

  const safetyItems = useMemo(
    () =>
      SAFETY_ITEMS_BASE.map((item, idx) => ({
        ...item,
        starsNeeded: Math.max(1, Math.round(((idx + 1) * totalCount) / SAFETY_ITEMS_BASE.length)),
      })),
    [totalCount],
  );

  const firstUnsolvedIdx = useMemo(
    () => questions.findIndex((q) => !solvedIds.has(q.id)),
    [questions, solvedIds],
  );

  const zoneForFirstUnsolved = useMemo(() => {
    if (firstUnsolvedIdx < 0) return 0;
    const found = zones.findIndex((z) => firstUnsolvedIdx >= z.start && firstUnsolvedIdx < z.end);
    return found >= 0 ? found : 0;
  }, [firstUnsolvedIdx, zones]);

  const [activeZone, setActiveZone] = useState<number>(zoneForFirstUnsolved);
  const [pauseWind, setPauseWind] = useState<boolean>(false);

  // Tự động chuyển sang khu vực kế tiếp khi bé vừa thắp sáng hết bong bóng ở khu hiện tại
  useEffect(() => {
    const cur = zones[activeZone];
    if (!cur) {
      setActiveZone(0);
      return;
    }
    const curQuestions = questions.slice(cur.start, cur.end);
    const curAllDone = curQuestions.length > 0 && curQuestions.every((q) => solvedIds.has(q.id));
    if (curAllDone && firstUnsolvedIdx >= 0 && zoneForFirstUnsolved !== activeZone) {
      const timer = window.setTimeout(() => {
        setActiveZone(zoneForFirstUnsolved);
        const zoneAudio =
          zoneForFirstUnsolved === 1
            ? SYSTEM_AUDIO.safeZonePark
            : zoneForFirstUnsolved === 2
              ? SYSTEM_AUDIO.safeZoneNeighborhood
              : null;
        audioManager.speak(
          `Giỏi quá! Mình cùng sang khu ${zones[zoneForFirstUnsolved]?.label ?? 'tiếp theo'} nhé!`,
          zoneAudio,
        );
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [activeZone, firstUnsolvedIdx, questions, solvedIds, zoneForFirstUnsolved, zones]);

  const zone = zones[activeZone] ?? zones[0];
  const zoneQuestions = questions.slice(zone.start, zone.end);
  const nextGoal = safetyItems.find((i) => solvedCount < i.starsNeeded);
  const prevGoalStars = nextGoal
    ? (safetyItems[safetyItems.indexOf(nextGoal) - 1]?.starsNeeded ?? 0)
    : totalCount;
  const spanStars = nextGoal ? Math.max(1, nextGoal.starsNeeded - prevGoalStars) : 5;
  const starsIntoCurrentItem = nextGoal
    ? Math.min(5, Math.round(((solvedCount - prevGoalStars) / spanStars) * 5))
    : 5;
  const progressPct = Math.min(100, Math.round((solvedCount / totalCount) * 100));

  const voicePrompt =
    firstUnsolvedIdx >= 0
      ? `${childDisplayName} chạm vào quả bóng đang phát sáng để nghe câu hỏi nhé!`
      : `Tuyệt vời quá ${childDisplayName} ơi! Bé đã thắp sáng hết tất cả ngôi sao rồi!`;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col">
      {/* Thanh HUD tối giản: Mobile chia đúng 2 hàng gọn (không rớt 4 dòng), Desktop 1 hàng */}
      <header className="sticky top-0 z-20 bg-[var(--surface-card)]/95 backdrop-blur border-b-2 border-[var(--border-subtle)] px-3 sm:px-6 py-2">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại chọn trò chơi"
            className="inline-flex h-11 w-11 sm:h-12 sm:w-auto sm:px-4 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline">Vườn</span>
          </button>

          {/* 3 Khu vực nằm gọn trên 1 hàng ngang cả ở Mobile 390px lẫn Desktop */}
          <div
            className={`order-last sm:order-none w-full sm:w-auto grid gap-1.5 sm:flex sm:items-center sm:justify-center sm:gap-2 ${
              zones.length === 3
                ? 'grid-cols-3'
                : zones.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-1'
            }`}
          >
            {zones.map((z) => {
              const active = z.id === zone.id;
              const ZoneIcon = z.Icon;
              const slice = questions.slice(z.start, z.end);
              const zoneDone = slice.length > 0 && slice.every((q) => solvedIds.has(q.id));

              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setActiveZone(z.id)}
                  aria-label={z.label}
                  className={`inline-flex min-h-10 sm:min-h-11 items-center justify-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-4 py-1 text-xs sm:text-sm font-bold transition-colors border-2 whitespace-nowrap ${
                    active
                      ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-sm'
                      : zoneDone
                        ? 'bg-[var(--status-success-soft)] border-[var(--primary)]/40 text-[var(--primary)]'
                        : 'bg-white border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                  }`}
                >
                  <ZoneIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span className="truncate">{z.label}</span>
                  {zoneDone && (
                    <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setPauseWind((p) => !p)}
              aria-pressed={pauseWind}
              aria-label={pauseWind ? 'Bật gió cho bóng bay' : 'Dừng gió để dễ chạm bóng'}
              title={pauseWind ? 'Bật gió' : 'Dừng gió'}
              className={`inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 transition-colors ${
                pauseWind
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-white text-[var(--text-secondary)]'
              }`}
            >
              <Wind className="h-5 w-5" />
            </button>

            <div
              className="flex items-center gap-1.5 sm:gap-2 rounded-full border-2 border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-2.5 sm:px-3 py-1.5"
              aria-label={`Đã mở ${solvedCount} trên ${questions.length} ngôi sao`}
            >
              <Star className="h-4 w-4 sm:h-5 sm:w-5 fill-[var(--accent-amber)] text-[var(--accent-amber)] shrink-0" />
              <div className="h-2.5 w-14 sm:w-24 overflow-hidden rounded-full bg-amber-200/80 border border-amber-400/60">
                <div
                  className="h-full rounded-full bg-[var(--accent-amber)] transition-all duration-300"
                  style={{ width: `${Math.max(progressPct, solvedCount > 0 ? 10 : 0)}%` }}
                />
              </div>
            </div>

            {onRestart && solvedCount > 0 && (
              <button
                type="button"
                onClick={onRestart}
                aria-label="Chơi lại từ đầu"
                title="Chơi lại từ đầu"
                className="inline-flex h-11 w-11 sm:h-12 sm:w-auto sm:px-3.5 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
              >
                <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5 text-[var(--primary)]" />
                <span className="hidden lg:inline">Chơi lại</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-[var(--border-subtle)] bg-white text-[var(--text-primary)]"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Sân khấu chính + Kệ Đồ Bảo Vệ vừa gọn màn hình 1440x900 không bị hụt dưới fold */}
      <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Cột trái 9/12: Bầu trời Bong bóng với vùng chạm đứng yên cho trẻ 3–6 tuổi */}
        <section
          aria-label="Sân khấu Bong bóng kỳ diệu"
          className="lg:col-span-9 relative overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] min-h-[400px] sm:min-h-[480px] flex flex-col justify-between p-4 sm:p-5 shadow-sm transition-all duration-500"
          style={{
            backgroundImage: `url(${zone.bg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
          }}
        >
          {/* Sắc thái ánh sáng nhẹ giúp phân biệt trực quan 3 khu vực */}
          <div className={`pointer-events-none absolute inset-0 ${zone.tint}`} aria-hidden="true" />

          {/* Các quả bóng bay: nút <button> đứng yên, chỉ lớp hình bên trong bay nhẹ để bé chạm không bị hụt */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-4 sm:gap-6 pt-3 sm:pt-6">
            {zoneQuestions.map((q, idx) => {
              const isSolved = solvedIds.has(q.id);
              const isNext = firstUnsolvedIdx >= 0 && questions[firstUnsolvedIdx]?.id === q.id;
              const balloonColor = BALLOON_STYLES[(zone.start + idx) % BALLOON_STYLES.length];
              const staggerClass = idx % 2 === 1 ? 'sm:translate-y-6' : '';

              return (
                <div key={q.id} className={`flex flex-col items-center ${staggerClass}`}>
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playPop();
                      onSelectQuestion(q);
                    }}
                    className="group relative flex flex-col items-center p-2 rounded-3xl focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
                    aria-label={
                      isSolved
                        ? `Ngôi sao câu ${q.orderIndex} đã hoàn thành`
                        : `Quả bóng câu ${q.orderIndex}`
                    }
                  >
                    <div
                      className={pauseWind ? '' : 'animate-float-slow'}
                      style={{ animationDelay: `${(idx % 5) * 0.35}s` }}
                    >
                      {isSolved ? (
                        <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-amber-100/95 border-2 border-amber-400 shadow-md transition-transform group-hover:scale-105">
                          <Star className="h-12 w-12 sm:h-14 sm:w-14 fill-amber-400 text-amber-500 drop-shadow" />
                        </div>
                      ) : (
                        <div className="relative flex flex-col items-center">
                          {isNext && (
                            <span className="pointer-events-none absolute -inset-3 rounded-full border-4 border-amber-400 animate-pulse-ring" />
                          )}
                          <div
                            className={`relative flex h-20 w-18 sm:h-24 sm:w-20 items-center justify-center rounded-[50%_50%_46%_46%] bg-gradient-to-br ${balloonColor} border-2 shadow-lg transition-transform group-hover:scale-110 group-active:scale-95`}
                          >
                            <span className="absolute left-3 top-3 h-4 w-2.5 rounded-full bg-white/60 -rotate-20" />
                            {isNext ? (
                              <Sparkles className="h-8 w-8 text-white drop-shadow" />
                            ) : (
                              <Heart className="h-6 w-6 text-white/80 fill-white/30" />
                            )}
                          </div>
                          <span className="h-6 w-0.5 bg-slate-700/45 rounded-full" />
                        </div>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Bạn nhỏ bấm vào để nghe hướng dẫn bằng giọng nói */}
          <div className="relative z-10 mt-6 flex items-end gap-3">
            <button
              type="button"
              onClick={() =>
                audioManager.speak(
                  voicePrompt,
                  firstUnsolvedIdx >= 0
                    ? SYSTEM_AUDIO.safePromptActive
                    : SYSTEM_AUDIO.safePromptDone,
                )
              }
              aria-label="Nghe bạn nhỏ hướng dẫn"
              className="group relative flex items-end gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
            >
              <img
                src="/assets/games/sprite-kid.png"
                alt="Bạn nhỏ Vườn an toàn"
                className="h-28 sm:h-40 w-auto object-contain drop-shadow-md select-none transition-transform group-hover:scale-105"
              />
              <span className="mb-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-white/95 border-2 border-[var(--primary)] px-4 py-2 shadow-md">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-amber)] text-white">
                  <Volume2 className="h-5 w-5" />
                </span>
                <span className="text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
                  {firstUnsolvedIdx >= 0 ? 'Chạm bóng sáng!' : 'Giỏi quá!'}
                </span>
              </span>
            </button>
          </div>
        </section>

        {/* Cột phải 3/12: Kệ Quà An Toàn gọn gàng, chạm vào từng món để nghe tên */}
        <aside className="lg:col-span-3 card-tactile rounded-3xl p-4 sm:p-5 flex flex-col gap-5">
          <div className="flex items-center justify-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--accent-amber)]" />
            <h2 className="text-base font-extrabold text-[var(--text-primary)]">Quà An Toàn</h2>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-2 gap-3">
            {safetyItems.map(({ starsNeeded, name, Icon }) => {
              const unlocked = solvedCount >= starsNeeded;
              const isNextGoal = nextGoal?.starsNeeded === starsNeeded;

              return (
                <button
                  key={name}
                  type="button"
                  onClick={() =>
                    audioManager.speak(
                      unlocked
                        ? `${name}! Bé đã mở khóa món quà này rồi!`
                        : `${name}. Bé thắp sáng thêm ngôi sao để mở món quà này nhé!`,
                    )
                  }
                  title={name}
                  aria-label={unlocked ? `${name} đã mở` : `${name} chưa mở`}
                  className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3 min-h-20 text-center transition-all hover:scale-105 ${
                    unlocked
                      ? 'border-[var(--primary)] bg-[var(--status-success-soft)]'
                      : isNextGoal
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 opacity-65'
                  }`}
                >
                  {unlocked && (
                    <BadgeCheck className="absolute right-1.5 top-1.5 h-4 w-4 text-[var(--primary)]" />
                  )}
                  <Icon
                    className={`h-8 w-8 ${
                      unlocked
                        ? 'text-[var(--primary)]'
                        : isNextGoal
                          ? 'text-[var(--accent-amber)]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="text-[11px] font-bold leading-tight text-[var(--text-secondary)] line-clamp-2">
                    {name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 5 ngôi sao trực quan hướng tới món quà kế tiếp */}
          <div
            className="rounded-2xl bg-[var(--surface-hero)] px-3 py-3.5 flex items-center justify-center gap-2"
            aria-label="Tiến độ mở quà kế tiếp"
          >
            {[0, 1, 2, 3, 4].map((dotIdx) => {
              const filled = dotIdx < starsIntoCurrentItem;
              return (
                <Star
                  key={dotIdx}
                  className={`h-6 w-6 transition-transform ${
                    filled
                      ? 'fill-[var(--accent-amber)] text-[var(--accent-amber)] scale-110'
                      : 'text-[var(--border-subtle)] fill-white'
                  }`}
                />
              );
            })}
          </div>
        </aside>
      </main>
    </div>
  );
}
