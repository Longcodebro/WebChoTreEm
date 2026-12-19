import {
  AlertCircle,
  Award,
  BarChart3,
  Clock,
  Download,
  Gamepad2,
  Heart,
  Lock,
  Medal,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdultSidebarLayout, type SidebarNavItem } from '../components/AdultSidebarLayout';
import { PaginationBar } from '../components/PaginationBar';
import { apiRequest } from '../core/api';
import { useAuth } from '../core/auth-context';
import { resolveChildAvatar } from '../core/child-avatars';

interface LeaderboardRow {
  rank: number;
  childId: string;
  displayName: string;
  fullName: string;
  studentCode: string;
  avatarKey: string;
  className: string | null;
  totalScore: number;
  totalAnswered: number;
  firstTryCorrect: number;
  firstTryAccuracyPct: number;
  completedGames: number;
  avgResponseTimeMs: number | null;
  rewardBadge: 'GOLD' | 'SILVER' | 'BRONZE' | 'STAR';
}

interface JourneyReport {
  summary: {
    childrenCount: number;
    sessionsCount: number;
    totalAnswered: number;
    firstTryAccuracyPct: number;
  };
  classes: Array<{ id: string; name: string; joinCode: string }>;
  assignments: Array<{
    id: string;
    title: string;
    classId: string | null;
    className: string | null;
    status: 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';
  }>;
  children: Array<{
    childId: string;
    displayName: string;
    fullName: string;
    studentCode: string;
    classId: string | null;
    className: string | null;
  }>;
  leaderboard: LeaderboardRow[];
  gardens: Array<{
    assignmentId: string | null;
    gameKey: string;
    gameName: string;
    className: string | null;
    status: 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';
    isComingSoon: boolean;
    completedQuestions: number;
    totalQuestions: number;
    lastPlayedAt: string | null;
  }>;
  frequentMistakes: Array<{
    questionId: string;
    packTitle: string;
    orderIndex: number;
    promptText: string;
    wrongCount?: number;
  }>;
}

type JourneyTab = 'stats' | 'mistakes';

const LEADERBOARD_PAGE_SIZE = 10;
const GARDENS_PAGE_SIZE = 6;

const STATUS_TAG_LABEL: Record<'ACTIVE' | 'HIDDEN' | 'ARCHIVED', string> = {
  ACTIVE: 'Đang mở',
  HIDDEN: 'Đang ẩn',
  ARCHIVED: 'Lưu trữ',
};

