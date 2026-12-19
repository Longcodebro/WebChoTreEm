import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  KeyRound,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Volume2,
  Wind,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../core/api';
import { audioManager } from '../core/audio-manager';
import { useAuth } from '../core/auth-context';
import { resolveChildAvatar } from '../core/child-avatars';

interface PlayHubGarden {
  gameId: string;
  key: string;
  name: string;
  subtitle: string;
  iconKey: string;
  coverUrl?: string | null;
  timeLimitSeconds?: number | null;
  progressionType: string;
  isComingSoon: boolean;
  assignmentId: string | null;
  totalQuestions: number;
  answeredCount: number;
}

interface PlayHubResponse {
  child: {
    childId: string;
    displayName: string;
    avatarKey: string;
    className: string | null;
  };
  gardens: PlayHubGarden[];
}

const GARDEN_THUMBNAILS: Record<string, string> = {
  safe_garden: '/assets/games/game1-safe-garden-bg.webp',
  egg_picker: '/assets/games/game2-farmyard-bg.webp',
  care_garden: '/assets/games/game3-care-garden-bg.webp',
};

function GardenIcon({ iconKey }: { iconKey: string }) {
  if (iconKey === 'shield') return <Shield className="h-6 w-6 text-sky-700" />;
  if (iconKey === 'kite') return <Wind className="h-6 w-6 text-amber-700" />;
  if (iconKey === 'heart') return <Heart className="h-6 w-6 text-emerald-700" />;
  return <Sparkles className="h-5 w-5 text-[var(--text-muted)]" />;
}

const CHILD_GAMES_PER_PAGE = 6;

