import {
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

export function AdminPortalPage() {
  const [activeTab, setActiveTab] = useState<'users' | 'games'>('users');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [classes, setClasses] = useState<AdminClassroom[]>([]);
  const [games, setGames] = useState<AdminGameTemplate[]>([]);
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [search, setSearch] = useState('');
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
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      (u.email?.toLowerCase().includes(q) ?? false) ||
      (u.childProfile?.studentCode.toLowerCase().includes(q) ?? false) ||
      (u.childProfile?.displayName.toLowerCase().includes(q) ?? false)
    );
  });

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
          label: 'Tài khoản & Lớp',
          Icon: Users,
          active: activeTab === 'users',
          onClick: () => setActiveTab('users'),
        },
        {
          id: 'games',
          label: 'Quản lý Trò chơi',
          Icon: Gamepad2,
          active: activeTab === 'games',
          onClick: () => setActiveTab('games'),
        },
      ]}
    >
      {activeTab === 'games' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
                Quản lý Danh mục Trò chơi
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Admin quản lý khung trò chơi toàn hệ thống. Bài học, câu hỏi và thống kê từng lớp do
                Giáo viên phụ trách.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateGameModal}
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--primary)] px-5 text-xs sm:text-sm font-extrabold text-white"
            >
              <Plus className="h-4 w-4" />
              Thêm trò chơi mới
            </button>
          </div>

          {error && (
            <div className="rounded-2xl bg-[var(--status-danger-soft)] p-4 text-sm font-bold text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {games.map((g) => (
              <div
                key={g.id}
                className="card-tactile rounded-3xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                        {g.key}
                      </span>
                      <h2 className="text-lg font-extrabold text-[var(--text-primary)] mt-1">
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
                  <p className="text-sm text-[var(--text-secondary)]">{g.subtitle}</p>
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
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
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

          {/* Thẻ danh sách lớp học kèm Mã lớp */}
          {classes.length > 0 && (
            <div className="flex flex-wrap gap-2.5">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="inline-flex items-center gap-2 rounded-2xl border-2 border-[var(--border-subtle)] bg-white px-4 py-2 text-xs sm:text-sm"
                >
                  <GraduationCap className="h-4 w-4 text-[var(--primary)]" />
                  <span className="font-extrabold text-[var(--text-primary)]">{cls.name}</span>
                  <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono font-bold text-[var(--primary)]">
                    {cls.joinCode}
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    · GV: {cls.teacher.fullName} ({cls._count.children} bé)
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Bảng tài khoản rộng rãi không bị cắt cột */}
          <section className="card-tactile rounded-3xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'TEACHER', 'PARENT', 'CHILD', 'ADMIN'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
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

              <div className="relative sm:w-64">
                <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên, email, mã HS..."
                  className="w-full min-h-10 rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                />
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
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-muted)]/70 text-xs font-extrabold text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                      <th className="py-3.5 px-5 whitespace-nowrap">Người dùng</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Vai trò</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Lớp / Mã HS</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Liên kết</th>
                      <th className="py-3.5 px-5 text-right whitespace-nowrap">
                        Trạng thái & Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                    {filteredUsers.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--bg-canvas)]/70">
                        <td className="py-4 px-5">
                          <p className="font-extrabold text-[var(--text-primary)]">
                            {row.fullName}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {row.email || row.childProfile?.displayName || '—'}
                          </p>
                        </td>
                        <td className="py-4 px-4">
                          <span className="inline-flex rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-bold text-[var(--primary)]">
                            {ROLE_LABELS[row.role]}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                          {row.childProfile ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label={`Đổi lớp cho ${row.fullName}`}
                                value={row.childProfile.classroom?.id ?? ''}
                                onChange={(e) =>
                                  void handleAssignChildClass(row.id, e.target.value)
                                }
                                className="rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs font-bold text-[var(--text-primary)]"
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
                              <span className="text-xs text-[var(--text-secondary)]">
                                {row.childProfile.studentCode}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-[var(--text-secondary)]">
                          {row.childLinks && row.childLinks.length > 0
                            ? `PH: ${row.childLinks.map((l) => l.parent.fullName).join(', ')}`
                            : row.parentLinks && row.parentLinks.length > 0
                              ? `Con: ${row.parentLinks.map((l) => l.child.fullName).join(', ')}`
                              : '—'}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center gap-2.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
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
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                              >
                                {row.isActive ? (
                                  <Lock className="h-4 w-4" />
                                ) : (
                                  <Unlock className="h-4 w-4" />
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
