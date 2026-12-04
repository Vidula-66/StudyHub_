import React, { useMemo, useState } from 'react';
import { AccessDeniedState, AdminShell } from '../components/Layout';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import { ModerationReport } from '../types';

export const AdminConsoleScreen: React.FC = () => {
  const { state, currentUser, adminMetrics, navigate, switchDemoAccount, applyModerationAction } = useApp();

  const [pendingAction, setPendingAction] = useState<{ report: ModerationReport; action: string } | null>(null);
  const [reason, setReason] = useState('');
  const [modError, setModError] = useState('');

  const openReports = useMemo(() => state.reports.filter((r) => r.status === 'open'), [state.reports]);

  // Weekly Active Study Groups (WASG): prefer server-computed adminMetrics
  const wasgCount = useMemo(() => {
    if (adminMetrics) return adminMetrics.wasgCount;
    return state.groups.filter((g) => {
      if (g.status !== 'active') return false;
      const memberCount = state.memberships.filter((m) => m.groupId === g.id).length;
      const hasAction =
        state.tasks.some((t) => t.groupId === g.id) ||
        state.resources.some((r) => r.groupId === g.id) ||
        state.activities.some((a) => a.groupId === g.id);
      return memberCount >= 2 && hasAction;
    }).length;
  }, [adminMetrics, state.groups, state.memberships, state.tasks, state.resources, state.activities]);

  const studentCount = useMemo(() => {
    if (adminMetrics) return adminMetrics.studentCount;
    return state.users.filter((u) => u.role === 'student' && u.status === 'active').length;
  }, [adminMetrics, state.users]);

  // Enforce least-privilege Admin-only access (FR-ADM-01, FR-AUTH-03)
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <AdminShell>
        <AccessDeniedState
          title="Restricted Admin Access"
          description="Only authorized pilot operators can inspect moderation queues and audit records. Student accounts do not have admin privileges."
          actionLabel={currentUser ? 'Return to dashboard' : 'Back to sign in'}
          onAction={() => navigate(currentUser ? { name: 'dashboard' } : { name: 'landing' })}
          secondaryLabel="Sign in as Pilot Admin"
          onSecondary={() => switchDemoAccount('ops@studyhub.edu.in')}
        />
      </AdminShell>
    );
  }

  const handleOpenModModal = (report: ModerationReport, action: string) => {
    setPendingAction({ report, action });
    setReason('');
    setModError('');
  };

  const handleModSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    const res = await applyModerationAction(pendingAction.report.id, pendingAction.action, reason);
    if (!res.ok) {
      setModError(res.error || 'Could not apply moderation action.');
      return;
    }
    setPendingAction(null);
    setReason('');
  };

  return (
    <AdminShell>
      <section className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Moderation &amp; pilot health
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Review reported content, enforce least-privilege access, and inspect audit records.
        </p>
      </section>

      {/* Pilot Usage Reporting Metrics (Aggregated counts per FR-REP-01) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Open reports
          </span>
          <div className="font-headline text-headline-md text-light-error dark:text-dark-error tabular-nums mt-1">
            {openReports.length}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Weekly active groups
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {wasgCount}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pilot students
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {studentCount}
          </div>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Audit events (7d)
          </span>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {state.auditEvents.length}
          </div>
        </article>
      </section>

      {/* Moderation Queue */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
        <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Reported items queue
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            AUDIT LOGGED
          </span>
        </header>

        {openReports.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-1.5">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              All caught up — no open reports
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              New reports submitted from student study groups will appear here for review.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {openReports.map((report) => {
              const primaryAction =
                report.category === 'broken_link' && report.resourceId
                  ? 'Remove resource'
                  : report.category === 'unauthorized_invite' && report.groupId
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
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {report.title}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Reported by {report.reporterName} · {report.createdAt}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenModModal(report, 'Dismiss')}
                      className="px-gutter-md py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                    >
                      Dismiss
                    </button>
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
                </div>
              );
            })}
          </div>
        )}
      </article>

      {/* Audit Log */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Audit trail</h2>
        <ul className="flex flex-col gap-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {state.auditEvents.map((ev) => (
            <li key={ev.id}>
              {ev.timestamp} · {ev.actorLabel} · {ev.action} · Reason: {ev.reason}
            </li>
          ))}
        </ul>
      </article>

      {/* Moderation Action Modal (Requires Reason per PRD FR-ADM-02) */}
      <Modal open={!!pendingAction} onClose={() => setPendingAction(null)} titleId="mod-modal-title">
        <form onSubmit={handleModSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="mod-modal-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {pendingAction ? `${pendingAction.action} (${pendingAction.report.code || pendingAction.report.id})` : 'Confirm moderation action'}
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Audit reason (required)
            </span>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Verified broken spam link"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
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
              onClick={() => setPendingAction(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Record &amp; apply
            </button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
};