export function PlayHubPage() {
  const navigate = useNavigate();
  const { user, exitChildMode, logout } = useAuth();

  const [hub, setHub] = useState<PlayHubResponse | null>(null);
  const [gardenPage, setGardenPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showExitPinModal, setShowExitPinModal] = useState(false);
  const [showSwitchConfirm, setShowSwitchConfirm] = useState(false);
  const [exitPin, setExitPin] = useState('');
  const [exitError, setExitError] = useState<string | null>(null);

  const fetchHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<PlayHubResponse>('/games/my-play-hub');
      setHub(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách trò chơi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHub();
  }, [fetchHub]);

  const handleExitChildMode = async (e: FormEvent) => {
    e.preventDefault();
    setExitError(null);
    try {
      const unlocked = await exitChildMode(exitPin);
      setShowExitPinModal(false);
      navigate(unlocked.role === 'ADMIN' ? '/dashboard/admin' : '/dashboard/journey', {
        replace: true,
      });
    } catch (err) {
      setExitError(err instanceof Error ? err.message : 'Mã PIN chưa đúng.');
    }
  };

  const activeGardens = (hub?.gardens ?? []).filter((g) => !g.isComingSoon && g.assignmentId);
  const upcomingGardens = (hub?.gardens ?? []).filter((g) => g.isComingSoon || !g.assignmentId);
  const childAvatar = resolveChildAvatar(hub?.child.avatarKey);
  const ChildAvatarIcon = childAvatar.Icon;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[var(--bg-canvas)] to-[var(--bg-sunlight-end)] flex flex-col">
      {/* Thanh điều hướng sạch đồng nhất, tất cả nút >= 48px */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b-2 border-[var(--border-subtle)] px-4 sm:px-6 h-18 flex items-center">
        <div className="mx-auto w-full max-w-6xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Sun className="h-6 w-6" />
            </span>
            <span className="text-base sm:text-xl font-extrabold text-[var(--primary)] truncate">
              Vườn Quyền Của Bé
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hub && (
              <span
                title={hub.child.displayName}
                className="hidden sm:inline-flex items-center gap-2 max-w-[200px] rounded-full bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3.5 py-1.5 text-sm font-bold text-[var(--primary)]"
              >
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${childAvatar.bgClass} ${childAvatar.textClass}`}
                >
                  <ChildAvatarIcon className="h-4 w-4" />
                </span>
                <span className="truncate">{hub.child.displayName}</span>
              </span>
            )}

            {user?.isChildModeLocked ? (
              <button
                type="button"
                onClick={() => {
                  setExitPin('');
                  setExitError(null);
                  setShowExitPinModal(true);
                }}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 border-[var(--accent-amber)] bg-white px-4 py-1.5 text-xs sm:text-sm font-bold text-[var(--text-primary)]"
              >
                <BookOpen className="h-4 w-4 text-[var(--accent-amber)]" />
                Nhật Ký
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(true)}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-4 py-1.5 text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:border-[var(--primary)]"
              >
                <LogOut className="h-4 w-4" />
                Đổi bé
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-7">
        {/* Hero ấm áp gọn chữ, ưu tiên nút loa giọng nói + hình bạn nhỏ */}
        <section className="rounded-3xl bg-[var(--surface-hero)] border-2 border-[var(--border-subtle)] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-4 text-center sm:text-left min-w-0 flex-1">
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight text-[var(--text-primary)] break-words">
              Chào {hub?.child.displayName ?? 'bé'}! Chọn vườn chơi nhé!
            </h1>
            <button
              type="button"
              onClick={() =>
                audioManager.speak(
                  `Chào ${hub?.child.displayName ?? 'bé'} đến với Vườn Quyền Của Bé! Bé hãy chạm vào bức tranh khu vườn bé thích ở bên dưới để bắt đầu chơi nhé!`,
                )
              }
              className="btn-tactile inline-flex min-h-14 items-center gap-2.5 rounded-full bg-[var(--primary)] px-7 py-3 text-base font-extrabold text-white"
            >
              <Volume2 className="h-6 w-6" />
              Nghe hướng dẫn
            </button>
          </div>
          <img
            src="/assets/games/sprite-kid.png"
            alt="Bạn nhỏ chào mừng bé"
            className="h-36 sm:h-44 w-auto object-contain drop-shadow-md select-none"
          />
        </section>

        {/* Danh sách 3 Khu vườn: chạm vào bức tranh hay nút lớn đều vào chơi ngay */}
        <section aria-label="Chọn khu vườn để chơi">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-3xl border-2 border-[var(--border-subtle)] bg-white p-5 animate-pulse"
                >
                  <div className="h-36 w-full rounded-2xl bg-[var(--surface-muted)] mb-4" />
                  <div className="h-6 w-2/3 rounded bg-[var(--surface-muted)] mb-4" />
                  <div className="h-12 w-full rounded-full bg-[var(--surface-muted)]" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="card-tactile rounded-3xl p-8 text-center space-y-4">
              <p className="text-base font-bold text-[var(--status-danger)]">{error}</p>
              <button
                type="button"
                onClick={() => void fetchHub()}
                className="btn-tactile inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-bold text-white"
              >
                <RefreshCw className="h-4 w-4" />
                Tải lại
              </button>
            </div>
          ) : activeGardens.length === 0 ? (
            <div className="card-tactile rounded-3xl p-8 text-center text-[var(--text-secondary)]">
              Cô giáo chưa giao khu vườn nào cho lớp của bé.
            </div>
          ) : (
            (() => {
              const totalGardenPages = Math.max(
                1,
                Math.ceil(activeGardens.length / CHILD_GAMES_PER_PAGE),
              );
              const safePage = Math.min(gardenPage, totalGardenPages);
              const pagedGardens = activeGardens.slice(
                (safePage - 1) * CHILD_GAMES_PER_PAGE,
                safePage * CHILD_GAMES_PER_PAGE,
              );

              return (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {pagedGardens.map((garden) => {
                      const ratio = garden.answeredCount / Math.max(1, garden.totalQuestions);
                      const filledStars = Math.round(ratio * 5);
                      const thumb = garden.coverUrl || GARDEN_THUMBNAILS[garden.key];
                      const iconBg =
                        garden.iconKey === 'shield'
                          ? 'bg-sky-100'
                          : garden.iconKey === 'kite'
                            ? 'bg-amber-100'
                            : 'bg-emerald-100';

                      const openGarden = () => {
                        audioManager.playPop();
                        navigate(`/play/game/${garden.assignmentId}`);
                      };

                      return (
                        <article
                          key={garden.assignmentId ?? garden.gameId}
                          className="card-tactile card-tactile-interactive relative rounded-3xl overflow-hidden flex flex-col justify-between"
                        >
                          {/* Nút loa >= 48x48px tách riêng để bé nghe tên trò chơi không bị vào nhầm */}
                          <button
                            type="button"
                            aria-label={`Nghe tên ${garden.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              audioManager.speak(`${garden.name}. ${garden.subtitle}`);
                            }}
                            className="absolute right-3 top-3 z-10 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-[var(--accent-amber)] shadow-md hover:scale-105"
                          >
                            <Volume2 className="h-5 w-5" />
                          </button>

                          <div onClick={openGarden} className="cursor-pointer">
                            {/* Ảnh minh họa: ưu tiên ảnh bìa do giáo viên tải lên, fallback ảnh vẽ tay chuẩn */}
                            <div className="relative h-44 w-full overflow-hidden bg-[var(--surface-muted)]">
                              {thumb && (
                                <img
                                  src={thumb}
                                  alt={garden.name}
                                  className="h-full w-full object-cover"
                                />
                              )}
                              <span
                                className={`absolute left-3 top-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${iconBg}`}
                              >
                                <GardenIcon iconKey={garden.iconKey} />
                              </span>
                              {garden.timeLimitSeconds && (
                                <span className="absolute left-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-white/95 border border-[var(--accent-amber)] px-3 py-1 text-xs font-extrabold text-amber-900 shadow-sm">
                                  <Clock className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                                  {Math.max(1, Math.round(garden.timeLimitSeconds / 60))} phút thi
                                  đấu
                                </span>
                              )}
                            </div>

                            <div className="p-5 pb-3">
                              <h3
                                title={garden.name}
                                className="text-xl font-extrabold text-[var(--text-primary)] mb-3 text-center line-clamp-2 min-h-[3.5rem] break-words leading-snug"
                              >
                                {garden.name}
                              </h3>

                              {/* 5 ngôi sao tiến độ trực quan thay cho chữ số 1 / 30 */}
                              <div
                                className="flex items-center justify-center gap-1.5 mb-2"
                                aria-label={`Đã hoàn thành ${garden.answeredCount} trên ${garden.totalQuestions} câu`}
                              >
                                {[0, 1, 2, 3, 4].map((starIdx) => {
                                  const lit =
                                    starIdx < filledStars ||
                                    (starIdx === 0 && garden.answeredCount > 0);
                                  return (
                                    <Star
                                      key={starIdx}
                                      className={`h-6 w-6 ${
                                        lit
                                          ? 'fill-[var(--accent-amber)] text-[var(--accent-amber)]'
                                          : 'text-[var(--border-subtle)] fill-[var(--surface-muted)]'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="px-5 pb-5">
                            <button
                              type="button"
                              onClick={openGarden}
                              className="btn-tactile inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] text-lg font-extrabold text-white"
                            >
                              <Play className="h-5 w-5 fill-white" />
                              {garden.totalQuestions > 0 &&
                              garden.answeredCount >= garden.totalQuestions
                                ? 'Chơi lại'
                                : garden.answeredCount > 0
                                  ? 'Chơi tiếp'
                                  : 'Chơi ngay'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Chuyển trang lớn >= 56px trực quan bằng mũi tên + chấm tròn khi lớp có > 6 trò chơi */}
                  {totalGardenPages > 1 && (
                    <div className="flex items-center justify-center gap-4 pt-1">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => {
                          audioManager.playPop();
                          setGardenPage(safePage - 1);
                        }}
                        aria-label="Trang trước"
                        className="card-tactile card-tactile-interactive inline-flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full px-5 text-base font-extrabold text-[var(--primary)] disabled:opacity-35 disabled:pointer-events-none"
                      >
                        <ChevronLeft className="h-6 w-6" />
                        <span className="hidden sm:inline">Trang trước</span>
                      </button>

                      <div
                        className="flex items-center gap-2"
                        aria-label={`Trang ${safePage} trên ${totalGardenPages}`}
                      >
                        {Array.from({ length: totalGardenPages }).map((_, idx) => {
                          const p = idx + 1;
                          return (
                            <button
                              key={p}
                              type="button"
                              aria-label={`Đến trang ${p}`}
                              onClick={() => {
                                audioManager.playPop();
                                setGardenPage(p);
                              }}
                              className={`h-4 rounded-full transition-all ${
                                p === safePage
                                  ? 'w-10 bg-[var(--primary)]'
                                  : 'w-4 bg-[var(--border-strong)] hover:bg-[var(--primary)]/50'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={safePage >= totalGardenPages}
                        onClick={() => {
                          audioManager.playPop();
                          setGardenPage(safePage + 1);
                        }}
                        aria-label="Trang sau"
                        className="card-tactile card-tactile-interactive inline-flex h-14 min-w-14 items-center justify-center gap-1.5 rounded-full px-5 text-base font-extrabold text-[var(--primary)] disabled:opacity-35 disabled:pointer-events-none"
                      >
                        <span className="hidden sm:inline">Trang sau</span>
                        <ChevronRight className="h-6 w-6" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )}

          {/* Các khu vườn sắp mở gọn gàng */}
          {upcomingGardens.length > 0 && (
            <div className="mt-7 flex flex-wrap justify-center gap-2.5">
              {upcomingGardens.map((g) => (
                <span
                  key={g.gameId}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white/80 px-4 py-2 text-sm font-semibold text-[var(--text-secondary)]"
                >
                  <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  {g.name}
                </span>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Hộp xác nhận Đổi bé giúp trẻ 3–6 tuổi không bấm nhầm thoát khỏi màn chơi */}
      {showSwitchConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-xl space-y-4 text-center">
            <h3 className="text-lg font-extrabold text-[var(--text-primary)]">
              Đổi sang bạn nhỏ khác?
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Tiến độ của {hub?.child.displayName ?? 'bé'} đã được lưu tự động.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(false)}
                className="flex-1 min-h-12 rounded-full border-2 border-[var(--border-subtle)] font-bold text-[var(--text-primary)]"
              >
                Ở lại chơi
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowSwitchConfirm(false);
                  await logout();
                  navigate('/play/join', { replace: true });
                }}
                className="btn-tactile flex-1 min-h-12 rounded-full bg-[var(--primary)] font-extrabold text-white"
              >
                Đổi bé
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập PIN người lớn để thoát Góc của bé (KHÔNG gợi ý mã PIN trên giao diện của trẻ) */}
      {showExitPinModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-[var(--text-primary)] mb-1 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[var(--primary)]" />
              Mở Nhật Ký Hành Trình
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              Dành cho Phụ huynh / Giáo viên: nhập mã PIN người lớn để mở lại bảng theo dõi.
            </p>
            <form onSubmit={handleExitChildMode} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                required
                value={exitPin}
                onChange={(e) => setExitPin(e.target.value)}
                placeholder="Nhập mã PIN người lớn"
                className="w-full min-h-12 rounded-2xl border-2 border-[var(--border-subtle)] px-4 text-center text-xl font-bold tracking-widest focus:border-[var(--primary)] focus:outline-none"
              />
              {exitError && (
                <p className="text-sm font-semibold text-[var(--status-danger)]">{exitError}</p>
              )}
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowExitPinModal(false)}
                  className="flex-1 min-h-12 rounded-full border-2 border-[var(--border-subtle)] font-bold text-[var(--text-secondary)]"
                >
                  Ở lại chơi
                </button>
                <button
                  type="submit"
                  className="btn-tactile flex-1 min-h-12 rounded-full bg-[var(--primary)] font-extrabold text-white"
                >
                  Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
