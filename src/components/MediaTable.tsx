import { Fragment, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Flame,
  Layers,
  Play,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import type { MediaItemWithDetails, PublicUser } from '../types/media';
import { PosterArtwork } from './PosterArtwork';
import { UserSignatureIcon } from './UserBadge';
import { ScorePopover, type AnchorRect } from './ScorePopover';

export type SortMode = 'default' | 'avg_desc' | 'avg_asc' | 'title_asc' | 'year_desc';

interface MediaTableProps {
  items: MediaItemWithDetails[];
  users: PublicUser[];
  currentUser: PublicUser;
  editAllMode: boolean;
  expandedSagas: Record<string, boolean>;
  highlightedItemId: string | null;
  sortMode: SortMode;
  activeGenres: string[];
  onToggleSaga: (sagaId: string) => void;
  onToggleGenre: (genre: string) => void;
  onSortChange: (next: SortMode) => void;
  onRate: (mediaItemId: string, targetUserId: string, score: number | null) => void;
  onDelete: (mediaItemId: string) => void;
  onOpenAddModal: () => void;
}

function formatLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host.replace(/^www\./, '')}${parsed.pathname.replace(/\/$/, '')}`;
  } catch {
    return url;
  }
}

function isSafeLink(url: string | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url);
}

const WATCHABLE_CATEGORIES = new Set(['MOVIE', 'SERIES', 'ANIME']);

function buildKinokinoWatchUrl(item: MediaItemWithDetails): string | null {
  if (!WATCHABLE_CATEGORIES.has(item.category)) {
    return null;
  }

  const candidateUrl = item.externalUrl ?? item.parts[0]?.externalUrl ?? null;
  if (isSafeLink(candidateUrl)) {
    try {
      const parsed = new URL(candidateUrl);
      const host = parsed.hostname.toLowerCase();
      if (host === 'kinopoisk.ru' || host.endsWith('.kinopoisk.ru')) {
        parsed.protocol = 'https:';
        parsed.hostname = 'www.kinokino.vip';
        return parsed.toString();
      }
      if (host === 'kinokino.vip' || host.endsWith('.kinokino.vip')) {
        return parsed.toString();
      }
    } catch {
      // Fall through to externalId check
    }
  }

  const candidateId = item.externalId ?? item.parts[0]?.externalId ?? null;
  if (candidateId && /^\d+$/.test(candidateId.trim())) {
    const kind = item.category === 'SERIES' ? 'series' : 'film';
    return `https://www.kinokino.vip/${kind}/${candidateId.trim()}/`;
  }

  return null;
}

function pluralizeParts(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} часть`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} части`;
  return `${n} частей`;
}

