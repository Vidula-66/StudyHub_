import React from 'react';
import { Award, CheckCircle2, Flame, Lock, Target, Trophy } from 'lucide-react';
import { StreakDayCell, StudyBadge } from '../utils/gamification';

interface StreakDaysStripProps {
  days: StreakDayCell[];
  compact?: boolean;
}

/**
 * Displays a responsive row of recent calendar days highlighting active study days.
 */
export const StreakDaysStrip: React.FC<StreakDaysStripProps> = ({ days, compact = false }) => {
  return (
    <div
      className={`grid gap-1.5 ${days.length === 7 ? 'grid-cols-7' : 'grid-cols-7 sm:grid-cols-14'}`}
      role="list"
      aria-label={`Recent ${days.length} days study activity`}
    >
      {days.map((day) => (
        <div
          key={day.isoDate}
          role="listitem"
          title={`${day.fullLabel} · ${day.active ? 'Active study day' : 'No completed activity'}`}
          className={`flex flex-col items-center justify-center rounded-md border py-1.5 px-1 transition-colors ${
            day.active
              ? 'bg-success-container/80 border-success/40 text-on-success-container'
              : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface-variant dark:text-dark-on-surface-variant'
          } ${day.isToday ? 'ring-1 ring-light-primary dark:ring-dark-primary' : ''}`}
        >
          <span className="font-label text-label-sm leading-none">{day.shortLabel}</span>
          {!compact && (
            <span className="font-mono text-mono-sm tabular-nums mt-1 leading-none">{day.dayNumber}</span>
          )}
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full mt-1 ${
              day.active ? 'bg-success' : 'bg-light-outline-variant dark:bg-dark-outline-variant'
            }`}
          />
        </div>
      ))}
    </div>
  );
};

function renderBadgeIcon(category: StudyBadge['category'], earned: boolean) {
  const cls = 'w-5 h-5';
  if (!earned) return <Lock className={cls} aria-hidden="true" />;
  switch (category) {
    case 'streak':
      return <Flame className={cls} aria-hidden="true" />;
    case 'targets':
      return <Target className={cls} aria-hidden="true" />;
    case 'tasks':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'points':
      return <Trophy className={cls} aria-hidden="true" />;
    default:
      return <Award className={cls} aria-hidden="true" />;
  }
}

export const BadgeCard: React.FC<{ badge: StudyBadge }> = ({ badge }) => {
  return (
    <article
      className={`rounded-lg border p-gutter-md flex flex-col justify-between gap-2.5 transition-colors ${
        badge.earned
          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-primary/40 dark:border-dark-primary/40 shadow-sm'
          : 'bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 border-light-outline-variant/50 dark:border-dark-outline-variant/50 opacity-90'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`w-10 h-10 rounded-md inline-flex items-center justify-center shrink-0 ${
            badge.earned
              ? 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary'
              : 'bg-light-surface-container dark:bg-dark-surface-container text-light-outline dark:text-dark-outline'
          }`}
        >
          {renderBadgeIcon(badge.category, badge.earned)}
        </span>

        {badge.earned ? (
          <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
            Earned
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm whitespace-nowrap tabular-nums">
            {badge.progressLabel}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-0.5">
        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          {badge.title}
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {badge.description}
        </p>
      </div>

      <div className="pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Requirement: {badge.requirement}
      </div>
    </article>
  );
};
