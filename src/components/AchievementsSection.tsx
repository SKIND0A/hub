import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  CheckCircle2,
  Coffee,
  Compass,
  Crown,
  Feather,
  Film,
  Flame,
  Gem,
  Globe,
  Heart,
  Lock,
  MessageSquareText,
  Moon,
  Palette,
  Popcorn,
  Skull,
  Smile,
  Sparkles,
  Star,
  Sun,
  Swords,
  Ticket,
  Trophy,
  Tv,
  Zap,
} from 'lucide-react';
import type { HubUserStats, PublicUser } from '../types/media';
import {
  ACHIEVEMENT_GROUP_LABELS,
  ACHIEVEMENT_TIER_LABELS,
  EMPTY_USER_STATS,
  evaluateAchievements,
  getClubRankTitle,
  type AchievementGroup,
  type AchievementIconId,
  type AchievementTier,
} from '../data/achievements';
import { UserSignatureIcon } from './UserBadge';

interface AchievementsSectionProps {
  users: PublicUser[];
  currentUserId: string;
  userStats: HubUserStats[];
}

const ICON_MAP: Record<AchievementIconId, typeof Trophy> = {
  ticket: Ticket,
  popcorn: Popcorn,
  moon: Moon,
  film: Film,
  crown: Crown,
  tv: Tv,
  coffee: Coffee,
  zap: Zap,
  trophy: Trophy,
  sparkles: Sparkles,
  heart: Heart,
  swords: Swords,
  flame: Flame,
  sun: Sun,
  smile: Smile,
  palette: Palette,
  star: Star,
  gem: Gem,
  skull: Skull,
  message: MessageSquareText,
  feather: Feather,
  globe: Globe,
  compass: Compass,
  archive: Archive,
  award: Award,
};

const TIER_STYLES: Record<
  AchievementTier,
  {
    card: string;
    iconBox: string;
    bar: string;
    label: string;
  }
> = {
  bronze: {
    card: 'border-amber-500/35 bg-amber-500/[0.06]',
    iconBox: 'border-amber-500/40 bg-amber-500/15 text-amber-400',
    bar: 'bg-amber-500',
    label: 'text-amber-400',
  },
  silver: {
    card: 'border-sky-400/35 bg-sky-400/[0.06]',
    iconBox: 'border-sky-400/40 bg-sky-400/15 text-sky-400',
    bar: 'bg-sky-400',
    label: 'text-sky-400',
  },
  gold: {
    card: 'border-yellow-400/45 bg-yellow-400/[0.07]',
    iconBox: 'border-yellow-400/45 bg-yellow-400/15 text-yellow-400',
    bar: 'bg-yellow-400',
    label: 'text-yellow-400',
  },
  platinum: {
    card: 'border-violet-400/50 bg-violet-500/[0.08]',
    iconBox: 'border-violet-400/50 bg-violet-500/15 text-violet-400',
    bar: 'bg-gradient-to-r from-violet-400 to-fuchsia-400',
    label: 'text-violet-400',
  },
};

const TIER_WEIGHT: Record<AchievementTier, number> = {
  platinum: 4,
  gold: 3,
  silver: 2,
  bronze: 1,
};