export function JourneyLogPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, enterChildMode } = useAuth();

  const isTeacher = user?.role === 'TEACHER';
  const rawTab = searchParams.get('tab');
  const activeTab: JourneyTab = rawTab === 'mistakes' && !isTeacher ? 'mistakes' : 'stats';

  const setActiveTab = (tab: JourneyTab) => {
    if (tab === 'stats') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
  };

  const [report, setReport] = useState<JourneyReport | null>(null);
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [filterAssignmentId, setFilterAssignmentId] = useState<string>('');
  const [filterChildId, setFilterChildId] = useState<string>('');
  const [leaderboardSearch, setLeaderboardSearch] = useState('');
  const [leaderboardPage, setLeaderboardPage] = useState(1);
  const [gardenSearch, setGardenSearch] = useState('');
  const [gardenPage, setGardenPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal Bật Góc của bé (chỉ dành cho Phụ huynh ở nhà)
  const [showChildModeModal, setShowChildModeModal] = useState(false);
  const [enteringChildId, setEnteringChildId] = useState<string | null>(null);

  const loadJourney = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (filterClassId) qs.set('classId', filterClassId);
      if (filterChildId) qs.set('childId', filterChildId);
      if (filterAssignmentId && isTeacher) qs.set('assignmentId', filterAssignmentId);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';

      const data = await apiRequest<JourneyReport>(`/analytics/journey${suffix}`);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu thống kê.');
    } finally {
      setLoading(false);
    }
  }, [filterClassId, filterChildId, filterAssignmentId, isTeacher]);

  useEffect(() => {
    void loadJourney();
  }, [loadJourney]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const qs = new URLSearchParams({ anonymize: 'false' });
      if (filterClassId) qs.set('classId', filterClassId);
      if (filterChildId) qs.set('childId', filterChildId);
      if (filterAssignmentId) qs.set('assignmentId', filterAssignmentId);
      const csv = await apiRequest<string>(`/analytics/export.csv?${qs.toString()}`);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vuon-quyen-thong-ke-lop.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất file CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handleStartChildMode = async (childId: string) => {
    setEnteringChildId(childId);
    setError(null);
    try {
      await enterChildMode(childId);
      setShowChildModeModal(false);
      navigate('/play', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không bật được Góc của bé.');
    } finally {
      setEnteringChildId(null);
    }
  };

  const visibleChildren = (report?.children ?? []).filter(
    (c) => !filterClassId || c.classId === filterClassId,
  );

  const visibleAssignments = (report?.assignments ?? []).filter(
    (a) => !filterClassId || a.classId === filterClassId,
  );

  const filteredLeaderboard = (report?.leaderboard ?? []).filter((row) => {
    const kw = leaderboardSearch.trim().toLowerCase();
    if (!kw) return true;
    return (
      row.displayName.toLowerCase().includes(kw) ||
      row.fullName.toLowerCase().includes(kw) ||
      row.studentCode.toLowerCase().includes(kw) ||
      (row.className?.toLowerCase().includes(kw) ?? false)
    );
  });
  const safeLeaderboardPage = Math.min(
    leaderboardPage,
    Math.max(1, Math.ceil(filteredLeaderboard.length / LEADERBOARD_PAGE_SIZE)),
  );
  const pagedLeaderboard = filteredLeaderboard.slice(
    (safeLeaderboardPage - 1) * LEADERBOARD_PAGE_SIZE,
    safeLeaderboardPage * LEADERBOARD_PAGE_SIZE,
  );

  const activeProgressGardens = (report?.gardens ?? [])
    .filter((g) => !g.isComingSoon)
    .filter((g) => {
      const kw = gardenSearch.trim().toLowerCase();
      if (!kw) return true;
      return (
        g.gameName.toLowerCase().includes(kw) || (g.className?.toLowerCase().includes(kw) ?? false)
      );
    });
  const safeGardenPage = Math.min(
    gardenPage,
    Math.max(1, Math.ceil(activeProgressGardens.length / GARDENS_PAGE_SIZE)),
  );
  const pagedProgressGardens = activeProgressGardens.slice(
    (safeGardenPage - 1) * GARDENS_PAGE_SIZE,
    safeGardenPage * GARDENS_PAGE_SIZE,
  );

  // Giáo viên chỉ có 2 mục gọn: Thống kê & Thành tích + Trò chơi & Câu hỏi (KHÔNG có nút qua màn hình trẻ)
  const navItems: SidebarNavItem[] = isTeacher
    ? [
        {
          id: 'stats',
          label: 'Thống kê & Thành tích',
          Icon: BarChart3,
          active: true,
          onClick: () => setActiveTab('stats'),
        },
        {
          id: 'questions',
          label: 'Trò chơi & Câu hỏi',
          Icon: Gamepad2,
          onClick: () => navigate('/dashboard/questions'),
        },
      ]
    : [
        {
          id: 'stats',
          label: 'Tiến độ của con',
          Icon: BarChart3,
          active: activeTab === 'stats',
          onClick: () => setActiveTab('stats'),
        },
        {
          id: 'mistakes',
          label: 'Câu con hay nhầm',
          Icon: AlertCircle,
          active: activeTab === 'mistakes',
          onClick: () => setActiveTab('mistakes'),
        },
      ];

  const handleOpenChildMode = () => {
    if ((report?.children.length ?? 0) > 0) {
      setShowChildModeModal(true);
    } else {
      navigate('/play/join');
    }
  };

  const renderRewardBadge = (row: LeaderboardRow) => {
    if (row.totalScore <= 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-bold text-[var(--text-secondary)]">
          #{row.rank} · Chưa chơi
        </span>
      );
    }
    if (row.rewardBadge === 'GOLD') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-extrabold text-amber-900">
          <Trophy className="h-3.5 w-3.5 text-amber-600" />
          Hạng 1 · Vàng
        </span>
      );
    }
    if (row.rewardBadge === 'SILVER') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-300 px-2.5 py-1 text-xs font-extrabold text-slate-800">
          <Medal className="h-3.5 w-3.5 text-slate-600" />
          Hạng 2 · Bạc
        </span>
      );
    }
    if (row.rewardBadge === 'BRONZE') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-300 px-2.5 py-1 text-xs font-extrabold text-orange-900">
          <Award className="h-3.5 w-3.5 text-orange-600" />
          Hạng 3 · Đồng
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--primary)]">
        <Star className="h-3.5 w-3.5" />
        Hạng {row.rank} · Chăm ngoan
      </span>
    );
  };

  return (
    <AdultSidebarLayout
      portalLabel={isTeacher ? 'Góc Giáo Viên' : 'Góc Phụ Huynh'}
      navItems={navItems}
      primaryAction={
        isTeacher
          ? undefined
          : {
              label: 'Bật Góc của bé',
              Icon: Sparkles,
              onClick: handleOpenChildMode,
            }
      }
    >
      {/* Tiêu đề + Bộ lọc gọn theo ngữ cảnh */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            {activeTab === 'mistakes'
              ? 'Câu con hay chọn nhầm'
              : isTeacher
                ? 'Thống kê & Thành tích lớp học'
                : 'Nhật Ký Hành Trình của con'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {activeTab === 'mistakes'
              ? 'Tổng hợp các tình huống con còn lúng túng để bố mẹ trò chuyện, gợi ý thêm ở nhà.'
              : isTeacher
                ? 'Theo dõi điểm thành tích thi đấu từng buổi học để khen thưởng và nắm tiến độ từng bé.'
                : 'Theo dõi hành trình khám phá quyền trẻ em và những điểm con làm tốt.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {report && report.classes.length > 0 && isTeacher && (
            <select
              aria-label="Lọc theo lớp học"
              value={filterClassId}
              onChange={(e) => {
                setFilterClassId(e.target.value);
                setFilterAssignmentId('');
                setFilterChildId('');
                setLeaderboardPage(1);
                setGardenPage(1);
              }}
              className="h-11 max-w-full sm:max-w-[210px] truncate rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)]"
            >
              <option value="">Tất cả lớp</option>
              {report.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.joinCode})
                </option>
              ))}
            </select>
          )}

          {isTeacher && report && (
            <select
              aria-label="Lọc theo trò chơi"
              value={filterAssignmentId}
              disabled={visibleAssignments.length === 0}
              onChange={(e) => {
                setFilterAssignmentId(e.target.value);
                setLeaderboardPage(1);
                setGardenPage(1);
              }}
              className="h-11 max-w-full sm:max-w-[220px] truncate rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)] disabled:opacity-65"
            >
              <option value="">
                {visibleAssignments.length > 0
                  ? `Tất cả trò chơi (${visibleAssignments.length})`
                  : 'Chưa có trò chơi (0)'}
              </option>
              {visibleAssignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                  {!filterClassId && a.className ? ` · ${a.className}` : ''}
                  {a.status !== 'ACTIVE' ? ` (${STATUS_TAG_LABEL[a.status]})` : ''}
                </option>
              ))}
            </select>
          )}

          {/* Luôn giữ bộ lọc học sinh kể cả khi lớp chưa có bé để thanh lọc không bị mất/nhảy bố cục */}
          {report && (
            <select
              aria-label="Lọc theo trẻ"
              value={filterChildId}
              disabled={visibleChildren.length === 0}
              onChange={(e) => {
                setFilterChildId(e.target.value);
                setLeaderboardPage(1);
              }}
              className="h-11 max-w-full sm:max-w-[210px] truncate rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)] disabled:opacity-65"
            >
              <option value="">
                {visibleChildren.length > 0
                  ? `Tất cả bé (${visibleChildren.length})`
                  : 'Chưa có học sinh (0)'}
              </option>
              {visibleChildren.map((c) => (
                <option key={c.childId} value={c.childId}>
                  {c.displayName} · {c.studentCode}
                </option>
              ))}
            </select>
          )}

          {isTeacher && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-4 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)] disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[var(--primary)]" />
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
          )}
        </div>
      </div>

      {/* Nội dung chính */}
      {loading ? (
        <div className="card-tactile rounded-3xl p-6 space-y-4 animate-pulse">
          <div className="h-16 rounded-2xl bg-[var(--surface-muted)]" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-28 rounded-2xl bg-[var(--surface-muted)]" />
            <div className="h-28 rounded-2xl bg-[var(--surface-muted)]" />
          </div>
        </div>
      ) : error || !report ? (
        <div className="card-tactile rounded-3xl p-6 text-center space-y-3">
          <p className="font-bold text-[var(--status-danger)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadJourney()}
            className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Tải lại
          </button>
        </div>
      ) : activeTab === 'mistakes' ? (
        <section className="card-tactile rounded-3xl p-5 sm:p-7">
          {report.frequentMistakes.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-sm text-[var(--text-secondary)]">
              Chưa có câu nào bé chọn nhầm. Khi bé chơi, hệ thống sẽ tự tổng hợp những tình huống
              cần bố mẹ trò chuyện thêm tại đây.
            </div>
          ) : (
            <ul className="space-y-3">
              {report.frequentMistakes.map((m) => (
                <li
                  key={m.questionId}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <AlertCircle className="h-5 w-5 text-[var(--accent-amber)] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-secondary)]">
                        {m.packTitle} · Câu #{m.orderIndex}
                      </p>
                      <p className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                        {m.promptText}
                      </p>
                    </div>
                  </div>
                  {m.wrongCount && m.wrongCount > 0 && (
                    <span className="shrink-0 rounded-full bg-[var(--accent-amber-soft)] px-3 py-1 text-xs font-extrabold text-amber-900">
                      Nhầm {m.wrongCount} lần
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="card-tactile rounded-3xl p-5 sm:p-8 space-y-8">
          {/* 3 chỉ số tổng quan sạch */}
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <div className="p-4 text-center sm:text-left">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Tỷ lệ đúng ngay lần đầu
              </p>
              <p className="text-2xl font-extrabold text-[var(--primary)] mt-0.5">
                {report.summary.firstTryAccuracyPct}%
              </p>
            </div>
            <div className="p-4 text-center sm:text-left">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Tổng câu đã hoàn thành
              </p>
              <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-0.5">
                {report.summary.totalAnswered}
              </p>
            </div>
            <div className="p-4 text-center sm:text-left">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Số phiên chơi / Số bé
              </p>
              <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-0.5">
                {report.summary.sessionsCount} phiên · {report.summary.childrenCount} bé
              </p>
            </div>
          </div>

          {/* Bảng Xếp Hạng Thành Tích & Khen Thưởng (Giáo viên dùng khen thưởng cuối buổi học) */}
          {isTeacher && (
            <div className="space-y-3.5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 mt-0.5">
                    <Trophy className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                      Bảng xếp hạng thành tích & khen thưởng
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Tính điểm: +10đ đúng ngay lần đầu · +5đ đúng khi chọn lại · +20đ hoàn thành
                      trò chơi (bằng điểm ưu tiên đúng lần đầu & nhanh hơn).
                    </p>
                  </div>
                </div>

                {report.leaderboard.length > 5 && (
                  <div className="relative w-full lg:w-64 shrink-0">
                    <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={leaderboardSearch}
                      onChange={(e) => {
                        setLeaderboardSearch(e.target.value);
                        setLeaderboardPage(1);
                      }}
                      placeholder="Tìm nhanh tên bé, mã HS..."
                      className="w-full h-10 rounded-full border-2 border-[var(--border-subtle)] bg-white pl-10 pr-4 text-xs sm:text-sm focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {report.leaderboard.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-secondary)]">
                  Chưa có học sinh nào trong phạm vi đang lọc.
                </div>
              ) : filteredLeaderboard.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-secondary)]">
                  Không tìm thấy học sinh nào khớp &ldquo;{leaderboardSearch}&rdquo;.
                </div>
              ) : (
                <>
                  {/* Danh sách thẻ xếp hạng gọn trên điện thoại (không cần kéo ngang) */}
                  <div className="space-y-2.5 md:hidden">
                    {pagedLeaderboard.map((row) => {
                      const avatar = resolveChildAvatar(row.avatarKey);
                      const AvatarIcon = avatar.Icon;
                      return (
                        <div
                          key={row.childId}
                          className="rounded-2xl border-2 border-[var(--border-subtle)] bg-white p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            {renderRewardBadge(row)}
                            <span className="text-lg font-extrabold text-[var(--primary)] shrink-0">
                              {row.totalScore} đ
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${avatar.bgClass} ${avatar.ringClass} ${avatar.textClass}`}
                            >
                              <AvatarIcon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                title={row.displayName}
                                className="font-extrabold text-[var(--text-primary)] truncate"
                              >
                                {row.displayName}
                              </p>
                              <p
                                title={`${row.studentCode}${row.className ? ` · ${row.className}` : ''}`}
                                className="text-xs text-[var(--text-secondary)] truncate"
                              >
                                {row.studentCode}
                                {row.className ? ` · ${row.className}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-center text-xs">
                            <div>
                              <p className="text-[var(--text-secondary)]">Đúng lần 1</p>
                              <p className="font-extrabold text-[var(--text-primary)]">
                                {row.firstTryAccuracyPct}%
                              </p>
                            </div>
                            <div>
                              <p className="text-[var(--text-secondary)]">Tốc độ TB</p>
                              <p className="font-extrabold text-[var(--text-primary)]">
                                {row.avgResponseTimeMs !== null
                                  ? `${(row.avgResponseTimeMs / 1000).toFixed(1)}s`
                                  : '—'}
                              </p>
                            </div>
                            <div>
                              <p className="text-[var(--text-secondary)]">Hoàn thành</p>
                              <p className="font-extrabold text-[var(--text-primary)]">
                                {row.completedGames} trò
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bảng đầy đủ trên Tablet / Desktop với table-fixed chống tràn tên dài */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border-2 border-[var(--border-subtle)] bg-white">
                    <table className="w-full text-left border-collapse table-fixed">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-extrabold text-[var(--text-secondary)]">
                          <th className="py-3 px-4 w-[20%]">Thứ hạng & Danh hiệu</th>
                          <th className="py-3 px-4 w-[32%]">Học sinh</th>
                          <th className="py-3 px-4 w-[13%] text-right">Điểm thành tích</th>
                          <th className="py-3 px-4 w-[15%] text-right">Đúng lần đầu</th>
                          <th className="py-3 px-4 w-[10%] text-right">Tốc độ TB</th>
                          <th className="py-3 px-4 w-[10%] text-right">Hoàn thành</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                        {pagedLeaderboard.map((row) => {
                          const avatar = resolveChildAvatar(row.avatarKey);
                          const AvatarIcon = avatar.Icon;
                          return (
                            <tr
                              key={row.childId}
                              className="hover:bg-[var(--bg-canvas)]/60 transition-colors"
                            >
                              <td className="py-3 px-4 whitespace-nowrap">
                                {renderRewardBadge(row)}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${avatar.bgClass} ${avatar.ringClass} ${avatar.textClass}`}
                                  >
                                    <AvatarIcon className="h-4.5 w-4.5" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p
                                      title={row.displayName}
                                      className="font-extrabold text-[var(--text-primary)] truncate"
                                    >
                                      {row.displayName}
                                    </p>
                                    <p
                                      title={`${row.studentCode}${row.className ? ` · ${row.className}` : ''}`}
                                      className="text-xs text-[var(--text-secondary)] truncate"
                                    >
                                      {row.studentCode}
                                      {row.className ? ` · ${row.className}` : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <span className="text-base font-extrabold text-[var(--primary)]">
                                  {row.totalScore} đ
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <span className="font-bold text-[var(--text-primary)]">
                                  {row.firstTryAccuracyPct}%
                                </span>
                                <span className="text-xs text-[var(--text-secondary)] ml-1">
                                  ({row.firstTryCorrect}/{row.totalAnswered})
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap text-xs font-bold text-[var(--text-secondary)]">
                                {row.avgResponseTimeMs !== null ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    {(row.avgResponseTimeMs / 1000).toFixed(1)}s
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-[var(--text-primary)]">
                                {row.completedGames} trò
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <PaginationBar
                    currentPage={safeLeaderboardPage}
                    totalItems={filteredLeaderboard.length}
                    pageSize={LEADERBOARD_PAGE_SIZE}
                    onPageChange={setLeaderboardPage}
                    itemLabel="học sinh"
                  />
                </>
              )}
            </div>
          )}

          {/* Tiến độ từng trò chơi (có tìm nhanh & phân trang khi lớp có nhiều trò chơi) */}
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                {isTeacher ? 'Tiến độ theo từng trò chơi của lớp' : 'Tiến độ các khu vườn'}
              </h2>
              {isTeacher && report.gardens.filter((g) => !g.isComingSoon).length > 6 && (
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={gardenSearch}
                    onChange={(e) => {
                      setGardenSearch(e.target.value);
                      setGardenPage(1);
                    }}
                    placeholder="Tìm tên trò chơi, tên lớp..."
                    className="w-full h-9 rounded-full border-2 border-[var(--border-subtle)] bg-white pl-10 pr-4 text-xs sm:text-sm focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {report.gardens.filter((g) => !g.isComingSoon).length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-sm text-[var(--text-secondary)]">
                Chưa có trò chơi nào được tạo cho lớp này.
              </div>
            ) : activeProgressGardens.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-sm text-[var(--text-secondary)]">
                Không có trò chơi nào khớp &ldquo;{gardenSearch}&rdquo;.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pagedProgressGardens.map((g) => {
                    const pct = Math.min(
                      100,
                      Math.round((g.completedQuestions / Math.max(1, g.totalQuestions)) * 100),
                    );
                    const Icon =
                      g.gameKey === 'safe_garden'
                        ? Shield
                        : g.gameKey === 'egg_picker'
                          ? Wind
                          : Heart;

                    return (
                      <div
                        key={g.assignmentId ?? g.gameKey}
                        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-white p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--primary)]">
                              <Icon className="h-5 w-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p
                                  title={g.gameName}
                                  className="font-extrabold text-[var(--text-primary)] truncate"
                                >
                                  {g.gameName}
                                </p>
                                {g.className && !filterClassId && (
                                  <span
                                    title={g.className}
                                    className="max-w-[110px] shrink-0 truncate rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary)]"
                                  >
                                    {g.className}
                                  </span>
                                )}
                                {g.status !== 'ACTIVE' && (
                                  <span className="shrink-0 rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
                                    {STATUS_TAG_LABEL[g.status]}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[var(--text-secondary)]">
                                TB {g.completedQuestions} / {g.totalQuestions} câu
                              </p>
                            </div>
                          </div>
                          <span className="text-sm font-extrabold text-[var(--primary)] shrink-0">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                          <div
                            className="h-full rounded-full bg-[var(--primary)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <PaginationBar
                  currentPage={safeGardenPage}
                  totalItems={activeProgressGardens.length}
                  pageSize={GARDENS_PAGE_SIZE}
                  onPageChange={setGardenPage}
                  itemLabel="trò chơi"
                />
              </>
            )}

            {/* Chip khu vườn sắp mở (cho Phụ huynh) */}
            {!isTeacher && report.gardens.some((g) => g.isComingSoon) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {report.gardens
                  .filter((g) => g.isComingSoon)
                  .map((g) => (
                    <span
                      key={g.gameKey}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      <Lock className="h-3 w-3" />
                      {g.gameName} · Sắp mở
                    </span>
                  ))}
              </div>
            )}
          </div>

          {/* Với Giáo viên: hiển thị câu trẻ hay chọn nhầm ngay trong mục Thống kê */}
          {isTeacher && (
            <div>
              <h2 className="text-lg font-extrabold text-[var(--text-primary)] mb-3">
                Câu trẻ hay chọn nhầm gần đây
              </h2>
              {report.frequentMistakes.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-sm text-[var(--text-secondary)]">
                  Chưa có câu nào trẻ chọn nhầm.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {report.frequentMistakes.map((m) => (
                    <li
                      key={m.questionId}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <AlertCircle className="h-5 w-5 text-[var(--accent-amber)] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--text-secondary)]">
                            {m.packTitle} · Câu #{m.orderIndex}
                          </p>
                          <p className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                            {m.promptText}
                          </p>
                        </div>
                      </div>
                      {m.wrongCount && m.wrongCount > 0 && (
                        <span className="shrink-0 rounded-full bg-[var(--accent-amber-soft)] px-3 py-1 text-xs font-extrabold text-amber-900">
                          Nhầm {m.wrongCount} lần
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {/* Modal chọn bé để Bật Góc của bé (chỉ dành cho Phụ huynh) */}
      {!isTeacher && showChildModeModal && report && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                Chọn bé để bật Góc của bé
              </h2>
              <button type="button" onClick={() => setShowChildModeModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Thiết bị sẽ khóa an toàn trong màn hình chơi của bé. Phụ huynh cần nhập mã PIN để quay
              lại bảng theo dõi.
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {report.children.map((c) => (
                <button
                  key={c.childId}
                  type="button"
                  disabled={enteringChildId !== null}
                  onClick={() => void handleStartChildMode(c.childId)}
                  className="w-full flex items-center justify-between rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-left hover:border-[var(--primary)]"
                >
                  <div>
                    <p className="font-extrabold text-[var(--text-primary)]">{c.displayName}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {c.fullName} · {c.studentCode}
                      {c.className ? ` · ${c.className}` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--primary)] px-3 py-1 text-xs font-extrabold text-white">
                    {enteringChildId === c.childId ? 'Đang mở...' : 'Bật ngay'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdultSidebarLayout>
  );
}
