import { ArrowRight, Eye, EyeOff, ShieldCheck, Sun } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../core/auth-context';

export function AdultLoginPage() {
  const navigate = useNavigate();
  const { loginAdult } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await loginAdult(email, password);
      if (user.role === 'ADMIN') {
        navigate('/dashboard/admin', { replace: true });
      } else {
        navigate('/dashboard/journey', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email hoặc mật khẩu không đúng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[var(--bg-canvas)] to-[var(--bg-sunlight-end)] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] bg-white shadow-lg">
        {/* Cột trái: Tranh khu vườn thật ấm áp + thông báo phân quyền */}
        <div className="md:col-span-5 bg-[var(--surface-hero)]/70 p-6 sm:p-8 flex flex-col justify-between gap-6 border-b-2 md:border-b-0 md:border-r-2 border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center gap-2.5 mb-5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[var(--border-subtle)] text-[var(--accent-amber)]">
                <Sun className="h-5 w-5" />
              </span>
              <span className="text-lg font-extrabold text-[var(--primary)]">
                Vườn Quyền Của Bé
              </span>
            </div>

            <h1 className="text-2xl font-extrabold leading-tight text-[var(--text-primary)] mb-3">
              Đồng hành cùng hành trình lớn khôn của bé
            </h1>
            <img
              src="/assets/games/game3-care-garden-bg.webp"
              alt="Khu vườn quyền của bé"
              className="w-full h-40 object-cover rounded-2xl border-2 border-white shadow-sm"
            />
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-white/90 border border-[var(--border-subtle)] p-3.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            <ShieldCheck className="h-5 w-5 text-[var(--primary)] shrink-0 mt-0.5" />
            <span>
              Tài khoản Quản trị viên, Giáo viên và Phụ huynh do <strong>Admin</strong> tạo và phân
              quyền tập trung (không mở đăng ký công khai).
            </span>
          </div>
        </div>

        {/* Cột phải: Form đăng nhập sạch */}
        <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <h2 className="text-2xl font-extrabold text-[var(--text-primary)] mb-1">
            Đăng nhập tài khoản
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-6">
            Quản trị viên · Giáo viên · Phụ huynh
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="adult-email" className="block text-sm font-bold mb-1.5">
                Email
              </label>
              <input
                id="adult-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="giaovien@vuonquyencuabe.vn"
                className="w-full min-h-12 rounded-2xl border-2 border-[var(--border-subtle)] px-4 text-base focus:border-[var(--primary)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adult-password" className="block text-sm font-bold mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="adult-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="w-full min-h-12 rounded-2xl border-2 border-[var(--border-subtle)] px-4 pr-12 text-base focus:border-[var(--primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--primary)]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-danger)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile w-full min-h-13 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--primary)] text-base font-extrabold text-white disabled:opacity-60"
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          {/* Gợi ý nhanh tài khoản mẫu ở môi trường dev */}
          {import.meta.env.DEV && (
            <div className="mt-5 rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <p className="text-xs font-bold text-[var(--text-secondary)] mb-2">
                Điền nhanh tài khoản thử nghiệm (Dev):
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Admin', e: 'admin@vuonquyencuabe.vn', p: 'Admin123!' },
                  { label: 'Giáo viên', e: 'giaovien@vuonquyencuabe.vn', p: 'Teacher123!' },
                  { label: 'Phụ huynh', e: 'phuhuynh@vuonquyencuabe.vn', p: 'Parent123!' },
                ].map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => {
                      setEmail(acc.e);
                      setPassword(acc.p);
                    }}
                    className="rounded-full border border-[var(--border-strong)] bg-white px-3 py-1 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--primary)]"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] text-center">
            <Link
              to="/play/join"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-[var(--border-subtle)] bg-[var(--surface-hero)]/60 px-6 py-2 text-sm font-extrabold text-[var(--text-primary)] hover:border-[var(--primary)]"
            >
              Vào lớp học bằng Mã lớp
              <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