export function AchievementsSection({
  users,
  currentUserId,
  userStats,
}: AchievementsSectionProps) {
  const [selectedUserId, setSelectedUserId] = useState(currentUserId);
  const [activeGroup, setActiveGroup] = useState<'ALL' | AchievementGroup>('ALL');
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);

  useEffect(() => {
    if (users.length > 0 && !users.some((u) => u.id === selectedUserId)) {
      setSelectedUserId(users.some((u) => u.id === currentUserId) ? currentUserId : users[0].id);
    }
  }, [users, selectedUserId, currentUserId]);

  const statsByUser = useMemo(() => {
    const map = new Map<string, HubUserStats>();
    for (const s of userStats) {
      map.set(s.userId, s);
    }
    return map;
  }, [userStats]);

  const unlockedCountByUser = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of users) {
      const st = statsByUser.get(u.id) ?? EMPTY_USER_STATS;
      const evaluated = evaluateAchievements(st);
      map.set(u.id, evaluated.filter((a) => a.unlocked).length);
    }
    return map;
  }, [users, statsByUser]);

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? users[0] ?? null;
  const selectedStats = selectedUser
    ? (statsByUser.get(selectedUser.id) ?? EMPTY_USER_STATS)
    : EMPTY_USER_STATS;

  const evaluatedAll = useMemo(() => evaluateAchievements(selectedStats), [selectedStats]);
  const unlockedTotal = useMemo(
    () => evaluatedAll.filter((a) => a.unlocked).length,
    [evaluatedAll],
  );
  const completionPct = Math.round((unlockedTotal / Math.max(1, evaluatedAll.length)) * 100);
  const rankTitle = getClubRankTitle(unlockedTotal);

  const visibleAchievements = useMemo(() => {
    let list = evaluatedAll;
    if (activeGroup !== 'ALL') {
      list = list.filter((a) => a.group === activeGroup);
    }
    if (onlyUnlocked) {
      list = list.filter((a) => a.unlocked);
    }
    if (activeGroup === 'ALL') {
      return [...list].sort((a, b) => {
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        if (a.unlocked && b.unlocked) {
          return TIER_WEIGHT[b.tier] - TIER_WEIGHT[a.tier];
        }
        return b.progressPct - a.progressPct;
      });
    }
    return list;
  }, [evaluatedAll, activeGroup, onlyUnlocked]);

  if (!selectedUser) return null;

  return (
    <section className="glass-surface p-5 sm:p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-divider)] pb-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[var(--accent-text)]">
            <Trophy className="h-4 w-4" />
            <span className="text-xs font-semibold">Достижения участников</span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Ачивки Кинохаба
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Звание:{' '}
            <span className="font-semibold text-[var(--text-primary)]">{rankTitle}</span> ·{' '}
            открыто{' '}
            <span className="font-mono-num font-semibold text-[var(--accent-text)]">
              {unlockedTotal}
            </span>{' '}
            из <span className="font-mono-num">{evaluatedAll.length}</span> ({completionPct}%)
          </p>
        </div>

        {/* User Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {users.map((u) => {
            const active = u.id === selectedUser.id;
            const count = unlockedCountByUser.get(u.id) ?? 0;
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => setSelectedUserId(u.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                <UserSignatureIcon
                  iconType={u.iconType}
                  accentColor={u.accentColor}
                  avatarUrl={u.avatarUrl}
                  displayName={u.displayName}
                  size={18}
                />
                <span style={u.nameColor ? { color: u.nameColor } : undefined}>
                  {u.displayName}
                </span>
                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  {count}/{evaluatedAll.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected User Mini Counters & Overall Progress Bar */}
      <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
          <span>
            Фильмы:{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              {selectedStats.moviesWatched}
            </strong>
          </span>
          <span>
            Сериалы:{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              {selectedStats.seriesWatched}
            </strong>
          </span>
          <span>
            Аниме:{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              {selectedStats.animeWatched}
            </strong>
          </span>
          <span>
            Мульты:{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              {selectedStats.cartoonsWatched}
            </strong>
          </span>
          <span>
            Шедевры 11/11:{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              {selectedStats.masterpiecesCount}
            </strong>
          </span>
          {selectedStats.averageScore !== null && (
            <span>
              Ср. балл:{' '}
              <strong className="font-mono-num text-[var(--accent-text)]">
                {selectedStats.averageScore.toFixed(1)}
              </strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 sm:w-48">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-input)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <span className="font-mono-num text-[11px] font-bold text-[var(--text-primary)]">
            {completionPct}%
          </span>
        </div>
      </div>

      {/* Group Filter Tabs + Only Unlocked Toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {ACHIEVEMENT_GROUP_LABELS.map((tab) => {
            const active = activeGroup === tab.id;
            const groupItems =
              tab.id === 'ALL'
                ? evaluatedAll
                : evaluatedAll.filter((a) => a.group === tab.id);
            const groupUnlocked = groupItems.filter((a) => a.unlocked).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGroup(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  active ? 'kh-btn-accent' : 'kh-btn-secondary'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono-num text-[11px] opacity-75">
                  {groupUnlocked}/{groupItems.length}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOnlyUnlocked((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition whitespace-nowrap ${
            onlyUnlocked ? 'kh-btn-accent' : 'kh-btn-secondary'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Только открытые
        </button>
      </div>

      {/* Achievement Cards Grid */}
      {visibleAchievements.length === 0 ? (
        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
          В этой категории у {selectedUser.displayName} пока нет открытых ачивок — всё впереди!
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAchievements.map((ach) => {
            const Icon = ICON_MAP[ach.icon];
            const style = TIER_STYLES[ach.tier];
            const clampedCurrent = Math.min(ach.current, ach.target);

            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                  ach.unlocked
                    ? style.card
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-75'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      ach.unlocked
                        ? style.iconBox
                        : 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-faint)]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {!ach.unlocked && (
                      <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] text-[var(--text-faint)]">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          ach.unlocked ? style.label : 'text-[var(--text-faint)]'
                        }`}
                      >
                        {ACHIEVEMENT_TIER_LABELS[ach.tier]}
                      </span>
                      {ach.unlocked && (
                        <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${style.label}`} />
                      )}
                    </div>
                    <h3 className="mt-0.5 text-sm font-bold leading-snug text-[var(--text-primary)]">
                      {ach.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-[var(--text-muted)]">
                      {ach.description}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-input)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        ach.unlocked ? style.bar : 'bg-[var(--text-faint)]/60'
                      }`}
                      style={{ width: `${ach.progressPct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--text-secondary)]">
                    {clampedCurrent}/{ach.target}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
