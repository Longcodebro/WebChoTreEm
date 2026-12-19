import {
  Check,
  Copy,
  Gamepad2,
  GraduationCap,
  Link2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AdultSidebarLayout } from '../components/AdultSidebarLayout';
import { PaginationBar } from '../components/PaginationBar';
import { apiRequest, UserRole } from '../core/api';
import { CHILD_AVATARS, PIN_PICTURE_OPTIONS } from '../core/child-avatars';

interface AdminUserRow {
  id: string;
  email: string | null;
  role: UserRole;
  fullName: string;
  isActive: boolean;
  childProfile?: {
    studentCode: string;
    displayName: string;
    classroom?: { id: string; name: string; joinCode: string } | null;
  } | null;
  childLinks?: Array<{ parent: { id: string; fullName: string } }>;
  parentLinks?: Array<{ child: { id: string; fullName: string } }>;
}

interface AdminClassroom {
  id: string;
  name: string;
  joinCode: string;
  teacher: { id: string; fullName: string };
  _count: { children: number; assignments: number };
}

interface AdminGameTemplate {
  id: string;
  key: string;
  name: string;
  subtitle: string;
  iconKey: string;
  progressionType: 'LINEAR' | 'LEVEL_GROUPS' | 'THREE_STAGES';
  isComingSoon: boolean;
  sortOrder: number;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  TEACHER: 'Giáo viên',
  PARENT: 'Phụ huynh',
  CHILD: 'Trẻ em',
};

const USERS_PAGE_SIZE = 12;
const CLASSES_PAGE_SIZE = 9;

