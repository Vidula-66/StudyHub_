import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AccessDeniedState, AuthShell, GroupSubNav } from '../components/Layout';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import { User } from '../types';
import { getInitials } from '../utils/format';

export const GroupMembersScreen: React.FC<{ groupId: string }> = ({ groupId }) => {
  const {
    state,
    currentUser,
    navigate,
    isGroupMember,
    isGroupOwner,
    getGroupMembers,
    rotateInviteCode,
    transferOwnership,
    removeMember,
    leaveGroup,
    pushToast,
  } = useApp();

  const [copiedCode, setCopiedCode] = useState(false);
  const [transferTarget, setTransferTarget] = useState<User | null>(null);
  const [removeTarget, setRemoveTarget] = useState<User | null>(null);
  const [leaveGuardOpen, setLeaveGuardOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const group = state.groups.find((g) => g.id === groupId && g.status === 'active');

  if (!currentUser || !group || !isGroupMember(groupId)) {
    return (
      <AuthShell activeNav="groups">
        <AccessDeniedState
          title="Private study group access required"
          description="You must be an active member of this study group to view its member directory."
          actionLabel="Back to dashboard"
          onAction={() => navigate({ name: 'dashboard' })}
        />
      </AuthShell>
    );
  }

  const members = getGroupMembers(groupId);
  const ownerFlag = isGroupOwner(groupId);

  const handleCopyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(group.inviteCode).catch(() => {});
    }
    setCopiedCode(true);
    pushToast(`Copied invite code ${group.inviteCode}`);
    setTimeout(() => setCopiedCode(false), 1200);
  };

  const handleCopyInviteLink = () => {
    const shareUrl = `${window.location.origin}/?invite=${encodeURIComponent(group.inviteCode)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    pushToast('Invite link copied to clipboard');
  };

  const handleLeaveClick = () => {
    if (ownerFlag && members.length > 1) {
      setLeaveGuardOpen(true);
    } else {
      setLeaveConfirmOpen(true);
    }
  };

  return (
    <AuthShell activeNav="groups">
      <section className="flex flex-col gap-gutter-md">
        <button
          type="button"
          onClick={() => navigate({ name: 'group_workspace', groupId })}
          className="inline-flex items-center gap-1.5 self-start text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary font-label text-label-md transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to group overview</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm">
                {group.courseCode}
              </span>
              <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Members — {group.name}
              </h1>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Manage group invitations, member roles, and ownership safeguards.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLeaveClick}
            className="px-gutter-lg py-2.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg hover:opacity-90 self-start md:self-auto cursor-pointer"
          >
            Leave group
          </button>
        </div>

        <GroupSubNav groupId={groupId} active="members" />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Members List (8 cols) */}
        <article className="lg:col-span-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Active members
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {members.length} {members.length === 1 ? 'MEMBER' : 'MEMBERS'}
            </span>
          </header>

          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {members.map(({ user, role }) => {
              const isSelf = user.id === currentUser.id;
              return (
                <div key={user.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-md">
                    <span
                      className={`w-9 h-9 rounded-full inline-flex items-center justify-center font-label text-label-md shrink-0 ${
                        role === 'owner'
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary'
                      }`}
                    >
                      {getInitials(user.name)}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {user.name} {isSelf ? '(You)' : ''}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {user.email}
                      </span>
                    </div>
                  </div>

                  {role === 'owner' ? (
                    <span className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-md">
                      Owner
                    </span>
                  ) : ownerFlag ? (
                    <div className="flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => setTransferTarget(user)}
                        className="px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                      >
                        Transfer owner
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(user)}
                        className="px-3 py-1 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md hover:opacity-90 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Member
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </article>

        {/* Invite Management (4 cols) */}
        <aside className="lg:col-span-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Group invite code
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Share this code with classmates to grant access to {group.name}.
          </p>

          {group.inviteRevoked ? (
            <div className="p-3 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm">
              Current invite code was revoked by moderation. {ownerFlag ? 'Rotate below to issue a new code.' : 'Ask the group owner to rotate the invite code.'}
            </div>
          ) : (
            <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-between">
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                {group.inviteCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="font-label text-label-md text-light-primary dark:text-dark-primary cursor-pointer"
              >
                {copiedCode ? 'Copied!' : 'Copy'}
              </button>
            </div>
          )}

          {!group.inviteRevoked && (
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="w-full py-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-label text-label-lg text-light-primary dark:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Copy invite link
            </button>
          )}

          {ownerFlag && (
            <button
              type="button"
              onClick={() => rotateInviteCode(groupId)}
              className="w-full py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
            >
              Rotate invite code
            </button>
          )}
        </aside>
      </div>

      {/* Transfer Ownership Confirmation Modal */}
      <Modal open={!!transferTarget} onClose={() => setTransferTarget(null)} titleId="mem-transfer-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="mem-transfer-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Transfer group ownership?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <strong>{transferTarget?.name}</strong> will become the owner of {group.name}, and your role will change to Member.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setTransferTarget(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (transferTarget) transferOwnership(groupId, transferTarget.id);
                setTransferTarget(null);
              }}
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Confirm transfer
            </button>
          </div>
        </div>
      </Modal>

      {/* Remove Member Confirmation Modal */}
      <Modal open={!!removeTarget} onClose={() => setRemoveTarget(null)} titleId="mem-remove-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="mem-remove-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Remove {removeTarget?.name}?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            They will immediately lose access to {group.name}. Any tasks assigned to them will be flagged for reassignment.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setRemoveTarget(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (removeTarget) removeMember(groupId, removeTarget.id);
                setRemoveTarget(null);
              }}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer"
            >
              Remove member
            </button>
          </div>
        </div>
      </Modal>

      {/* Leave Group Guard Modal (Owner with members) */}
      <Modal open={leaveGuardOpen} onClose={() => setLeaveGuardOpen(false)} titleId="mem-leave-guard-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="mem-leave-guard-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Transfer ownership first
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            As the group owner, please transfer ownership to another member before leaving {group.name}.
          </p>
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setLeaveGuardOpen(false)}
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </Modal>

      {/* Leave Group Confirmation Modal */}
      <Modal open={leaveConfirmOpen} onClose={() => setLeaveConfirmOpen(false)} titleId="mem-leave-confirm-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="mem-leave-confirm-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Leave {group.name}?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {members.length <= 1
              ? 'You are the only remaining member. Leaving will archive this study group.'
              : 'Your membership and access to this group’s tasks and resources will end immediately.'}
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setLeaveConfirmOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setLeaveConfirmOpen(false);
                leaveGroup(groupId);
              }}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer"
            >
              Leave group
            </button>
          </div>
        </div>
      </Modal>
    </AuthShell>
  );
};
