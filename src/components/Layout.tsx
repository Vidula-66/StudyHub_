import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Lock,
  LogOut,
  Moon,
  Shield,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppRoute } from '../types';
import { DEFAULT_AVATAR_IMAGE, getUserAvatarSrc } from '../utils/media';
import { SafeImage } from './MediaImage';

export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border shadow-md font-body text-body-md ${
            toast.tone === 'error'
              ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border-light-error/30'
              : toast.tone === 'info'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
                : 'bg-success-container text-on-success-container border-success/30'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const OfflineBanner: React.FC = () => {
  const { isOnline } = useApp();
  if (isOnline) return null;

  return (
    <div
      role="alert"
      className="w-full bg-warning-container text-on-warning-container border-b border-warning/30 px-page-margin py-2 text-center font-label text-label-md flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>You appear to be offline. Changes are saved locally and will persist in this browser.</span>
    </div>
  );
};

export const ThemeToggleButton: React.FC = () => {
  const { state, toggleTheme } = useApp();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle light or dark theme"
      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors cursor-pointer"
    >
      {state.theme === 'dark' ? (
        <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
      )}
    </button>
  );
};

interface AuthShellProps {
  activeNav: 'dashboard' | 'planner' | 'groups' | 'profile';
  children: React.ReactNode;
  maxWidth?: 'max-w-7xl' | 'max-w-4xl';
}

export const AuthShell: React.FC<AuthShellProps> = ({ activeNav, children, maxWidth = 'max-w-7xl' }) => {
  const { currentUser, navigate, getUserGroups } = useApp();
  const userGroups = getUserGroups();
  const defaultGroupId = userGroups[0]?.id;

  const handleGroupsNav = () => {
    if (defaultGroupId) {
      navigate({ name: 'group_workspace', groupId: defaultGroupId });
    } else {
      navigate({ name: 'create_join' });
    }
  };

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body min-h-screen flex flex-col">
      <OfflineBanner />

      {/* Shared Authenticated Topbar Shell */}
      <header className="sticky top-0 z-30 w-full border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
        <div className="max-w-7xl mx-auto px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-xl">
            <button
              type="button"
              onClick={() => navigate({ name: 'dashboard' })}
              className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded-md cursor-pointer"
            >
              <span className="w-9 h-9 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                StudyHub
              </span>
            </button>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => navigate({ name: 'dashboard' })}
                aria-current={activeNav === 'dashboard' ? 'page' : undefined}
                className={`px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeNav === 'dashboard'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'planner' })}
                aria-current={activeNav === 'planner' ? 'page' : undefined}
                className={`px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeNav === 'planner'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                Study Planner
              </button>
              <button
                type="button"
                onClick={handleGroupsNav}
                aria-current={activeNav === 'groups' ? 'page' : undefined}
                className={`px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeNav === 'groups'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                My Groups
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'profile' })}
                aria-current={activeNav === 'profile' ? 'page' : undefined}
                className={`px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeNav === 'profile'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                Profile
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <ThemeToggleButton />

            {currentUser && (
              <button
                type="button"
                onClick={() => navigate({ name: 'profile' })}
                className="inline-flex items-center gap-gutter-sm pl-2 pr-3 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50 hover:border-light-primary/50 dark:hover:border-dark-primary/50 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full overflow-hidden bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50 inline-flex items-center justify-center shrink-0">
                  <SafeImage
                    src={getUserAvatarSrc(currentUser)}
                    fallbackSrc={DEFAULT_AVATAR_IMAGE}
                    alt={`${currentUser.name} avatar`}
                    className="w-full h-full object-cover block"
                  />
                </span>
                <span className="hidden sm:inline font-label text-label-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                  {currentUser.name}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center justify-around border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-2 py-1.5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low"
        >
          <button
            type="button"
            onClick={() => navigate({ name: 'dashboard' })}
            className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap ${
              activeNav === 'dashboard'
                ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => navigate({ name: 'planner' })}
            className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap ${
              activeNav === 'planner'
                ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Planner
          </button>
          <button
            type="button"
            onClick={handleGroupsNav}
            className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap ${
              activeNav === 'groups'
                ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            My Groups
          </button>
          <button
            type="button"
            onClick={() => navigate({ name: 'profile' })}
            className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap ${
              activeNav === 'profile'
                ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Profile
          </button>
        </nav>
      </header>

      <main className={`flex-1 w-full ${maxWidth} mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-lg`}>
        {children}
      </main>

      <footer className="w-full border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 py-gutter-md mt-auto">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-wrap items-center justify-between gap-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="font-body text-body-sm">Collaborative Study Hub · MERN Academic Pilot</span>
          <div className="flex items-center gap-gutter-md">
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigate({ name: 'admin' })}
                className="font-body text-body-sm hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
              >
                Admin Console
              </button>
            )}
            {currentUser && (
              <span className="font-body text-body-sm">Signed in as {currentUser.email}</span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};

export const AdminShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, navigate, signOut } = useApp();

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body min-h-screen flex flex-col">
      <OfflineBanner />

      <header className="sticky top-0 z-30 w-full border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
        <div className="max-w-7xl mx-auto px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => navigate({ name: 'admin' })}
              className="inline-flex items-center gap-gutter-sm cursor-pointer"
            >
              <span className="w-9 h-9 rounded-md bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary inline-flex items-center justify-center">
                <Shield className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                StudyHub Admin
              </span>
            </button>
            <span className="px-2.5 py-1 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-mono text-mono-sm whitespace-nowrap">
              RESTRICTED
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate(currentUser ? { name: 'dashboard' } : { name: 'landing' })}
              className="px-gutter-md py-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
            >
              Student App
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-md whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            )}
            <ThemeToggleButton />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
        {children}
      </main>
    </div>
  );
};

