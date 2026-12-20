import {
  ArrowLeft,
  BookOpen,
  Heart,
  LogOut,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Sprout,
  Sun,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../core/api';
import { useAuth } from '../core/auth-context';
import { getOptionTextSizeClass, useChildSettings } from '../core/child-settings-context';

interface ChildJourneyGardenItem {
  assignmentId: string | null;
  gameKey: string;
  iconKey?: string;
  gameName: string;
  className: string | null;
  isComingSoon: boolean;
  completedQuestions: number;
  totalQuestions: number;
  lastPlayedAt: string | null;
}

interface ChildJourneyResponse {
  children: Array<{
    childId: string;
    displayName: string;
    className: string | null;
  }>;
  gardens: ChildJourneyGardenItem[];
}

function GardenSmallIcon({ iconKey, gameKey }: { iconKey?: string; gameKey: string }) {
  if (iconKey === 'shield' || gameKey === 'safe_garden') {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
        <Shield className="h-4 w-4" />
      </span>
    );
  }
  if (iconKey === 'kite' || gameKey === 'egg_picker') {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
        <Wind className="h-4 w-4" />
      </span>
    );
  }
  if (iconKey === 'heart' || gameKey === 'care_garden') {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
        <Heart className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--primary)]">
      <Sparkles className="h-4 w-4" />
    </span>
  );
}

/**
 * Màn hình Nhật kí hành trình dành chung cho tài khoản Bé + Phụ huynh (UserRole.CHILD):
 * Gọi trực tiếp GET /analytics/journey theo phân quyền mới và hiển thị tiến độ 2 cột tối giản.
 */
export function ChildJourneyPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { settings } = useChildSettings();

  const [report, setReport] = useState<ChildJourneyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJourney = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<ChildJourneyResponse>('/analytics/journey');
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được nhật kí hành trình.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchJourney();
  }, [fetchJourney]);

  const childInfo = report?.children[0] ?? null;
  const classGames = (report?.gardens ?? []).filter((g) => !g.isComingSoon);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[var(--bg-canvas)] to-[var(--bg-sunlight-end)] flex flex-col">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b-2 border-[var(--border-subtle)] px-4 sm:px-6 h-18 flex items-center">
        <div className="mx-auto w-full max-w-5xl flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/play')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Sun className="h-5 w-5" />
            </span>
            <span className="text-sm sm:text-xl font-extrabold text-[var(--primary)] truncate">
              <span className="sm:hidden">Vườn Quyền</span>
              <span className="hidden sm:inline">Vườn Quyền Của Bé</span>
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]/50 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
              <BookOpen className="h-4 w-4 text-[var(--accent-amber)]" />
              Nhật kí hành trình
            </span>

            <button
              type="button"
              onClick={() => navigate('/play/settings')}
              aria-label="Cài đặt tài khoản"
              title="Cài đặt cỡ chữ, giọng đọc & hồ sơ"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-extrabold text-[var(--text-primary)] hover:border-[var(--primary)] whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-[var(--primary)] shrink-0" />
              <span className="hidden sm:inline">Cài đặt</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
              aria-label="Đăng xuất"
              title="Đăng xuất"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div>
          <button
            type="button"
            onClick={() => navigate('/play')}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[var(--border-subtle)] bg-white px-5 py-2 text-sm font-extrabold text-[var(--text-primary)] shadow-xs hover:border-[var(--primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Về chọn trò chơi
          </button>
        </div>

        <section className="rounded-3xl border-2 border-[var(--border-subtle)] bg-white p-6 sm:p-9 shadow-sm">
          <div className="space-y-1.5 mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
              Nhật kí hành trình
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)]">
              Theo dõi hành trình của {childInfo?.displayName ?? 'bé'}
              {childInfo?.className ? ` (${childInfo.className})` : ''}. Bé có thể tiếp tục chơi từ
              level đã mở.
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 p-5 animate-pulse space-y-2.5"
                >
                  <div className="h-5 w-1/2 rounded bg-[var(--surface-muted)]" />
                  <div className="h-4 w-3/4 rounded bg-[var(--surface-muted)]" />
                  <div className="h-3.5 w-1/3 rounded bg-[var(--surface-muted)]" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-6 text-center space-y-3">
              <p className="text-sm font-bold text-[var(--status-danger)]">{error}</p>
              <button
                type="button"
                onClick={() => void fetchJourney()}
                className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-bold text-white"
              >
                <RefreshCw className="h-4 w-4" />
                Tải lại
              </button>
            </div>
          ) : classGames.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-8 text-center text-sm sm:text-base font-semibold text-[var(--text-secondary)]">
              Lớp của bé hiện chưa có trò chơi nào được cô giáo mở.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classGames.map((game) => {
                const total = game.totalQuestions;
                const done = Math.min(game.completedQuestions, total);
                const isCompletedAll = total > 0 && done >= total;
                const nextLevel = total > 0 ? Math.min(total, done + 1) : 1;

                const progressText =
                  total === 0
                    ? 'Cô giáo đang chuẩn bị câu hỏi'
                    : isCompletedAll
                      ? `Đã hoàn thành ${done}/${total} · Đã hoàn thành toàn bộ`
                      : `Đã hoàn thành ${done}/${total} · Level tiếp theo: ${nextLevel}`;

                const lastPlayedText = game.lastPlayedAt
                  ? `Chơi gần nhất: ${new Date(game.lastPlayedAt).toLocaleDateString('vi-VN')}`
                  : 'Chưa bắt đầu';

                return (
                  <button
                    key={game.assignmentId ?? game.gameKey}
                    type="button"
                    onClick={() => {
                      if (game.assignmentId) {
                        navigate(`/play/game/${game.assignmentId}`);
                      }
                    }}
                    className="text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 hover:bg-[var(--surface-hero)]/45 hover:border-[var(--primary)] transition-colors p-4 sm:p-5 space-y-1.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <GardenSmallIcon iconKey={game.iconKey} gameKey={game.gameKey} />
                      <h2
                        title={game.gameName}
                        className={`${getOptionTextSizeClass(settings.fontSizeScale)} font-extrabold text-[var(--text-primary)] line-clamp-2 break-anywhere leading-snug`}
                      >
                        {game.gameName}
                      </h2>
                    </div>

                    <p className="text-sm font-semibold text-[var(--text-secondary)]">
                      {progressText}
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)]">{lastPlayedText}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <p className="pt-2 text-xs sm:text-sm text-[var(--text-secondary)] flex items-center gap-1.5">
          <span>Một khu vườn nhỏ để bé hiểu: mọi bạn nhỏ đều xứng đáng được yêu thương.</span>
          <Sprout className="h-4 w-4 text-[var(--primary)] shrink-0" />
        </p>
      </main>
    </div>
  );
}
