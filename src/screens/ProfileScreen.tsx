import React, { useState } from 'react';
import { Award, Flame, LogOut, Moon, RotateCcw, Sun, Trophy } from 'lucide-react';
import { BadgeCard } from '../components/GamificationCards';
import { AuthShell } from '../components/Layout';
import { SafeImage } from '../components/MediaImage';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import { DEFAULT_AVATAR_IMAGE, getUserAvatarSrc } from '../utils/media';

export const ProfileScreen: React.FC = () => {
  const {
    state,
    currentUser,
    navigate,
    signOut,
    updateProfile,
    setTheme,
    requestAccountDeletion,
    resetDemoData,
    getUserGamification,
  } = useApp();

  const [name, setName] = useState(currentUser?.name ?? '');
  const [academicContext, setAcademicContext] = useState(currentUser?.academicContext ?? '');
  const [saveError, setSaveError] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  if (!currentUser) return null;

  const gamification = getUserGamification();

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSavedBanner(false);
    const res = await updateProfile(name, academicContext);
    if (!res.ok) {
      setSaveError(res.error || 'Could not save profile.');
      return;
    }
    setSavedBanner(true);
  };

  const handleConfirmDelete = async () => {
    setDeleteError('');
    const res = await requestAccountDeletion();
    if (!res.ok) {
      setDeleteError(res.error || 'Unable to process deletion request.');
    }
  };

  return (
    <AuthShell activeNav="profile" maxWidth="max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-light-primary/25 dark:border-dark-primary/30 bg-light-surface-container dark:bg-dark-surface-container shrink-0">
            <SafeImage
              src={getUserAvatarSrc(currentUser)}
              fallbackSrc={DEFAULT_AVATAR_IMAGE}
              alt={`${currentUser.name} profile avatar`}
              className="w-full h-full object-cover block"
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {currentUser.name}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {currentUser.academicContext}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-lg transition-colors self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Profile Details Form */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
        <header>
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Account details
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Update how your name and academic context appear to group members.
          </p>
        </header>

        <form onSubmit={handleProfileSubmit} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Full name
              </span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSavedBanner(false);
                }}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Campus email
              </span>
              <input
                type="email"
                disabled
                value={currentUser.email}
                className="w-full rounded-md border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container/60 px-3.5 py-2.5 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Academic program &amp; semester
            </span>
            <input
              type="text"
              value={academicContext}
              onChange={(e) => {
                setAcademicContext(e.target.value);
                setSavedBanner(false);
              }}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          {saveError && (
            <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {saveError}
            </div>
          )}

          {savedBanner && (
            <div className="p-3 rounded-md bg-success-container text-on-success-container font-body text-body-sm">
              Profile details saved.
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors cursor-pointer"
            >
              <span className="font-label text-label-lg">Save profile</span>
            </button>
          </div>
        </form>
      </article>

      {/* Study Streaks, Points & Badges Summary */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Study streaks &amp; achievements
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              Earned from completed study targets and group coursework tasks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ name: 'planner' })}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
          >
            Open study planner →
          </button>
        </header>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
          <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <Flame className="w-3.5 h-3.5 text-warning" aria-hidden="true" />
              Current streak
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {gamification.streak.currentStreak}d
            </span>
          </div>
          <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Longest streak
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {gamification.streak.longestStreak}d
            </span>
          </div>
          <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <Trophy className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
              Points
            </span>
            <span className="font-headline text-headline-sm text-light-primary dark:text-dark-primary tabular-nums">
              {gamification.totalPoints} pts
            </span>
          </div>
          <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <Award className="w-3.5 h-3.5 text-success" aria-hidden="true" />
              Badges
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {gamification.earnedBadgesCount} / {gamification.badges.length}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {gamification.badges.map((badge) => (
            <BadgeCard key={badge.id} badge={badge} />
          ))}
        </div>
      </article>

      {/* Appearance Preferences */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header>
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Theme preference
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Switch between light and dark workspace themes.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-gutter-md rounded-lg text-left flex items-center justify-between transition-colors cursor-pointer ${
              state.theme === 'light'
                ? 'border-2 border-light-primary bg-light-surface-container-low'
                : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/60'
            }`}
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-md text-light-on-surface">Light theme</span>
              <span className="font-body text-body-sm text-light-on-surface-variant">High-clarity paper surface</span>
            </div>
            <Sun className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-gutter-md rounded-lg text-left flex items-center justify-between transition-colors cursor-pointer ${
              state.theme === 'dark'
                ? 'border-2 border-dark-primary bg-dark-surface-container'
                : 'border border-light-outline-variant dark:border-dark-outline-variant bg-dark-surface-container'
            }`}
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-md text-dark-on-surface">Dark theme</span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">Low-glare evening study mode</span>
            </div>
            <Moon className="w-5 h-5 text-dark-primary shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>

      {/* Pilot Data & Danger Zone */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-error/40 dark:border-dark-error/40 rounded-lg p-gutter-lg shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-title text-title-md text-light-error dark:text-dark-error">Request account deletion</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Removes your profile and group memberships after pilot review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDeleteError('');
            setDeleteOpen(true);
          }}
          className="px-gutter-lg py-2 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg hover:opacity-90 shrink-0 cursor-pointer"
        >
          Request deletion
        </button>
      </article>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset pilot workspace to defaults</span>
        </button>
      </div>

      {/* Deletion Confirmation Modal */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} titleId="profile-del-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="profile-del-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Confirm deletion request?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your study group memberships will end and any owned groups will require ownership transfer before closure.
          </p>
          {deleteError && (
            <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {deleteError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer"
            >
              Confirm request
            </button>
          </div>
        </div>
      </Modal>
    </AuthShell>
  );
};
