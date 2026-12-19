import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Delete,
  KeyRound,
  Lock,
  Search,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../core/api';
import { audioManager } from '../core/audio-manager';
import { useAuth } from '../core/auth-context';
import { PIN_PICTURE_OPTIONS, resolveChildAvatar } from '../core/child-avatars';

interface LookupChild {
  childId: string;
  displayName: string;
  avatarKey: string;
  pinType: 'NONE' | 'PIN_4' | 'ICON_SEQ';
}

interface LookupClassResponse {
  classId: string;
  className: string;
  joinCode: string;
  children: LookupChild[];
}

const CHILD_CARDS_PER_PAGE = 9;

export function ChildJoinPage() {
  const navigate = useNavigate();
  const { loginChild } = useAuth();

  // Chỉ điền sẵn mã lớp mẫu ở môi trường phát triển cục bộ
  const [joinCode, setJoinCode] = useState(import.meta.env.DEV ? 'LA8K2M' : '');
  const [classData, setClassData] = useState<LookupClassResponse | null>(null);
  const [selectedChild, setSelectedChild] = useState<LookupChild | null>(null);
  const [childSearch, setChildSearch] = useState('');
  const [childPage, setChildPage] = useState(1);
  const [pin, setPin] = useState('');
  const [iconSeq, setIconSeq] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<LookupClassResponse>('/auth/child/lookup-class', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ joinCode: joinCode.trim().toUpperCase() }),
      });
      setClassData(data);
      setSelectedChild(null);
      setChildSearch('');
      setChildPage(1);
      setPin('');
      setIconSeq([]);
      audioManager.speak(
        `Chào mừng các bé đến với ${data.className}! Bé hãy chạm vào con vật của mình để vào vườn chơi nhé!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tìm thấy mã lớp này.');
    } finally {
      setLoading(false);
    }
  };

  const handleEnterGarden = async (child: LookupChild, enteredPin?: string) => {
    if (!classData) return;
    setLoading(true);
    setError(null);
    try {
      await loginChild(classData.joinCode, child.childId, enteredPin);
      audioManager.playCorrect();
      navigate('/play', { replace: true });
    } catch (err) {
      audioManager.playWrong();
      setPin('');
      setIconSeq([]);
      const msg = err instanceof Error ? err.message : 'Chưa vào được vườn, bé thử lại nhé!';
      setError(msg);
      audioManager.speak('Ôi, mật khẩu chưa đúng rồi! Bé chọn lại nhé!');
    } finally {
      setLoading(false);
    }
  };

  const handleTapDigit = (digit: string) => {
    if (!selectedChild || loading || pin.length >= 4) return;
    audioManager.playPop();
    const next = `${pin}${digit}`;
    setPin(next);
    if (next.length === 4) {
      void handleEnterGarden(selectedChild, next);
    }
  };

  const handleTapPicture = (picId: string, label: string) => {
    if (!selectedChild || loading || iconSeq.length >= 3) return;
    audioManager.playPop();
    audioManager.speak(label);
    const next = [...iconSeq, picId];
    setIconSeq(next);
    if (next.length === 3) {
      void handleEnterGarden(selectedChild, next.join('-'));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[var(--bg-canvas)] to-[var(--bg-sunlight-end)] flex flex-col">
      {/* Thanh trên sạch gọn */}
      <header className="bg-white/95 border-b-2 border-[var(--border-subtle)] px-4 sm:px-6 h-18 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
            <Sun className="h-6 w-6" />
          </span>
          <span className="text-base sm:text-lg font-extrabold text-[var(--primary)] truncate">
            Vườn Quyền Của Bé
          </span>
        </div>

        <Link
          to="/login"
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--border-subtle)] bg-white px-4 py-1.5 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
        >
          <Lock className="h-4 w-4 text-[var(--primary)]" />
          <span>Đăng nhập</span>
        </Link>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:py-12 flex flex-col justify-center">
        {!classData ? (
          <div className="card-tactile rounded-3xl p-6 sm:p-10">
            <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
              <img
                src="/assets/games/sprite-kid.png"
                alt="Bạn nhỏ Vườn Quyền Của Bé"
                className="h-28 w-auto object-contain shrink-0"
              />
              <div className="text-center sm:text-left">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] mb-2">
                  Bé vào vườn chơi nào!
                </h1>
                <p className="text-sm sm:text-base text-[var(--text-secondary)]">
                  Cô giáo hoặc bố mẹ nhập mã lớp học để mở danh sách thẻ hình con vật cho bé chọn.
                  {import.meta.env.DEV && (
                    <>
                      {' '}
                      (Mẫu dev: <strong className="text-[var(--primary)]">LA8K2M</strong>)
                    </>
                  )}
                </p>
              </div>
            </div>

            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label
                  htmlFor="join-code-input"
                  className="block text-sm font-bold text-[var(--text-primary)] mb-2"
                >
                  Mã lớp học
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="join-code-input"
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Nhập mã 6 ký tự..."
                    className="flex-1 min-h-14 rounded-2xl border-2 border-[var(--border-subtle)] bg-white px-4 text-xl font-extrabold tracking-widest uppercase text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-tactile inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-7 text-base font-extrabold text-white disabled:opacity-60"
                  >
                    {loading ? 'Đang tìm...' : 'Tìm lớp'}
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-2xl bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-danger)]">
                  {error}
                </div>
              )}
            </form>
          </div>
        ) : (
          <div className="card-tactile rounded-3xl p-5 sm:p-8">
            {/* Thanh mã lớp với nút Đổi lớp đạt chuẩn >= 48px */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--surface-subtle)] px-4 py-2 mb-6">
              <div className="text-sm sm:text-base font-bold text-[var(--primary)]">
                {classData.className} · Mã:{' '}
                <span className="tracking-wider">{classData.joinCode}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setClassData(null);
                  setSelectedChild(null);
                  setPin('');
                  setIconSeq([]);
                  setError(null);
                }}
                className="inline-flex min-h-12 items-center px-3 rounded-xl text-sm font-bold text-[var(--text-secondary)] underline hover:text-[var(--primary)]"
              >
                Đổi lớp
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
                Chọn hình của bé!
              </h1>
              <button
                type="button"
                onClick={() =>
                  audioManager.speak(
                    'Bé hãy chạm vào thẻ hình con vật của mình để vào vườn chơi nhé!',
                  )
                }
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent-amber-soft)] border-2 border-[var(--accent-amber)]/40 px-4 py-2 text-sm font-extrabold text-amber-950"
              >
                <Volume2 className="h-5 w-5 text-[var(--accent-amber)]" />
                Nghe hướng dẫn
              </button>
            </div>

            {classData.children.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-8 text-center text-[var(--text-secondary)]">
                Lớp này chưa có hồ sơ bé nào. Nhờ Quản trị viên thêm bé vào lớp trước nhé.
              </div>
            ) : (
              (() => {
                const filteredChildren = classData.children.filter((c) => {
                  const kw = childSearch.trim().toLowerCase();
                  if (!kw) return true;
                  return c.displayName.toLowerCase().includes(kw);
                });
                const totalChildPages = Math.max(
                  1,
                  Math.ceil(filteredChildren.length / CHILD_CARDS_PER_PAGE),
                );
                const safeChildPage = Math.min(childPage, totalChildPages);
                const pagedChildren = filteredChildren.slice(
                  (safeChildPage - 1) * CHILD_CARDS_PER_PAGE,
                  safeChildPage * CHILD_CARDS_PER_PAGE,
                );

                return (
                  <div className="space-y-4 mb-6">
                    {/* Khi lớp đông (> 9 bé), thêm ô tìm nhanh cho cô giáo gõ hỗ trợ bé */}
                    {classData.children.length > CHILD_CARDS_PER_PAGE && (
                      <div className="relative max-w-xs">
                        <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={childSearch}
                          onChange={(e) => {
                            setChildSearch(e.target.value);
                            setChildPage(1);
                          }}
                          placeholder={`Tìm tên bé (${classData.children.length} bé)...`}
                          className="w-full h-11 rounded-full border-2 border-[var(--border-subtle)] bg-white pl-10 pr-4 text-sm focus:border-[var(--primary)] focus:outline-none"
                        />
                      </div>
                    )}

                    {pagedChildren.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
                        Không thấy bé nào tên &ldquo;{childSearch}&rdquo;.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                        {pagedChildren.map((child) => {
                          const active = selectedChild?.childId === child.childId;
                          const avatar = resolveChildAvatar(child.avatarKey);
                          const AvatarIcon = avatar.Icon;

                          return (
                            <div
                              key={child.childId}
                              className={`relative rounded-3xl border-2 transition-all ${
                                active
                                  ? 'border-[var(--primary)] bg-[var(--status-success-soft)] shadow-[0_3px_0_var(--primary)]'
                                  : 'card-tactile card-tactile-interactive'
                              }`}
                            >
                              {/* Nút loa riêng giúp bé chưa biết đọc nghe tên thẻ trước khi chọn */}
                              <button
                                type="button"
                                aria-label={`Nghe tên ${child.displayName}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  audioManager.speak(`${child.displayName}, bạn ${avatar.label}`);
                                }}
                                className="absolute right-2 top-2 z-10 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/95 border border-[var(--border-subtle)] text-[var(--accent-amber)] shadow-sm hover:scale-105"
                              >
                                <Volume2 className="h-5 w-5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedChild(child);
                                  setPin('');
                                  setIconSeq([]);
                                  setError(null);
                                  audioManager.playPop();
                                  if (child.pinType === 'NONE') {
                                    void handleEnterGarden(child);
                                  } else if (child.pinType === 'ICON_SEQ') {
                                    audioManager.speak(
                                      `Chào ${child.displayName}! Bé hãy chạm 3 hình bí mật để mở vườn nhé!`,
                                    );
                                  } else {
                                    audioManager.speak(
                                      `Chào ${child.displayName}! Bé bấm 4 số bí mật để vào vườn nhé!`,
                                    );
                                  }
                                }}
                                className="flex w-full h-full flex-col items-center justify-center p-4 pt-7 min-h-44 rounded-3xl focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
                              >
                                <span
                                  className={`mb-3 inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 shadow-sm ${avatar.bgClass} ${avatar.ringClass} ${avatar.textClass}`}
                                >
                                  <AvatarIcon className="h-10 w-10" />
                                </span>
                                <span
                                  title={child.displayName}
                                  className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] text-center line-clamp-2 break-words w-full leading-snug"
                                >
                                  {child.displayName}
                                </span>
                                {child.pinType !== 'NONE' && (
                                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)]">
                                    <KeyRound className="h-3.5 w-3.5" />
                                    {child.pinType === 'ICON_SEQ' ? 'Khóa hình' : 'Khóa số'}
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Chuyển trang lớn >= 56px khi lớp có trên 9 bé */}
                    {totalChildPages > 1 && (
                      <div className="flex items-center justify-center gap-4 pt-1">
                        <button
                          type="button"
                          disabled={safeChildPage <= 1}
                          onClick={() => {
                            audioManager.playPop();
                            setChildPage(safeChildPage - 1);
                          }}
                          aria-label="Trang trước"
                          className="card-tactile card-tactile-interactive inline-flex h-14 min-w-14 items-center justify-center gap-1 rounded-full px-4 text-sm font-extrabold text-[var(--primary)] disabled:opacity-35 disabled:pointer-events-none"
                        >
                          <ChevronLeft className="h-5 w-5" />
                          <span className="hidden sm:inline">Trước</span>
                        </button>
                        <span className="text-sm font-extrabold text-[var(--text-secondary)]">
                          Trang {safeChildPage} / {totalChildPages}
                        </span>
                        <button
                          type="button"
                          disabled={safeChildPage >= totalChildPages}
                          onClick={() => {
                            audioManager.playPop();
                            setChildPage(safeChildPage + 1);
                          }}
                          aria-label="Trang sau"
                          className="card-tactile card-tactile-interactive inline-flex h-14 min-w-14 items-center justify-center gap-1 rounded-full px-4 text-sm font-extrabold text-[var(--primary)] disabled:opacity-35 disabled:pointer-events-none"
                        >
                          <span className="hidden sm:inline">Sau</span>
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            )}

            {/* Mật khẩu hình ảnh (ICON_SEQ) thân thiện cho trẻ 3–5 tuổi */}
            {selectedChild && selectedChild.pinType === 'ICON_SEQ' && (
              <div className="rounded-3xl bg-[var(--surface-hero)] border-2 border-[var(--border-subtle)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-base font-extrabold text-[var(--text-primary)]">
                    Chạm 3 hình bí mật của {selectedChild.displayName}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIconSeq([])}
                    aria-label="Xóa hình đã chọn"
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white border-2 border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* 3 ô hiển thị hình bé vừa chạm */}
                <div className="flex items-center justify-center gap-3">
                  {[0, 1, 2].map((slot) => {
                    const picked = PIN_PICTURE_OPTIONS.find((p) => p.id === iconSeq[slot]);
                    const PickedIcon = picked?.Icon;
                    return (
                      <span
                        key={slot}
                        className={`inline-flex h-16 w-16 items-center justify-center rounded-2xl border-2 ${
                          picked
                            ? `${picked.bgClass} border-[var(--primary)] ${picked.textClass}`
                            : 'border-dashed border-[var(--border-strong)] bg-white/80'
                        }`}
                      >
                        {PickedIcon && <PickedIcon className="h-8 w-8" />}
                      </span>
                    );
                  })}
                </div>

                {/* 6 nút hình lớn >= 72px dễ chạm */}
                <div className="grid grid-cols-3 gap-3">
                  {PIN_PICTURE_OPTIONS.map((opt) => {
                    const PicIcon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={loading}
                        onClick={() => handleTapPicture(opt.id, opt.label)}
                        className={`card-tactile card-tactile-interactive flex flex-col items-center justify-center gap-1 rounded-2xl p-3 min-h-20 ${opt.bgClass}`}
                      >
                        <PicIcon className={`h-8 w-8 ${opt.textClass}`} />
                        <span className="text-xs font-extrabold text-[var(--text-primary)]">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bàn phím số lớn (PIN_4) thay cho bàn phím nhỏ hệ thống */}
            {selectedChild && selectedChild.pinType === 'PIN_4' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleEnterGarden(selectedChild, pin);
                }}
                className="rounded-3xl bg-[var(--surface-hero)] border-2 border-[var(--border-subtle)] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="child-pin-input"
                    className="text-base font-extrabold text-[var(--text-primary)]"
                  >
                    Mã bí mật của {selectedChild.displayName}
                    {import.meta.env.DEV && (
                      <span className="ml-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                        (dev: 1234)
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={() => setPin((p) => p.slice(0, -1))}
                    aria-label="Xóa 1 số"
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-full bg-white border-2 border-[var(--border-subtle)] px-3.5 text-xs font-bold text-[var(--text-secondary)]"
                  >
                    <Delete className="h-4 w-4" />
                    Xóa
                  </button>
                </div>

                {/* Vẫn giữ input để hỗ trợ bàn phím vật lý / test tự động, kèm 4 chấm tròn trực quan */}
                <input
                  id="child-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-14 rounded-2xl border-2 border-[var(--border-subtle)] bg-white px-4 text-center text-2xl font-extrabold tracking-[0.5em] focus:border-[var(--primary)] focus:outline-none"
                />

                {/* Bàn phím số to rõ cho iPad / Điện thoại */}
                <div className="grid grid-cols-5 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={loading}
                      onClick={() => handleTapDigit(digit)}
                      className="card-tactile card-tactile-interactive min-h-13 rounded-2xl text-xl font-extrabold text-[var(--text-primary)]"
                    >
                      {digit}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading || pin.length < 4}
                  className="btn-tactile w-full inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-6 text-base font-extrabold text-white disabled:opacity-50"
                >
                  <Sparkles className="h-5 w-5" />
                  {loading ? 'Đang vào...' : 'Vào vườn chơi!'}
                </button>
              </form>
            )}

            {error && (
              <div className="mt-4 rounded-2xl bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-danger)]">
                {error}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