export function AdminPortalPage() {
  const [activeTab, setActiveTab] = useState<'users' | 'classes' | 'games'>('users');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [classes, setClasses] = useState<AdminClassroom[]>([]);
  const [games, setGames] = useState<AdminGameTemplate[]>([]);
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [userClassFilter, setUserClassFilter] = useState('');
  const [search, setSearch] = useState('');
  const [userPage, setUserPage] = useState(1);

  const [classSearch, setClassSearch] = useState('');
  const [classTeacherFilter, setClassTeacherFilter] = useState('');
  const [classPage, setClassPage] = useState(1);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [gameSearch, setGameSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal tạo/sửa Trò chơi (Game Template — thuộc thẩm quyền Admin)
  const [showGameModal, setShowGameModal] = useState(false);
  const [editingGame, setEditingGame] = useState<AdminGameTemplate | null>(null);
  const [gameKeyInput, setGameKeyInput] = useState('');
  const [gameNameInput, setGameNameInput] = useState('');
  const [gameSubtitleInput, setGameSubtitleInput] = useState('');
  const [gameIconInput, setGameIconInput] = useState('sparkles');
  const [gameProgressionInput, setGameProgressionInput] = useState<
    'LINEAR' | 'LEVEL_GROUPS' | 'THREE_STAGES'
  >('LINEAR');
  const [gameComingSoonInput, setGameComingSoonInput] = useState(false);
  const [gameSaving, setGameSaving] = useState(false);

  // Modal tạo tài khoản (tách riêng khỏi bảng để bảng luôn thoáng 100% — chống bóp 3 cột!)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createRole, setCreateRole] = useState<'TEACHER' | 'PARENT' | 'CHILD'>('CHILD');
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adultExitPin, setAdultExitPin] = useState('');
  const [childAvatarKey, setChildAvatarKey] = useState('rabbit');
  const [childAgeGroup, setChildAgeGroup] = useState<'3-6' | '6-8'>('3-6');
  const [childPinType, setChildPinType] = useState<'NONE' | 'ICON_SEQ' | 'PIN_4'>('NONE');
  const [childPinValue, setChildPinValue] = useState('');
  const [childIconSeq, setChildIconSeq] = useState<string[]>(['rabbit', 'star', 'apple']);
  const [classId, setClassId] = useState('');
  const [parentId, setParentId] = useState('');
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal tạo Lớp học mới & gán Giáo viên
  const [showClassModal, setShowClassModal] = useState(false);
  const [classNameInput, setClassNameInput] = useState('');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [classSaving, setClassSaving] = useState(false);

  // Modal liên kết Phụ huynh – Trẻ
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkParentId, setLinkParentId] = useState('');
  const [linkChildId, setLinkChildId] = useState('');
  const [linkSaving, setLinkSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, c, g] = await Promise.all([
        apiRequest<AdminUserRow[]>('/admin/users'),
        apiRequest<AdminClassroom[]>('/admin/classes'),
        apiRequest<AdminGameTemplate[]>('/games'),
      ]);
      setUsers(u);
      setClasses(c);
      setGames(g);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu quản trị.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormMsg(null);
    try {
      if (createRole === 'CHILD') {
        const resolvedPin =
          childPinType === 'ICON_SEQ'
            ? childIconSeq.join('-')
            : childPinType === 'PIN_4'
              ? childPinValue.trim()
              : undefined;
        if (childPinType === 'PIN_4' && (!resolvedPin || resolvedPin.length < 4)) {
          setFormMsg('Vui lòng nhập đủ 4 chữ số cho mã PIN của bé.');
          setSaving(false);
          return;
        }
        if (childPinType === 'ICON_SEQ' && childIconSeq.length < 3) {
          setFormMsg('Vui lòng chọn đủ 3 hình bí mật cho bé.');
          setSaving(false);
          return;
        }
        await apiRequest('/admin/users/child', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            displayName: displayName || fullName,
            avatarKey: childAvatarKey,
            ageGroup: childAgeGroup,
            pinType: childPinType,
            ...(resolvedPin ? { pin: resolvedPin } : {}),
            ...(classId ? { classId } : {}),
            ...(parentId ? { parentIds: [parentId] } : {}),
          }),
        });
      } else {
        await apiRequest('/admin/users/adult', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            password,
            role: createRole,
            ...(adultExitPin.trim() ? { exitPin: adultExitPin.trim() } : {}),
          }),
        });
      }
      setShowCreateModal(false);
      setFullName('');
      setDisplayName('');
      setEmail('');
      setPassword('');
      setAdultExitPin('');
      setChildPinValue('');
      setChildPinType('NONE');
      await loadData();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : 'Không tạo được tài khoản.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (row: AdminUserRow) => {
    try {
      await apiRequest(`/admin/users/${row.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.');
    }
  };

  const handleAssignChildClass = async (childId: string, nextClassId: string) => {
    if (!nextClassId) return;
    try {
      await apiRequest(`/admin/classes/${nextClassId}/children/${childId}`, {
        method: 'PATCH',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không chuyển lớp được cho trẻ.');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (userClassFilter) {
      const clsMatch =
        u.childProfile?.classroom?.id === userClassFilter ||
        classes.some((c) => c.id === userClassFilter && c.teacher.id === u.id);
      if (!clsMatch) return false;
    }
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      (u.email?.toLowerCase().includes(q) ?? false) ||
      (u.childProfile?.studentCode.toLowerCase().includes(q) ?? false) ||
      (u.childProfile?.displayName.toLowerCase().includes(q) ?? false)
    );
  });

  const safeUserPage = Math.min(
    userPage,
    Math.max(1, Math.ceil(filteredUsers.length / USERS_PAGE_SIZE)),
  );
  const pagedUsers = filteredUsers.slice(
    (safeUserPage - 1) * USERS_PAGE_SIZE,
    safeUserPage * USERS_PAGE_SIZE,
  );

  const filteredClasses = classes.filter((c) => {
    if (classTeacherFilter && c.teacher.id !== classTeacherFilter) return false;
    if (!classSearch.trim()) return true;
    const q = classSearch.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.joinCode.toLowerCase().includes(q) ||
      c.teacher.fullName.toLowerCase().includes(q)
    );
  });

  const safeClassPage = Math.min(
    classPage,
    Math.max(1, Math.ceil(filteredClasses.length / CLASSES_PAGE_SIZE)),
  );
  const pagedClasses = filteredClasses.slice(
    (safeClassPage - 1) * CLASSES_PAGE_SIZE,
    safeClassPage * CLASSES_PAGE_SIZE,
  );

  const filteredGames = games.filter((g) => {
    if (!gameSearch.trim()) return true;
    const q = gameSearch.trim().toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.key.toLowerCase().includes(q) ||
      g.subtitle.toLowerCase().includes(q)
    );
  });

  const handleCopyJoinCode = async (joinCode: string) => {
    try {
      await navigator.clipboard.writeText(joinCode);
      setCopiedCode(joinCode);
      window.setTimeout(() => setCopiedCode((prev) => (prev === joinCode ? null : prev)), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ clipboard không HTTPS
    }
  };

  /** Hiển thị gọn danh sách liên kết PH–Trẻ: tối đa 2 pill cắt gọn + badge "+N khác" kèm tooltip đầy đủ */
  const renderLinkBadges = (row: AdminUserRow) => {
    const isChild = row.childLinks && row.childLinks.length > 0;
    const isParent = row.parentLinks && row.parentLinks.length > 0;
    if (!isChild && !isParent) {
      return <span className="text-[var(--text-muted)]">—</span>;
    }
    const prefix = isChild ? 'PH:' : 'Con:';
    const names = isChild
      ? (row.childLinks ?? []).map((l) => l.parent.fullName)
      : (row.parentLinks ?? []).map((l) => l.child.fullName);
    const visible = names.slice(0, 2);
    const extra = names.length - visible.length;
    const fullTooltip = `${prefix} ${names.join(', ')}`;

    return (
      <div title={fullTooltip} className="flex flex-wrap items-center gap-1 max-w-[240px]">
        <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">{prefix}</span>
        {visible.map((name, i) => (
          <span
            key={`${name}-${i}`}
            className="inline-block max-w-[140px] truncate rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]"
          >
            {name}
          </span>
        ))}
        {extra > 0 && (
          <span className="inline-flex shrink-0 rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--primary)]">
            +{extra}
          </span>
        )}
      </div>
    );
  };

  const handleCreateClass = async (e: FormEvent) => {
    e.preventDefault();
    setClassSaving(true);
    setError(null);
    try {
      await apiRequest('/admin/classes', {
        method: 'POST',
        body: JSON.stringify({
          name: classNameInput.trim(),
          teacherId: classTeacherId,
        }),
      });
      setShowClassModal(false);
      setClassNameInput('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được lớp học.');
    } finally {
      setClassSaving(false);
    }
  };

  const handleLinkParentChild = async (e: FormEvent) => {
    e.preventDefault();
    setLinkSaving(true);
    setError(null);
    try {
      await apiRequest('/admin/links/parent-child', {
        method: 'POST',
        body: JSON.stringify({
          parentId: linkParentId,
          childId: linkChildId,
        }),
      });
      setShowLinkModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được liên kết phụ huynh – trẻ.');
    } finally {
      setLinkSaving(false);
    }
  };

  const openCreateGameModal = () => {
    setEditingGame(null);
    setGameKeyInput('');
    setGameNameInput('');
    setGameSubtitleInput('');
    setGameIconInput('sparkles');
    setGameProgressionInput('LINEAR');
    setGameComingSoonInput(false);
    setShowGameModal(true);
  };

  const openEditGameModal = (g: AdminGameTemplate) => {
    setEditingGame(g);
    setGameKeyInput(g.key);
    setGameNameInput(g.name);
    setGameSubtitleInput(g.subtitle);
    setGameIconInput(g.iconKey);
    setGameProgressionInput(g.progressionType);
    setGameComingSoonInput(g.isComingSoon);
    setShowGameModal(true);
  };

  const handleSaveGameTemplate = async (e: FormEvent) => {
    e.preventDefault();
    setGameSaving(true);
    setError(null);
    try {
      if (editingGame) {
        await apiRequest(`/games/${editingGame.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: gameNameInput.trim(),
            subtitle: gameSubtitleInput.trim(),
            iconKey: gameIconInput,
            progressionType: gameProgressionInput,
            isComingSoon: gameComingSoonInput,
          }),
        });
      } else {
        await apiRequest('/games', {
          method: 'POST',
          body: JSON.stringify({
            key: gameKeyInput.trim().toLowerCase(),
            name: gameNameInput.trim(),
            subtitle: gameSubtitleInput.trim(),
            iconKey: gameIconInput,
            progressionType: gameProgressionInput,
            isComingSoon: gameComingSoonInput,
          }),
        });
      }
      setShowGameModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được cấu hình trò chơi.');
    } finally {
      setGameSaving(false);
    }
  };

  const handleToggleGameComingSoon = async (g: AdminGameTemplate) => {
    try {
      await apiRequest(`/games/${g.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isComingSoon: !g.isComingSoon }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không cập nhật được trạng thái trò chơi.');
    }
  };

  const teacherCount = users.filter((u) => u.role === 'TEACHER').length;
  const parentCount = users.filter((u) => u.role === 'PARENT').length;
  const childCount = users.filter((u) => u.role === 'CHILD').length;
  const teachers = users.filter((u) => u.role === 'TEACHER');
  const parents = users.filter((u) => u.role === 'PARENT');
  const children = users.filter((u) => u.role === 'CHILD');

  return (
    <AdultSidebarLayout
      portalLabel="Cổng Quản Trị"
      navItems={[
        {
          id: 'users',
          label: 'Tài khoản',
          Icon: Users,
          active: activeTab === 'users',
          onClick: () => setActiveTab('users'),
        },
        {
          id: 'classes',
          label: `Lớp học (${classes.length})`,
          Icon: GraduationCap,
          active: activeTab === 'classes',
          onClick: () => setActiveTab('classes'),
        },
        {
          id: 'games',
          label: 'Trò chơi',
          Icon: Gamepad2,
          active: activeTab === 'games',
          onClick: () => setActiveTab('games'),
        },
      ]}
    >
      {activeTab === 'games' ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
                Quản lý Danh mục Trò chơi
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Admin quản lý khung trò chơi toàn hệ thống. Bài học, câu hỏi và thống kê từng lớp do
                Giáo viên phụ trách.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative w-full sm:w-56">
                <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={gameSearch}
                  onChange={(e) => setGameSearch(e.target.value)}
                  placeholder="Tìm trò chơi..."
                  className="w-full h-11 rounded-full border-2 border-[var(--border-subtle)] bg-white pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={openCreateGameModal}
                className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--primary)] px-5 text-xs sm:text-sm font-extrabold text-white whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Thêm trò chơi mới
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-[var(--status-danger-soft)] p-4 text-sm font-bold text-[var(--status-danger)]">
              {error}
            </div>
          )}

          {filteredGames.length === 0 ? (
            <div className="card-tactile rounded-3xl p-8 text-center text-sm text-[var(--text-secondary)]">
              Không tìm thấy khung trò chơi nào khớp từ khóa.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredGames.map((g) => (
                <div
                  key={g.id}
                  className="card-tactile rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex max-w-full truncate rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                          {g.key}
                        </span>
                        <h2
                          title={g.name}
                          className="text-lg font-extrabold text-[var(--text-primary)] mt-1 line-clamp-2 break-words"
                        >
                          {g.name}
                        </h2>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                          !g.isComingSoon
                            ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                            : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {!g.isComingSoon ? 'Đang mở' : 'Sắp mở'}
                      </span>
                    </div>
                    <p
                      title={g.subtitle}
                      className="text-sm text-[var(--text-secondary)] line-clamp-2 break-words"
                    >
                      {g.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => openEditGameModal(g)}
                      className="inline-flex flex-1 min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-3 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Chỉnh sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleGameComingSoon(g)}
                      className="inline-flex flex-1 min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-3 text-xs font-bold text-[var(--primary)] hover:border-[var(--primary)]"
                    >
                      {g.isComingSoon ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          Mở cho GV giao
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          Chuyển Sắp mở
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : activeTab === 'classes' ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
                Quản lý Lớp học
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Tìm nhanh mã lớp, giáo viên phụ trách và xem danh sách học sinh theo từng lớp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setClassTeacherId(teachers[0]?.id ?? '');
                setShowClassModal(true);
              }}
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--primary)] px-5 text-xs sm:text-sm font-extrabold text-white self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tạo lớp mới
            </button>
          </div>

          {error && (
            <div className="rounded-2xl bg-[var(--status-danger-soft)] p-4 text-sm font-bold text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <div className="card-tactile rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={classSearch}
                  onChange={(e) => {
                    setClassSearch(e.target.value);
                    setClassPage(1);
                  }}
                  placeholder="Tìm tên lớp, mã lớp, giáo viên..."
                  className="w-full h-10 rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              {teachers.length > 0 && (
                <select
                  aria-label="Lọc lớp theo giáo viên"
                  value={classTeacherFilter}
                  onChange={(e) => {
                    setClassTeacherFilter(e.target.value);
                    setClassPage(1);
                  }}
                  className="h-10 max-w-full sm:max-w-[220px] truncate rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-xs sm:text-sm font-bold text-[var(--text-primary)]"
                >
                  <option value="">Tất cả giáo viên ({teachers.length})</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-36 rounded-2xl bg-[var(--surface-muted)]" />
                ))}
              </div>
            ) : filteredClasses.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-8 text-center text-sm text-[var(--text-secondary)]">
                Chưa có lớp học nào khớp bộ lọc.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {pagedClasses.map((cls) => (
                    <article
                      key={cls.id}
                      className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4 flex flex-col justify-between gap-3.5 hover:border-[var(--primary)]/60 transition-colors"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--primary)]">
                              <GraduationCap className="h-4.5 w-4.5" />
                            </span>
                            <h2
                              title={cls.name}
                              className="text-base font-extrabold text-[var(--text-primary)] truncate"
                            >
                              {cls.name}
                            </h2>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyJoinCode(cls.joinCode)}
                            title="Sao chép mã lớp"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white border border-[var(--border-subtle)] px-2.5 py-1 font-mono text-xs font-extrabold text-[var(--primary)] hover:border-[var(--primary)]"
                          >
                            {cls.joinCode}
                            {copiedCode === cls.joinCode ? (
                              <Check className="h-3 w-3 text-[var(--status-success)]" />
                            ) : (
                              <Copy className="h-3 w-3 text-[var(--text-muted)]" />
                            )}
                          </button>
                        </div>

                        <p
                          title={cls.teacher.fullName}
                          className="text-xs font-semibold text-[var(--text-secondary)] truncate"
                        >
                          GV phụ trách:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {cls.teacher.fullName}
                          </strong>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          {cls._count.children} bé · {cls._count.assignments} trò chơi
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setUserClassFilter(cls.id);
                            setRoleFilter('CHILD');
                            setUserPage(1);
                            setActiveTab('users');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-white border border-[var(--border-subtle)] px-3 text-xs font-extrabold text-[var(--primary)] hover:border-[var(--primary)] shrink-0"
                        >
                          Xem học sinh
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                <PaginationBar
                  currentPage={safeClassPage}
                  totalItems={filteredClasses.length}
                  pageSize={CLASSES_PAGE_SIZE}
                  onPageChange={setClassPage}
                  itemLabel="lớp học"
                />
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
                Quản lý tài khoản
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1 text-xs font-bold text-[var(--text-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
                Admin quản lý Tài khoản, Lớp & Trò chơi
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setClassTeacherId(teachers[0]?.id ?? '');
                  setShowClassModal(true);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-4 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
              >
                <GraduationCap className="h-4 w-4 text-[var(--primary)]" />
                Tạo lớp
              </button>
              <button
                type="button"
                onClick={() => {
                  setLinkParentId(parents[0]?.id ?? '');
                  setLinkChildId(children[0]?.id ?? '');
                  setShowLinkModal(true);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-4 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
              >
                <Link2 className="h-4 w-4 text-[var(--accent-amber)]" />
                Liên kết PH–Trẻ
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormMsg(null);
                  setShowCreateModal(true);
                }}
                className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--primary)] px-5 text-xs sm:text-sm font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                Tạo tài khoản mới
              </button>
            </div>
          </div>

          {/* Thanh 4 chỉ số ngang gọn (hairline dividers) */}
          <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)] rounded-2xl border-2 border-[var(--border-subtle)] bg-white">
            {[
              { label: 'Giáo viên', count: teacherCount },
              { label: 'Phụ huynh', count: parentCount },
              { label: 'Trẻ em', count: childCount },
              { label: 'Lớp học', count: classes.length },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center justify-between px-5 py-4">
                <span className="text-sm font-semibold text-[var(--text-secondary)]">
                  {stat.label}
                </span>
                <span className="text-2xl font-extrabold text-[var(--text-primary)]">
                  {stat.count}
                </span>
              </div>
            ))}
          </div>

          {/* Bảng tài khoản có lọc Vai trò + lọc Lớp + Tìm kiếm + Phân trang + Mobile Cards */}
          <section className="card-tactile rounded-3xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'TEACHER', 'PARENT', 'CHILD', 'ADMIN'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRoleFilter(r);
                      setUserPage(1);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-colors ${
                      roleFilter === r
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {r === 'ALL' ? 'Tất cả' : ROLE_LABELS[r]}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {classes.length > 0 && (
                  <select
                    aria-label="Lọc tài khoản theo lớp"
                    value={userClassFilter}
                    onChange={(e) => {
                      setUserClassFilter(e.target.value);
                      setUserPage(1);
                    }}
                    className="h-10 w-full sm:max-w-[200px] truncate rounded-full border-2 border-[var(--border-subtle)] bg-white px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)]"
                  >
                    <option value="">Tất cả lớp ({classes.length})</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.joinCode})
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative sm:w-64">
                  <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setUserPage(1);
                    }}
                    placeholder="Tìm tên, email, mã HS..."
                    className="w-full min-h-10 rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className="p-6 space-y-3 animate-pulse">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-12 rounded-xl bg-[var(--surface-muted)]" />
                ))}
              </div>
            ) : error ? (
              <div className="p-8 text-center space-y-3">
                <p className="font-bold text-[var(--status-danger)]">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-bold text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                  Tải lại
                </button>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
                Không có tài khoản nào khớp bộ lọc.
              </div>
            ) : (
              <>
                {/* Danh sách thẻ gọn trên điện thoại (không phải kéo bảng ngang) */}
                <div className="divide-y divide-[var(--border-subtle)] md:hidden">
                  {pagedUsers.map((row) => (
                    <div key={row.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            title={row.fullName}
                            className="font-extrabold text-[var(--text-primary)] truncate"
                          >
                            {row.fullName}
                          </p>
                          <p
                            title={row.email || row.childProfile?.displayName || undefined}
                            className="text-xs text-[var(--text-secondary)] truncate"
                          >
                            {row.email || row.childProfile?.displayName || '—'}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                          {ROLE_LABELS[row.role]}
                        </span>
                      </div>

                      {row.childProfile && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Đổi lớp cho ${row.fullName}`}
                            value={row.childProfile.classroom?.id ?? ''}
                            onChange={(e) => void handleAssignChildClass(row.id, e.target.value)}
                            className="max-w-[190px] truncate rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-bold text-[var(--text-primary)]"
                          >
                            <option value="" disabled>
                              Chưa xếp lớp
                            </option>
                            {classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <span className="text-xs font-semibold text-[var(--text-secondary)]">
                            {row.childProfile.studentCode}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="min-w-0">{renderLinkBadges(row)}</div>
                        <div className="inline-flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              row.isActive
                                ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                                : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                            }`}
                          >
                            {row.isActive ? 'Hoạt động' : 'Tạm khóa'}
                          </span>
                          {row.role !== 'ADMIN' && (
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(row)}
                              aria-label={row.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)]"
                            >
                              {row.isActive ? (
                                <Lock className="h-4 w-4" />
                              ) : (
                                <Unlock className="h-4 w-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bảng Desktop có cố định độ rộng cột chống tràn khi tên/email/liên kết dài */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse table-fixed">
                    <thead>
                      <tr className="bg-[var(--surface-muted)]/70 text-xs font-extrabold text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                        <th className="py-3.5 px-5 w-[28%]">Người dùng</th>
                        <th className="py-3.5 px-3 w-[12%]">Vai trò</th>
                        <th className="py-3.5 px-3 w-[22%]">Lớp / Mã HS</th>
                        <th className="py-3.5 px-3 w-[22%]">Liên kết</th>
                        <th className="py-3.5 px-5 w-[16%] text-right">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                      {pagedUsers.map((row) => (
                        <tr key={row.id} className="hover:bg-[var(--bg-canvas)]/70">
                          <td className="py-3.5 px-5">
                            <p
                              title={row.fullName}
                              className="font-extrabold text-[var(--text-primary)] truncate"
                            >
                              {row.fullName}
                            </p>
                            <p
                              title={row.email || row.childProfile?.displayName || undefined}
                              className="text-xs text-[var(--text-secondary)] truncate"
                            >
                              {row.email || row.childProfile?.displayName || '—'}
                            </p>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--primary)] whitespace-nowrap">
                              {ROLE_LABELS[row.role]}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-xs font-semibold text-[var(--text-primary)]">
                            {row.childProfile ? (
                              <div className="flex items-center gap-1.5 min-w-0">
                                <select
                                  aria-label={`Đổi lớp cho ${row.fullName}`}
                                  title={row.childProfile.classroom?.name ?? 'Chưa xếp lớp'}
                                  value={row.childProfile.classroom?.id ?? ''}
                                  onChange={(e) =>
                                    void handleAssignChildClass(row.id, e.target.value)
                                  }
                                  className="min-w-0 flex-1 max-w-[140px] truncate rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs font-bold text-[var(--text-primary)]"
                                >
                                  <option value="" disabled>
                                    Chưa xếp lớp
                                  </option>
                                  {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                                <span className="text-[11px] text-[var(--text-secondary)] shrink-0">
                                  {row.childProfile.studentCode}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-xs text-[var(--text-secondary)]">
                            {renderLinkBadges(row)}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                                  row.isActive
                                    ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                                    : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                                }`}
                              >
                                {row.isActive ? 'Hoạt động' : 'Tạm khóa'}
                              </span>
                              {row.role !== 'ADMIN' && (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleActive(row)}
                                  aria-label={row.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                                >
                                  {row.isActive ? (
                                    <Lock className="h-3.5 w-3.5" />
                                  ) : (
                                    <Unlock className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 sm:px-5 pb-4 border-t border-[var(--border-subtle)]">
                  <PaginationBar
                    currentPage={safeUserPage}
                    totalItems={filteredUsers.length}
                    pageSize={USERS_PAGE_SIZE}
                    onPageChange={setUserPage}
                    itemLabel="tài khoản"
                  />
                </div>
              </>
            )}
          </section>
        </>
      )}

      {/* Modal tạo tài khoản (chỉ hiện khi bấm "+ Tạo tài khoản mới") */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                Tạo tài khoản mới
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-2">
                {(['CHILD', 'TEACHER', 'PARENT'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCreateRole(r)}
                    className={`min-h-10 rounded-xl border-2 text-xs font-extrabold ${
                      createRole === r
                        ? 'border-[var(--primary)] bg-[var(--surface-subtle)] text-[var(--primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Họ và tên đầy đủ</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                />
              </div>

              {createRole === 'CHILD' ? (
                <>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Biệt danh hiện trên màn chọn bé
                    </label>
                    <input
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="VD: Bé Bắp"
                      className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1.5">
                      Hình con vật đại diện (giúp bé 3–5 tuổi nhận ra mình)
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {CHILD_AVATARS.map((av) => {
                        const AvIcon = av.Icon;
                        const active = childAvatarKey === av.key;
                        return (
                          <button
                            key={av.key}
                            type="button"
                            onClick={() => setChildAvatarKey(av.key)}
                            className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 text-[11px] font-bold ${
                              active
                                ? 'border-[var(--primary)] bg-[var(--status-success-soft)]'
                                : 'border-[var(--border-subtle)] bg-white'
                            }`}
                          >
                            <span
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${av.bgClass} ${av.textClass}`}
                            >
                              <AvIcon className="h-4 w-4" />
                            </span>
                            <span>{av.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Nhóm tuổi</label>
                      <select
                        value={childAgeGroup}
                        onChange={(e) => setChildAgeGroup(e.target.value as '3-6' | '6-8')}
                        className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3 text-sm bg-white"
                      >
                        <option value="3-6">3–6 tuổi (Mầm non)</option>
                        <option value="6-8">6–8 tuổi (Tiểu học)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Kiểu mở khóa cho bé</label>
                      <select
                        value={childPinType}
                        onChange={(e) =>
                          setChildPinType(e.target.value as 'NONE' | 'ICON_SEQ' | 'PIN_4')
                        }
                        className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3 text-sm bg-white"
                      >
                        <option value="NONE">1 chạm (Khuyên dùng 3–5t)</option>
                        <option value="ICON_SEQ">3 hình con vật</option>
                        <option value="PIN_4">PIN 4 chữ số</option>
                      </select>
                    </div>
                  </div>

                  {childPinType === 'PIN_4' && (
                    <div>
                      <label className="block text-xs font-bold mb-1">Mã PIN 4 chữ số của bé</label>
                      <input
                        required
                        inputMode="numeric"
                        minLength={4}
                        maxLength={4}
                        value={childPinValue}
                        onChange={(e) =>
                          setChildPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="VD: 2580"
                        className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm font-bold tracking-widest"
                      />
                    </div>
                  )}

                  {childPinType === 'ICON_SEQ' && (
                    <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>Chuỗi 3 hình bí mật ({childIconSeq.length}/3)</span>
                        <button
                          type="button"
                          onClick={() => setChildIconSeq([])}
                          className="text-[var(--primary)] underline"
                        >
                          Chọn lại
                        </button>
                      </div>
                      <div className="flex gap-1.5 flex-wrap">
                        {PIN_PICTURE_OPTIONS.map((pic) => {
                          const PIcon = pic.Icon;
                          return (
                            <button
                              key={pic.id}
                              type="button"
                              disabled={childIconSeq.length >= 3}
                              onClick={() => setChildIconSeq((prev) => [...prev, pic.id])}
                              className={`inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-bold ${pic.bgClass} ${pic.textClass} disabled:opacity-50`}
                            >
                              <PIcon className="h-3.5 w-3.5" />
                              {pic.label}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Đã chọn:{' '}
                        {childIconSeq
                          .map((id) => PIN_PICTURE_OPTIONS.find((p) => p.id === id)?.label ?? id)
                          .join(' → ') || 'Chưa chọn'}
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold mb-1">Xếp vào lớp</label>
                    <select
                      value={classId}
                      onChange={(e) => setClassId(e.target.value)}
                      className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3 text-sm bg-white"
                    >
                      <option value="">-- Chọn lớp --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.joinCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Liên kết Phụ huynh</label>
                    <select
                      value={parentId}
                      onChange={(e) => setParentId(e.target.value)}
                      className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3 text-sm bg-white"
                    >
                      <option value="">-- Chọn phụ huynh (tùy chọn) --</option>
                      {parents.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold mb-1">Email đăng nhập</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Mật khẩu (≥ 8 ký tự)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Mã PIN thoát Góc của bé (4–8 số, tùy chọn)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      minLength={4}
                      maxLength={8}
                      value={adultExitPin}
                      onChange={(e) => setAdultExitPin(e.target.value)}
                      placeholder="VD: 2468"
                      className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                    />
                  </div>
                </>
              )}

              {formMsg && (
                <p className="text-xs font-bold text-[var(--status-danger)]">{formMsg}</p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="btn-tactile w-full min-h-12 rounded-full bg-[var(--primary)] text-sm font-extrabold text-white"
              >
                {saving ? 'Đang lưu...' : 'Tạo tài khoản'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal tạo Lớp học mới (tự sinh join_code) */}
      {showClassModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Tạo lớp học mới</h2>
              <button type="button" onClick={() => setShowClassModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClass} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">Tên lớp</label>
                <input
                  required
                  value={classNameInput}
                  onChange={(e) => setClassNameInput(e.target.value)}
                  placeholder="VD: Lớp Chồi 2"
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Giáo viên phụ trách</label>
                <select
                  required
                  value={classTeacherId}
                  onChange={(e) => setClassTeacherId(e.target.value)}
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.email})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={classSaving || teachers.length === 0}
                className="btn-tactile w-full min-h-12 rounded-full bg-[var(--primary)] text-sm font-extrabold text-white"
              >
                {classSaving ? 'Đang tạo...' : 'Tạo lớp & sinh mã lớp'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal liên kết Phụ huynh – Trẻ */}
      {showLinkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Liên kết Phụ huynh – Trẻ</h2>
              <button type="button" onClick={() => setShowLinkModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleLinkParentChild} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">Phụ huynh</label>
                <select
                  required
                  value={linkParentId}
                  onChange={(e) => setLinkParentId(e.target.value)}
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                >
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Trẻ em</label>
                <select
                  required
                  value={linkChildId}
                  onChange={(e) => setLinkChildId(e.target.value)}
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                >
                  {children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.childProfile?.displayName ?? c.fullName} ({c.childProfile?.studentCode})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={linkSaving || parents.length === 0 || children.length === 0}
                className="btn-tactile w-full min-h-12 rounded-full bg-[var(--primary)] text-sm font-extrabold text-white"
              >
                {linkSaving ? 'Đang lưu...' : 'Xác nhận liên kết'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Modal thêm / sửa Danh mục Trò chơi (Admin quản lý khung trò chơi) */}
      {showGameModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-[var(--border-subtle)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">
                {editingGame ? `Sửa trò chơi: ${editingGame.name}` : 'Thêm trò chơi mới'}
              </h2>
              <button type="button" onClick={() => setShowGameModal(false)} aria-label="Đóng">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGameTemplate} className="space-y-3.5">
              {!editingGame && (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Mã trò chơi (chữ thường, không dấu)
                  </label>
                  <input
                    required
                    value={gameKeyInput}
                    onChange={(e) => setGameKeyInput(e.target.value)}
                    placeholder="VD: music_garden"
                    className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">Tên hiển thị trò chơi</label>
                <input
                  required
                  value={gameNameInput}
                  onChange={(e) => setGameNameInput(e.target.value)}
                  placeholder="VD: Vườn âm nhạc"
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Mô tả ngắn</label>
                <input
                  required
                  value={gameSubtitleInput}
                  onChange={(e) => setGameSubtitleInput(e.target.value)}
                  placeholder="Khám phá âm thanh và quyền vui chơi..."
                  className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] px-3.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kiểu tiến trình</label>
                  <select
                    value={gameProgressionInput}
                    onChange={(e) =>
                      setGameProgressionInput(
                        e.target.value as 'LINEAR' | 'LEVEL_GROUPS' | 'THREE_STAGES',
                      )
                    }
                    className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                  >
                    <option value="LINEAR">Bong bóng / Tuyến tính</option>
                    <option value="LEVEL_GROUPS">Chia màn (Gắp trứng)</option>
                    <option value="THREE_STAGES">3 Chặng lớn lên</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Biểu tượng</label>
                  <select
                    value={gameIconInput}
                    onChange={(e) => setGameIconInput(e.target.value)}
                    className="w-full min-h-11 rounded-xl border-2 border-[var(--border-subtle)] bg-white px-3 text-sm"
                  >
                    <option value="shield">Khiên (An toàn)</option>
                    <option value="kite">Cánh diều (Vui chơi)</option>
                    <option value="heart">Trái tim (Chăm sóc)</option>
                    <option value="sparkles">Ngôi sao (Khác)</option>
                  </select>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={gameComingSoonInput}
                  onChange={(e) => setGameComingSoonInput(e.target.checked)}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                Đặt trạng thái "Sắp mở" (tạm ẩn khỏi danh sách giao bài của Giáo viên)
              </label>
              <button
                type="submit"
                disabled={gameSaving}
                className="btn-tactile w-full min-h-12 rounded-full bg-[var(--primary)] text-sm font-extrabold text-white"
              >
                {gameSaving ? 'Đang lưu...' : 'Lưu trò chơi'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AdultSidebarLayout>
  );
}
