import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { api, ApiError, PaginationMeta } from '../api/client';
import { AccessDeniedState, AdminShell } from '../components/Layout';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import { AccountStatus, AdminGroupSummary, AuditEvent, ModerationReport, User, UserRole } from '../types';
import { formatDisplayDate, formatDisplayDateTime } from '../utils/format';

const REPORTS_PAGE_SIZE = 10;
const USERS_PAGE_SIZE = 10;
const GROUPS_PAGE_SIZE = 10;
const AUDIT_PAGE_SIZE = 10;

type PendingAuditModal =
  | { kind: 'report'; report: ModerationReport; action: string }
  | { kind: 'user'; user: User; status: 'active' | 'suspended'; actionLabel: string }
  | { kind: 'group'; group: AdminGroupSummary; inviteRevoked: boolean; actionLabel: string };

const PaginationBar: React.FC<{
  pagination: PaginationMeta;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
}> = ({ pagination, loading, onPageChange }) => {
  const start = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const end = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
        Showing {start}–{end} of {pagination.total}
      </span>
      <div className="flex items-center gap-gutter-xs">
        <button
          type="button"
          disabled={pagination.page <= 1 || loading}
          onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Prev</span>
        </button>
        <span className="px-2 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {pagination.page} / {pagination.totalPages}
        </span>
        <button
          type="button"
          disabled={pagination.page >= pagination.totalPages || loading}
          onClick={() => onPageChange(pagination.page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export const AdminConsoleScreen: React.FC = () => {
  const {
    currentUser,
    route,
    adminMetrics,
    adminOverviewLoading,
    adminOverviewError,
    navigate,
    refreshAdminOverview,
    applyModerationAction,
    updateAdminUserStatus,
    updateAdminGroupInvite,
  } = useApp();

  const [pendingModal, setPendingModal] = useState<PendingAuditModal | null>(null);
  const [reason, setReason] = useState('');
  const [modError, setModError] = useState('');
  const [isSubmittingModal, setIsSubmittingModal] = useState(false);
  const [isRefreshingAll, setIsRefreshingAll] = useState(false);

  // Reports filter, search, and pagination state
  const [reportStatus, setReportStatus] = useState<'open' | 'resolved' | 'dismissed' | 'all'>('open');
  const [reportCategory, setReportCategory] = useState<'all' | ModerationReport['category']>('all');
  const [reportSearch, setReportSearch] = useState('');
  const [debouncedReportSearch, setDebouncedReportSearch] = useState('');
  const [reportPage, setReportPage] = useState(1);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [reportsPagination, setReportsPagination] = useState<PaginationMeta>({
    page: 1,
    limit: REPORTS_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState('');

  // Audit events filter, search, and pagination state
  const [auditRange, setAuditRange] = useState<'7d' | '30d' | 'all'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [auditPagination, setAuditPagination] = useState<PaginationMeta>({
    page: 1,
    limit: AUDIT_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');

  // User accounts filter, search, and pagination state
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | AccountStatus>('all');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [userSearch, setUserSearch] = useState('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [users, setUsers] = useState<User[]>([]);
  const [usersPagination, setUsersPagination] = useState<PaginationMeta>({
    page: 1,
    limit: USERS_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');

  // Study groups filter, search, and pagination state
  const [groupStatusFilter, setGroupStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [groupInviteFilter, setGroupInviteFilter] = useState<'all' | 'true' | 'false'>('all');
  const [groupSearch, setGroupSearch] = useState('');
  const [debouncedGroupSearch, setDebouncedGroupSearch] = useState('');
  const [groupPage, setGroupPage] = useState(1);
  const [groups, setGroups] = useState<AdminGroupSummary[]>([]);
  const [groupsPagination, setGroupsPagination] = useState<PaginationMeta>({
    page: 1,
    limit: GROUPS_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [groupsError, setGroupsError] = useState('');

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedReportSearch(reportSearch.trim());
      setReportPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [reportSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedAuditSearch(auditSearch.trim());
      setAuditPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [auditSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUserSearch(userSearch.trim());
      setUserPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [userSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedGroupSearch(groupSearch.trim());
      setGroupPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [groupSearch]);

  const fetchReports = useCallback(async () => {
    if (!isAdmin) return;
    setReportsLoading(true);
    setReportsError('');
    try {
      const data = await api.moderation.listReports({
        status: reportStatus,
        category: reportCategory,
        q: debouncedReportSearch,
        page: reportPage,
        limit: REPORTS_PAGE_SIZE,
      });
      setReports(data.reports.map((r) => ({ ...r, createdAt: formatDisplayDate(r.createdAt) })));
      setReportsPagination(data.pagination);
      if (data.pagination.page > data.pagination.totalPages) {
        setReportPage(data.pagination.totalPages);
      }
    } catch (err) {
      setReportsError(err instanceof ApiError ? err.message : 'Could not load moderation reports.');
    } finally {
      setReportsLoading(false);
    }
  }, [isAdmin, reportStatus, reportCategory, debouncedReportSearch, reportPage]);

  const fetchAuditEvents = useCallback(async () => {
    if (!isAdmin) return;
    setAuditLoading(true);
    setAuditError('');
    try {
      const data = await api.moderation.listAuditEvents({
        range: auditRange,
        q: debouncedAuditSearch,
        page: auditPage,
        limit: AUDIT_PAGE_SIZE,
      });
      setAuditEvents(
        data.auditEvents.map((ev) => ({
          ...ev,
          timestamp: ev.timestamp || formatDisplayDateTime(ev.createdAt),
        }))
      );
      setAuditPagination(data.pagination);
      if (data.pagination.page > data.pagination.totalPages) {
        setAuditPage(data.pagination.totalPages);
      }
    } catch (err) {
      setAuditError(err instanceof ApiError ? err.message : 'Could not load audit trail.');
    } finally {
      setAuditLoading(false);
    }
  }, [isAdmin, auditRange, debouncedAuditSearch, auditPage]);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    setUsersLoading(true);
    setUsersError('');
    try {
      const data = await api.moderation.listUsers({
        status: userStatusFilter,
        role: userRoleFilter,
        q: debouncedUserSearch,
        page: userPage,
        limit: USERS_PAGE_SIZE,
      });
      setUsers(data.users);
      setUsersPagination(data.pagination);
      if (data.pagination.page > data.pagination.totalPages) {
        setUserPage(data.pagination.totalPages);
      }
    } catch (err) {
      setUsersError(err instanceof ApiError ? err.message : 'Could not load user accounts.');
    } finally {
      setUsersLoading(false);
    }
  }, [isAdmin, userStatusFilter, userRoleFilter, debouncedUserSearch, userPage]);

  const fetchGroups = useCallback(async () => {
    if (!isAdmin) return;
    setGroupsLoading(true);
    setGroupsError('');
    try {
      const data = await api.moderation.listGroups({
        status: groupStatusFilter,
        inviteRevoked: groupInviteFilter,
        q: debouncedGroupSearch,
        page: groupPage,
        limit: GROUPS_PAGE_SIZE,
      });
      setGroups(data.groups.map((g) => ({ ...g, createdAt: formatDisplayDate(g.createdAt) })));
      setGroupsPagination(data.pagination);
      if (data.pagination.page > data.pagination.totalPages) {
        setGroupPage(data.pagination.totalPages);
      }
    } catch (err) {
      setGroupsError(err instanceof ApiError ? err.message : 'Could not load study groups.');
    } finally {
      setGroupsLoading(false);
    }
  }, [isAdmin, groupStatusFilter, groupInviteFilter, debouncedGroupSearch, groupPage]);

  useEffect(() => {
    if (route.name === 'admin' && isAdmin) {
      refreshAdminOverview();
    }
  }, [route.name, isAdmin, refreshAdminOverview]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
    fetchAuditEvents();
  }, [fetchAuditEvents]);

  // Enforce least-privilege Admin-only access (FR-ADM-01, FR-AUTH-03)
  if (!currentUser || !isAdmin) {
    return (
      <AdminShell>
        <AccessDeniedState
          title="Restricted Admin Access"
          description="Only authorized pilot operators can inspect moderation queues and audit records. Student accounts do not have admin privileges."
          actionLabel={currentUser ? 'Return to dashboard' : 'Back to sign in'}
          onAction={() => navigate(currentUser ? { name: 'dashboard' } : { name: 'landing' })}
        />
      </AdminShell>
    );
  }

  const handleRefreshAll = async () => {
    if (isRefreshingAll) return;
    setIsRefreshingAll(true);
    try {
      await Promise.all([
        refreshAdminOverview(),
        fetchReports(),
        fetchUsers(),
        fetchGroups(),
        fetchAuditEvents(),
      ]);
    } finally {
      setIsRefreshingAll(false);
    }
  };

  const handleOpenModModal = (report: ModerationReport, action: string) => {
    setPendingModal({ kind: 'report', report, action });
    setReason('');
    setModError('');
  };

  const handleOpenUserStatusModal = (user: User, status: 'active' | 'suspended', actionLabel: string) => {
    setPendingModal({ kind: 'user', user, status, actionLabel });
    setReason('');
    setModError('');
  };

  const handleOpenGroupInviteModal = (group: AdminGroupSummary, inviteRevoked: boolean, actionLabel: string) => {
    setPendingModal({ kind: 'group', group, inviteRevoked, actionLabel });
    setReason('');
    setModError('');
  };

  const handleModSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingModal || isSubmittingModal) return;

    setModError('');
    setIsSubmittingModal(true);
    try {
      if (pendingModal.kind === 'report') {
        const res = await applyModerationAction(pendingModal.report.id, pendingModal.action, reason);
        if (!res.ok) {
          setModError(res.error || 'Could not apply moderation action.');
          return;
        }
        setPendingModal(null);
        setReason('');
        await Promise.all([fetchReports(), fetchGroups(), fetchAuditEvents()]);
        return;
      }

      if (pendingModal.kind === 'user') {
        const res = await updateAdminUserStatus(pendingModal.user.id, pendingModal.status, reason);
        if (!res.ok) {
          setModError(res.error || 'Could not update user status.');
          return;
        }
        setPendingModal(null);
        setReason('');
        await Promise.all([fetchUsers(), fetchAuditEvents()]);
        return;
      }

      const res = await updateAdminGroupInvite(pendingModal.group.id, pendingModal.inviteRevoked, reason);
      if (!res.ok) {
        setModError(res.error || 'Could not update group invite state.');
        return;
      }
      setPendingModal(null);
      setReason('');
      await Promise.all([fetchGroups(), fetchAuditEvents()]);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const hasReportFilters = reportStatus !== 'open' || reportCategory !== 'all' || Boolean(debouncedReportSearch);
  const hasUserFilters = userStatusFilter !== 'all' || userRoleFilter !== 'all' || Boolean(debouncedUserSearch);
  const hasGroupFilters = groupStatusFilter !== 'all' || groupInviteFilter !== 'all' || Boolean(debouncedGroupSearch);

  const isRefreshBusy = isRefreshingAll || adminOverviewLoading;

  return (
    <AdminShell>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Moderation &amp; pilot health
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Review reported content, enforce least-privilege access, and inspect audit records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={isRefreshBusy}
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isRefreshBusy ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </section>

      {adminOverviewError && (
        <div
          role="alert"
          className="p-gutter-md rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm flex items-center justify-between gap-gutter-md"
        >
          <span>{adminOverviewError}</span>
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isRefreshBusy}
            className="px-3 py-1 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

      {/* Pilot Usage Reporting Metrics (Aggregated counts per FR-REP-01) */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-gutter-md">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Open reports
          </span>
          <div className="font-headline text-headline-md text-light-error dark:text-dark-error tabular-nums mt-1">
            {adminMetrics ? adminMetrics.openReportsCount : '—'}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Reports (7d)
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {adminMetrics ? adminMetrics.reportsLast7DaysCount : '—'}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Weekly active groups
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {adminMetrics ? adminMetrics.wasgCount : '—'}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pilot students
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {adminMetrics ? adminMetrics.studentCount : '—'}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Audit events (7d)
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {adminMetrics ? adminMetrics.auditEventsCount : '—'}
          </div>
        </article>
      </section>

      {/* Moderation Queue */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
        <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Reported items queue
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              AUDIT LOGGED
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Filter reports by status">
              {(
                [
                  { key: 'open', label: 'Open' },
                  { key: 'resolved', label: 'Resolved' },
                  { key: 'dismissed', label: 'Dismissed' },
                  { key: 'all', label: 'All' },
                ] as const
              ).map((tab) => {
                const active = reportStatus === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setReportStatus(tab.key);
                      setReportPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <select
                aria-label="Filter reports by category"
                value={reportCategory}
                onChange={(e) => {
                  setReportCategory(e.target.value as 'all' | ModerationReport['category']);
                  setReportPage(1);
                }}
                className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="all">All categories</option>
                <option value="broken_link">Broken link</option>
                <option value="unauthorized_invite">Unauthorized invite</option>
                <option value="inappropriate_content">Inappropriate content</option>
                <option value="other">Other</option>
              </select>

              <div className="relative flex items-center min-w-[220px]">
                <Search
                  className="w-4 h-4 absolute left-3 text-light-outline dark:text-dark-outline pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search moderation reports"
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  placeholder="Search code, issue, reporter"
                  className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-9 pr-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
            </div>
          </div>
        </header>

        {reportsError ? (
          <div role="alert" className="p-gutter-lg text-center text-light-error dark:text-dark-error font-body text-body-sm">
            {reportsError}
          </div>
        ) : reportsLoading && reports.length === 0 ? (
          <div className="p-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Loading moderation reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-1.5">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {hasReportFilters ? 'No matching reports' : 'All caught up — no open reports'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {hasReportFilters
                ? 'Try clearing your search query or switching status and category filters.'
                : 'New reports submitted from student study groups will appear here for review.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {reports.map((report) => {
              const primaryAction =
                (report.category === 'broken_link' || report.category === 'inappropriate_content') &&
                Boolean(report.resourceId)
                  ? 'Remove resource'
                  : report.category === 'unauthorized_invite' && Boolean(report.groupId)
                    ? 'Revoke invite'
                    : 'Resolve report';

              return (
                <div
                  key={report.id}
                  className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                        {report.code || report.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">
                        {report.category.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-mono-sm uppercase ${
                          report.status === 'open'
                            ? 'bg-light-error-container/70 dark:bg-dark-error-container/70 text-light-on-error-container dark:text-dark-on-error-container'
                            : report.status === 'resolved'
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {report.status}
                      </span>
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {report.title}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Reported by {report.reporterName} · {report.createdAt}
                    </span>
                  </div>
                  {report.status === 'open' && (
                    <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenModModal(report, 'Dismiss')}
                        className="px-gutter-md py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                      >
                        Dismiss
                      </button>
                      {primaryAction !== 'Resolve report' && (
                        <button
                          type="button"
                          onClick={() => handleOpenModModal(report, 'Resolve report')}
                          className="px-gutter-md py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                        >
                          Resolve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenModModal(report, primaryAction)}
                        className={`px-gutter-md py-1.5 rounded-full font-label text-label-md hover:opacity-90 cursor-pointer ${
                          primaryAction === 'Remove resource'
                            ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                            : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        }`}
                      >
                        {primaryAction}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <footer className="px-gutter-lg py-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <PaginationBar pagination={reportsPagination} loading={reportsLoading} onPageChange={setReportPage} />
        </footer>
      </article>

      {/* User Accounts Management */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
        <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              User accounts
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              STATUS CONTROL
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Filter users by status">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'active', label: 'Active' },
                  { key: 'suspended', label: 'Suspended' },
                  { key: 'pending_deletion', label: 'Pending deletion' },
                ] as const
              ).map((tab) => {
                const active = userStatusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setUserStatusFilter(tab.key);
                      setUserPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <select
                aria-label="Filter users by role"
                value={userRoleFilter}
                onChange={(e) => {
                  setUserRoleFilter(e.target.value as 'all' | UserRole);
                  setUserPage(1);
                }}
                className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="all">All roles</option>
                <option value="student">Students</option>
                <option value="admin">Admins</option>
              </select>

              <div className="relative flex items-center min-w-[220px]">
                <Search
                  className="w-4 h-4 absolute left-3 text-light-outline dark:text-dark-outline pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search user accounts"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name or email"
                  className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-9 pr-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
            </div>
          </div>
        </header>

        {usersError ? (
          <div role="alert" className="p-gutter-lg text-center text-light-error dark:text-dark-error font-body text-body-sm">
            {usersError}
          </div>
        ) : usersLoading && users.length === 0 ? (
          <div className="p-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Loading user accounts...
          </div>
        ) : users.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-1.5">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {hasUserFilters ? 'No matching user accounts' : 'No user accounts found'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {hasUserFilters
                ? 'Try clearing your search query or adjusting status and role filters.'
                : 'Registered campus pilot users will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {users.map((user) => (
              <div
                key={user.id}
                className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {user.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm uppercase">
                      {user.role}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-mono-sm uppercase ${
                        user.status === 'active'
                          ? 'bg-success-container text-on-success-container'
                          : user.status === 'suspended'
                            ? 'bg-light-error-container/70 dark:bg-dark-error-container/70 text-light-on-error-container dark:text-dark-on-error-container'
                            : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {user.status.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {user.email} · {user.academicContext}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {user.role === 'admin' ? (
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Protected
                    </span>
                  ) : user.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenUserStatusModal(user, 'suspended', 'Suspend user')}
                      className="px-gutter-md py-1.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      Suspend
                    </button>
                  ) : user.status === 'suspended' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenUserStatusModal(user, 'active', 'Reactivate user')}
                      className="px-gutter-md py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      Reactivate
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenUserStatusModal(user, 'active', 'Restore account')}
                      className="px-gutter-md py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      Restore account
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <footer className="px-gutter-lg py-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <PaginationBar pagination={usersPagination} loading={usersLoading} onPageChange={setUserPage} />
        </footer>
      </article>

      {/* Study Groups Management (Metadata Only) */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
        <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Study groups
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              METADATA &amp; INVITES
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Filter groups by status">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'active', label: 'Active' },
                  { key: 'archived', label: 'Archived' },
                ] as const
              ).map((tab) => {
                const active = groupStatusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setGroupStatusFilter(tab.key);
                      setGroupPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <select
                aria-label="Filter groups by invite state"
                value={groupInviteFilter}
                onChange={(e) => {
                  setGroupInviteFilter(e.target.value as 'all' | 'true' | 'false');
                  setGroupPage(1);
                }}
                className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="all">All invites</option>
                <option value="false">Invite active</option>
                <option value="true">Invite revoked</option>
              </select>

              <div className="relative flex items-center min-w-[220px]">
                <Search
                  className="w-4 h-4 absolute left-3 text-light-outline dark:text-dark-outline pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search study groups"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                  placeholder="Search course code or name"
                  className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-9 pr-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
            </div>
          </div>
        </header>

        {groupsError ? (
          <div role="alert" className="p-gutter-lg text-center text-light-error dark:text-dark-error font-body text-body-sm">
            {groupsError}
          </div>
        ) : groupsLoading && groups.length === 0 ? (
          <div className="p-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Loading study groups...
          </div>
        ) : groups.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-1.5">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {hasGroupFilters ? 'No matching study groups' : 'No study groups found'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {hasGroupFilters
                ? 'Try clearing your search query or adjusting status and invite filters.'
                : 'Study group metadata will appear here once created.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {groups.map((group) => (
              <div
                key={group.id}
                className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                      {group.courseCode}
                    </span>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {group.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-mono-sm uppercase ${
                        group.status === 'active'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {group.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-mono-sm uppercase ${
                        group.inviteRevoked
                          ? 'bg-light-error-container/70 dark:bg-dark-error-container/70 text-light-on-error-container dark:text-dark-on-error-container'
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {group.inviteRevoked ? 'Invite revoked' : 'Invite active'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'} ·{' '}
                    {group.isPrivate ? 'Private' : 'Open'} · Created {group.createdAt}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {group.status !== 'active' ? (
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Archived
                    </span>
                  ) : group.inviteRevoked ? (
                    <button
                      type="button"
                      onClick={() => handleOpenGroupInviteModal(group, false, 'Restore invite')}
                      className="px-gutter-md py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      Restore invite
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenGroupInviteModal(group, true, 'Revoke invite')}
                      className="px-gutter-md py-1.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      Revoke invite
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <footer className="px-gutter-lg py-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <PaginationBar pagination={groupsPagination} loading={groupsLoading} onPageChange={setGroupPage} />
        </footer>
      </article>

      {/* Audit Log */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Audit trail</h2>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
            <select
              aria-label="Filter audit trail by date range"
              value={auditRange}
              onChange={(e) => {
                setAuditRange(e.target.value as '7d' | '30d' | 'all');
                setAuditPage(1);
              }}
              className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="all">All time</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>

            <div className="relative flex items-center min-w-[220px]">
              <Search
                className="w-4 h-4 absolute left-3 text-light-outline dark:text-dark-outline pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search audit trail"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search actor, action, reason"
                className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-9 pr-3.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </div>
          </div>
        </div>

        {auditError ? (
          <div role="alert" className="text-light-error dark:text-dark-error font-body text-body-sm">
            {auditError}
          </div>
        ) : auditLoading && auditEvents.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Loading audit records...
          </p>
        ) : auditEvents.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No audit events match the current filter.
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {auditEvents.map((ev) => (
              <li key={ev.id}>
                {ev.timestamp} · {ev.actorLabel} · {ev.action} · Reason: {ev.reason}
              </li>
            ))}
          </ul>
        )}

        <div className="pt-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <PaginationBar pagination={auditPagination} loading={auditLoading} onPageChange={setAuditPage} />
        </div>
      </article>

      {/* Moderation / User Status Action Modal (Requires Reason per PRD FR-ADM-02) */}
      <Modal
        open={!!pendingModal}
        onClose={() => {
          if (!isSubmittingModal) setPendingModal(null);
        }}
        titleId="mod-modal-title"
      >
        <form onSubmit={handleModSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="mod-modal-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {pendingModal?.kind === 'report'
              ? `${pendingModal.action} (${pendingModal.report.code || pendingModal.report.id})`
              : pendingModal?.kind === 'user'
                ? `${pendingModal.actionLabel} (${pendingModal.user.email})`
                : pendingModal?.kind === 'group'
                  ? `${pendingModal.actionLabel} (${pendingModal.group.courseCode})`
                  : 'Confirm action'}
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Audit reason (required)
            </span>
            <input
              type="text"
              required
              disabled={isSubmittingModal}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                pendingModal?.kind === 'user'
                  ? 'e.g. Policy violation review or student restoration request'
                  : pendingModal?.kind === 'group'
                    ? 'e.g. Confirmed leaked invite link or owner rotation verified'
                    : 'e.g. Verified broken spam link'
              }
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface disabled:opacity-60"
            />
          </label>
          {modError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {modError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              disabled={isSubmittingModal}
              onClick={() => setPendingModal(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingModal}
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              {isSubmittingModal ? 'Applying...' : 'Record & apply'}
            </button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
};
