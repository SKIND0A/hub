import { useState } from 'react';
import { ArrowRight, Film, Lock, User } from 'lucide-react';
import { api } from '../api/client';
import type { PublicUser } from '../types/media';

interface LoginViewProps {
  onAuthenticated: (user: PublicUser) => void;
}

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim().replace(/^@+/, '');
    if (!cleanUsername || !password) {
      setError('Введите ник и пароль');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const user = await api.login(cleanUsername, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="glass-surface w-full max-w-[420px] p-7">
        {/* Brand Header */}
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Кинохаб
            </h1>
            <p className="text-xs text-[var(--text-muted)]">Закрытый медиа-трекер друзей</p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-text)]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Ник
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
              <input
                id="login-username"
                type="text"
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Введите ник"
                className="kh-input w-full py-2.5 pl-10 pr-3.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Пароль
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                className="kh-input w-full py-2.5 pl-10 pr-3.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="kh-btn-primary mt-2 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-60"
          >
            {submitting ? 'Входим…' : 'Войти в Кинохаб'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
