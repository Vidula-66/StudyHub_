import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { AuthShell } from '../components/Layout';
import { useApp } from '../context/AppContext';

export const CreateJoinGroupScreen: React.FC = () => {
  const { navigate, createGroup, joinByInviteCode, pendingInviteCode, clearPendingInviteCode } = useApp();

  // Create form state
  const [name, setName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Join form state
  const [joinCode, setJoinCode] = useState(() => pendingInviteCode || 'CS305-NET1');
  const [joinError, setJoinError] = useState('');

  useEffect(() => {
    if (pendingInviteCode) {
      setJoinCode(pendingInviteCode);
      clearPendingInviteCode();
    }
  }, [pendingInviteCode, clearPendingInviteCode]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;
    setCreateError('');
    setIsCreating(true);
    const res = await createGroup({ name, courseCode, description, isPrivate });
    if (!res.ok) {
      setCreateError(res.error || 'Could not create group.');
      setIsCreating(false);
      return;
    }
    if (res.data) {
      setCreateSuccess(`Created "${res.data.name}" (${res.data.inviteCode})! Opening group workspace...`);
      setTimeout(() => {
        setIsCreating(false);
        navigate({ name: 'group_workspace', groupId: res.data!.id });
      }, 350);
    } else {
      setIsCreating(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    const res = await joinByInviteCode(joinCode);
    if (!res.ok) {
      setJoinError(res.error || 'Invalid invite code.');
      return;
    }
    if (res.data) {
      navigate({ name: 'group_workspace', groupId: res.data.id });
    }
  };

  return (
    <AuthShell activeNav="groups">
      <div className="flex flex-col gap-gutter-sm">
        <button
          type="button"
          onClick={() => navigate({ name: 'dashboard' })}
          className="inline-flex items-center gap-1.5 self-start text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary font-label text-label-md transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to dashboard</span>
        </button>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Create or join a study group
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
          Start a new private group for your subject or enter an invite code from a classmate.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left 7 Columns: Create Study Group Form */}
        <section className="lg:col-span-7">
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
            <header className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Create a new study group
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                You will become the group owner and receive an invite code to share.
              </p>
            </header>

            <form onSubmit={handleCreateSubmit} noValidate className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <label className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Group name
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. CS305 Computer Networks"
                    className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Course code
                  </span>
                  <input
                    type="text"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder="CS-305"
                    className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Description
                </span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What will members coordinate here? (e.g. Lab assignments, lecture notes, exam revision)"
                  className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                />
              </label>

              <label className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between gap-gutter-md cursor-pointer">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Private invite-only group
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Only students with a valid invite code can view resources and tasks.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  aria-label="Private invite-only group"
                  className="w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                />
              </label>

              {createError && (
                <div
                  role="alert"
                  className="p-3 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
                >
                  {createError}
                </div>
              )}

              {createSuccess && (
                <div className="p-3 rounded-md bg-success-container text-on-success-container font-body text-body-sm">
                  {createSuccess}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => navigate({ name: 'dashboard' })}
                  className="inline-flex items-center justify-center px-gutter-lg py-2.5 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <span className="font-label text-label-lg">
                    {isCreating ? 'Creating...' : 'Create study group'}
                  </span>
                </button>
              </div>
            </form>
          </article>
        </section>

        {/* Right 5 Columns: Join via Invite Code */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Join with invite code
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Paste the code from your peer or try <span className="font-mono text-mono-sm">CS305-NET1</span> or{' '}
                <span className="font-mono text-mono-sm">CS301-AVL9</span>.
              </p>
            </header>

            <form onSubmit={handleJoinSubmit} noValidate className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Invite code
                </span>
                <div className="relative flex items-center">
                  <KeyRound
                    className="w-[18px] h-[18px] absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value);
                      if (joinError) setJoinError('');
                    }}
                    placeholder="CS305-NET1"
                    className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-10 pr-3.5 py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                  />
                </div>
              </label>

              {joinError && (
                <div
                  role="alert"
                  className="p-3 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
                >
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors cursor-pointer"
              >
                <span className="font-label text-label-lg">Accept invite</span>
              </button>
            </form>
          </article>
        </section>
      </div>
    </AuthShell>
  );
};