interface GroupSubNavProps {
  groupId: string;
  active: 'overview' | 'tasks' | 'resources' | 'members';
}

export const GroupSubNav: React.FC<GroupSubNavProps> = ({ groupId, active }) => {
  const { navigate } = useApp();

  const items: Array<{ key: GroupSubNavProps['active']; label: string; route: AppRoute }> = [
    { key: 'overview', label: 'Overview', route: { name: 'group_workspace', groupId } },
    { key: 'tasks', label: 'Tasks', route: { name: 'group_tasks', groupId } },
    { key: 'resources', label: 'Resources', route: { name: 'group_resources', groupId } },
    { key: 'members', label: 'Members', route: { name: 'group_members', groupId } },
  ];

  return (
    <nav
      aria-label="Group sections"
      className="inline-flex flex-wrap items-center gap-1 p-1 self-start rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50"
    >
      {items.map((item) => {
        const isCurrent = active === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => navigate(item.route)}
            aria-current={isCurrent ? 'page' : undefined}
            className={`px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
              isCurrent
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
};

interface AccessDeniedProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export const AccessDeniedState: React.FC<AccessDeniedProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => (
  <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-error/40 dark:border-dark-error/40 rounded-lg p-gutter-xl shadow-sm max-w-xl mx-auto my-8 flex flex-col items-center text-center gap-gutter-md">
    <span className="w-12 h-12 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container inline-flex items-center justify-center">
      <Lock className="w-6 h-6" aria-hidden="true" />
    </span>
    <div className="flex flex-col gap-1.5">
      <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">{title}</h1>
      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {description}
      </p>
    </div>
    <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-2">
      <button
        type="button"
        onClick={onAction}
        className="px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
      >
        {actionLabel}
      </button>
      {secondaryLabel && onSecondary && (
        <button
          type="button"
          onClick={onSecondary}
          className="px-gutter-lg py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-lg cursor-pointer"
        >
          {secondaryLabel}
        </button>
      )}
    </div>
  </article>
);