export function MediaTable({
  items,
  users,
  currentUser,
  editAllMode,
  expandedSagas,
  highlightedItemId,
  sortMode,
  activeGenres,
  onToggleSaga,
  onToggleGenre,
  onSortChange,
  onRate,
  onDelete,
  onOpenAddModal,
}: MediaTableProps) {
  const [openCell, setOpenCell] = useState<{
    itemId: string;
    userId: string;
    anchorRect: AnchorRect;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const cycleAvgSort = () => {
    if (sortMode === 'avg_desc') onSortChange('avg_asc');
    else if (sortMode === 'avg_asc') onSortChange('default');
    else onSortChange('avg_desc');
  };

  const cycleTitleSort = () => {
    if (sortMode === 'title_asc') onSortChange('default');
    else onSortChange('title_asc');
  };

  const renderAverageBadge = (avg: number | null, hasEleven: boolean) => {
    if (avg === null) {
      return <span className="font-mono-num text-sm text-slate-500">—</span>;
    }
    const isGold = hasEleven && avg >= 9.8;
    return (
      <span
        className={`inline-flex min-w-[60px] items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-bold ${
          isGold
            ? 'masterpiece-glow text-amber-300'
            : avg >= 8.5
              ? 'border border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
              : avg >= 6.5
                ? 'border border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                : 'border border-white/10 bg-white/[0.04] text-slate-300'
        }`}
      >
        {avg.toFixed(1)}
        {isGold && <Flame className="h-3.5 w-3.5 text-amber-400" />}
      </span>
    );
  };

  const renderScoreCell = (item: MediaItemWithDetails, user: PublicUser) => {
    const score = item.statuses[user.id]?.score ?? null;
    const canEdit = editAllMode || user.id === currentUser.id;
    const isOpen = openCell?.itemId === item.id && openCell?.userId === user.id;

    return (
      <td key={user.id} className="relative px-3 py-3 text-center align-middle">
        <button
          type="button"
          disabled={!canEdit}
          onClick={(e) => {
            if (!canEdit) return;
            if (isOpen) {
              setOpenCell(null);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            setOpenCell({
              itemId: item.id,
              userId: user.id,
              anchorRect: {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
              },
            });
          }}
          title={
            canEdit
              ? `Изменить оценку (${user.displayName})`
              : `Оценку может менять только ${user.displayName}`
          }
          className={`inline-flex min-w-[64px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-semibold transition ${
            score === 11
              ? 'masterpiece-glow text-amber-300'
              : score !== null
                ? 'border border-white/10 bg-[#141c28] text-slate-100'
                : 'border border-transparent text-slate-500'
          } ${
            canEdit
              ? 'cursor-pointer hover:border-cyan-400/50 hover:bg-white/[0.06]'
              : 'cursor-default opacity-85'
          }`}
        >
          {score !== null ? (
            <>
              <UserSignatureIcon
                iconType={user.iconType}
                accentColor={user.accentColor}
                size={13}
              />
              <span>{score}</span>
              {score === 11 && <Flame className="h-3.5 w-3.5 text-amber-400" />}
            </>
          ) : (
            <span>-</span>
          )}
        </button>

        {isOpen && openCell && (
          <ScorePopover
            currentScore={score}
            userName={user.displayName}
            anchorRect={openCell.anchorRect}
            onSelect={(nextScore) => {
              onRate(item.id, user.id, nextScore);
              setOpenCell(null);
            }}
            onClose={() => setOpenCell(null)}
          />
        )}
      </td>
    );
  };

  const renderDeleteCell = (itemId: string) => {
    const isConfirming = confirmDeleteId === itemId;
    return (
      <td className="px-3 py-3 text-center align-middle">
        {isConfirming ? (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onDelete(itemId);
                setConfirmDeleteId(null);
              }}
              aria-label="Подтвердить удаление"
              className="rounded-md border border-rose-400/50 bg-rose-500/20 p-1 text-rose-200 transition hover:bg-rose-500/35"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              aria-label="Отменить удаление"
              className="rounded-md border border-white/10 bg-white/[0.04] p-1 text-slate-400 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteId(itemId)}
            aria-label="Удалить тайтл"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </td>
    );
  };

  if (items.length === 0) {
    return (
      <div className="glass-surface flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
        <p className="text-base font-semibold text-slate-200">
          Список пока пуст
        </p>
        <p className="mt-1.5 max-w-md text-xs text-slate-400">
          Добавьте первый тайтл вручную или через поиск Кинопоиска.
        </p>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="mt-5 rounded-xl bg-cyan-300 px-4 py-2 text-xs font-bold text-[#07131a] transition hover:bg-cyan-200"
        >
          + Добавить контент
        </button>
      </div>
    );
  }

  const showWatchColumn = items.some((i) => WATCHABLE_CATEGORIES.has(i.category));

  const renderWatchCell = (item: MediaItemWithDetails, compact = false) => {
    if (!showWatchColumn) return null;
    const watchUrl = buildKinokinoWatchUrl(item);

    return (
      <td className={`py-3 pl-3 pr-1 text-center align-middle ${compact ? 'py-2.5' : ''}`}>
        {watchUrl ? (
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`Смотреть «${item.title}» на kinokino.vip`}
            aria-label={`Смотреть ${item.title}`}
            className={`inline-flex items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-400/10 text-cyan-300 transition hover:border-cyan-300 hover:bg-cyan-300 hover:text-[#07131a] ${
              compact ? 'h-8 w-8' : 'h-9 w-9'
            }`}
          >
            <Play className="h-4 w-4 translate-x-[1px] fill-current" />
          </a>
        ) : (
          <span
            title="Нет ссылки Кинопоиска"
            className={`inline-flex items-center justify-center rounded-lg border border-white/5 bg-white/[0.02] text-slate-600 ${
              compact ? 'h-8 w-8' : 'h-9 w-9'
            }`}
          >
            <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current opacity-40" />
          </span>
        )}
      </td>
    );
  };

  return (
    <div className="glass-surface overflow-visible rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/10 text-[11px] font-semibold tracking-wider text-slate-400">
              {showWatchColumn && (
                <th className="w-[52px] py-3.5 pl-3 pr-1 text-center" aria-label="Смотреть" />
              )}
              <th className="w-[74px] px-3 py-3.5 font-mono-num">Постер</th>
              <th className="px-3 py-3.5">
                <button
                  type="button"
                  onClick={cycleTitleSort}
                  className="inline-flex items-center gap-1.5 text-left text-[11px] font-semibold tracking-wider text-slate-400 transition hover:text-white"
                >
                  Название и жанры
                  <ArrowUpDown
                    className={`h-3.5 w-3.5 ${sortMode === 'title_asc' ? 'text-cyan-300' : ''}`}
                  />
                </button>
              </th>
              {users.map((user) => (
                <th key={user.id} className="px-3 py-3.5 text-center">
                  <div className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <UserSignatureIcon
                      iconType={user.iconType}
                      accentColor={user.accentColor}
                      size={14}
                    />
                    <span
                      className="text-xs font-semibold"
                      style={{ color: user.id === currentUser.id ? user.accentColor : '#cbd5e1' }}
                    >
                      {user.displayName}
                    </span>
                  </div>
                </th>
              ))}
              <th className="px-3 py-3.5 text-center">
                <button
                  type="button"
                  onClick={cycleAvgSort}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-[11px] font-semibold tracking-wider text-slate-400 transition hover:text-white"
                >
                  Средний балл
                  <ArrowUpDown
                    className={`h-3.5 w-3.5 ${
                      sortMode === 'avg_desc' || sortMode === 'avg_asc' ? 'text-cyan-300' : ''
                    }`}
                  />
                </button>
              </th>
              <th className="w-[62px] px-3 py-3.5 text-center">Упр.</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.06]">
            {items.map((item) => {
              const isHighlighted = highlightedItemId === item.id;

              if (item.isGroup) {
                const isExpanded = Boolean(expandedSagas[item.id]);
                const firstPart = item.parts[0];

                return (
                  <Fragment key={item.id}>
                    <tr
                      id={`row-${item.id}`}
                      className={`group transition-colors ${
                        isHighlighted
                          ? 'bg-cyan-400/12'
                          : 'bg-white/[0.015] hover:bg-white/[0.035]'
                      }`}
                    >
                      {renderWatchCell(item)}
                      <td className="px-3 py-3 align-middle">
                        <PosterArtwork
                          title={item.title}
                          posterUrl={firstPart?.posterUrl ?? item.posterUrl}
                          theme={firstPart?.posterTheme ?? item.posterTheme}
                          size="sm"
                          enableHoverPreview
                        />
                      </td>

                      <td className="px-3 py-3 align-middle">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleSaga(item.id)}
                            aria-expanded={isExpanded}
                            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <button
                                type="button"
                                onClick={() => onToggleSaga(item.id)}
                                className="text-left text-[15px] font-bold text-white transition hover:text-cyan-200"
                              >
                                {item.title}
                              </button>
                              <span className="inline-flex items-center gap-1 font-mono-num text-xs text-cyan-300/90">
                                <Layers className="h-3 w-3" />
                                {pluralizeParts(item.parts.length)}
                              </span>
                            </div>

                            {item.genreList.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                {item.genreList.map((genre) => {
                                  const active = activeGenres.includes(genre);
                                  return (
                                    <button
                                      key={genre}
                                      type="button"
                                      onClick={() => onToggleGenre(genre)}
                                      className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                                        active
                                          ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                                          : 'border-white/8 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                                      }`}
                                    >
                                      {genre}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {users.map((user) => {
                        const agg = item.sagaUserAggregates?.[user.id];
                        return (
                          <td key={user.id} className="px-3 py-3 text-center align-middle">
                            {agg && agg.averageScore !== null ? (
                              <button
                                type="button"
                                onClick={() => onToggleSaga(item.id)}
                                className="inline-flex flex-col items-center rounded-lg border border-white/10 bg-[#141c28]/80 px-2.5 py-1 transition hover:border-cyan-400/40"
                              >
                                <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-slate-100">
                                  <UserSignatureIcon
                                    iconType={user.iconType}
                                    accentColor={user.accentColor}
                                    size={12}
                                  />
                                  {agg.averageScore.toFixed(1)}
                                  {agg.hasEleven && (
                                    <Flame className="h-3 w-3 text-amber-400" />
                                  )}
                                </span>
                                <span className="font-mono-num text-[10px] text-slate-400">
                                  ({agg.ratedCount}/{agg.totalParts})
                                </span>
                              </button>
                            ) : (
                              <span className="font-mono-num text-xs text-slate-500">-</span>
                            )}
                          </td>
                        );
                      })}

                      <td className="px-3 py-3 text-center align-middle">
                        {renderAverageBadge(item.averageScore, item.hasEleven)}
                      </td>

                      {renderDeleteCell(item.id)}
                    </tr>

                    {isExpanded &&
                      item.parts.map((part) => {
                        const partHighlighted = highlightedItemId === part.id;
                        return (
                          <tr
                            key={part.id}
                            id={`row-${part.id}`}
                            className={`transition-colors ${
                              partHighlighted
                                ? 'bg-cyan-400/15'
                                : 'bg-[#090d14]/75 hover:bg-white/[0.03]'
                            }`}
                          >
                            {renderWatchCell(part, true)}
                            <td className="py-2.5 pl-6 pr-3 align-middle">
                              <PosterArtwork
                                title={part.title}
                                posterUrl={part.posterUrl}
                                theme={part.posterTheme}
                                size="xs"
                                enableHoverPreview
                              />
                            </td>

                            <td className="px-3 py-2.5 align-middle">
                              <div className="flex flex-wrap items-baseline gap-x-2">
                                <span className="font-mono-num text-xs text-slate-500">
                                  {part.partOrder ?? '•'}.
                                </span>
                                {isSafeLink(part.externalUrl) ? (
                                  <a
                                    href={part.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-sm font-semibold text-slate-100 transition hover:text-cyan-300"
                                  >
                                    {part.title}
                                    <ExternalLink className="h-3 w-3 text-slate-500" />
                                  </a>
                                ) : (
                                  <span className="text-sm font-semibold text-slate-100">
                                    {part.title}
                                  </span>
                                )}
                                {part.releaseYear && (
                                  <span className="font-mono-num text-xs text-slate-500">
                                    {part.releaseYear}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                {part.originalTitle && <span>{part.originalTitle}</span>}
                                {isSafeLink(part.externalUrl) && (
                                  <a
                                    href={part.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-mono-num text-[11px] text-slate-400 transition hover:text-cyan-300"
                                  >
                                    {formatLinkLabel(part.externalUrl)}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                )}
                              </div>
                            </td>

                            {users.map((user) => renderScoreCell(part, user))}

                            <td className="px-3 py-2.5 text-center align-middle">
                              {renderAverageBadge(part.averageScore, part.hasEleven)}
                            </td>

                            {renderDeleteCell(part.id)}
                          </tr>
                        );
                      })}
                  </Fragment>
                );
              }

              return (
                <tr
                  key={item.id}
                  id={`row-${item.id}`}
                  className={`transition-colors ${
                    isHighlighted ? 'bg-cyan-400/14' : 'hover:bg-white/[0.025]'
                  }`}
                >
                  {renderWatchCell(item)}
                  <td className="px-3 py-3 align-middle">
                    <PosterArtwork
                      title={item.title}
                      posterUrl={item.posterUrl}
                      theme={item.posterTheme}
                      size="sm"
                      enableHoverPreview
                    />
                  </td>

                  <td className="px-3 py-3 align-middle">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      {isSafeLink(item.externalUrl) ? (
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[15px] font-bold text-white transition hover:text-cyan-300"
                        >
                          {item.title}
                          <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                        </a>
                      ) : (
                        <span className="text-[15px] font-bold text-white">{item.title}</span>
                      )}
                      {item.releaseYear && (
                        <span className="font-mono-num text-xs text-slate-400">
                          {item.releaseYear}
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                      {item.originalTitle && <span>{item.originalTitle}</span>}
                      {isSafeLink(item.externalUrl) && (
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/[0.02] px-1.5 py-0.5 font-mono-num text-[11px] text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200"
                        >
                          {formatLinkLabel(item.externalUrl)}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>

                    {item.genreList.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {item.genreList.map((genre) => {
                          const active = activeGenres.includes(genre);
                          return (
                            <button
                              key={genre}
                              type="button"
                              onClick={() => onToggleGenre(genre)}
                              className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                                active
                                  ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                                  : 'border-white/8 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                              }`}
                            >
                              {genre}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </td>

                  {users.map((user) => renderScoreCell(item, user))}

                  <td className="px-3 py-3 text-center align-middle">
                    {renderAverageBadge(item.averageScore, item.hasEleven)}
                  </td>

                  {renderDeleteCell(item.id)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Always extend table backdrop by ~2 rows below the list */}
      <div className="h-44 border-t border-white/[0.05]" aria-hidden="true" />
    </div>
  );
}
