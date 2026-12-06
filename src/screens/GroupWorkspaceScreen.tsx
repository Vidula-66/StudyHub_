import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flag,
  FolderOpen,
  History,
  Plus,
  Users,
} from 'lucide-react';
import { AccessDeniedState, AuthShell } from '../components/Layout';
import { SafeImage } from '../components/MediaImage';
import { Modal } from '../components/Modal';
import { TaskStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { ModerationReport, ResourceItem, ResourceType } from '../types';
import { getInitials } from '../utils/format';
import {
  DEFAULT_GROUP_COVER,
  DEFAULT_RESOURCE_THUMB,
  getGroupCoverImage,
  getResourceThumbnail,
} from '../utils/media';

export const GroupWorkspaceScreen: React.FC<{ groupId: string }> = ({ groupId }) => {
  const {
    state,
    currentUser,
    navigate,
    isGroupMember,
    getUserGroups,
    getGroupMembers,
    toggleTaskStatus,
    createTask,
    addResource,
    downloadResource,
    submitReport,
    pushToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'tasks' | 'resources' | 'members' | 'activity'>('tasks');
  const [copied, setCopied] = useState(false);

  // Create Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('10 Dec 2026');
  const [taskError, setTaskError] = useState('');

  // Add Resource Modal
  const [resModalOpen, setResModalOpen] = useState(false);
  const [newResTitle, setNewResTitle] = useState('');
  const [newResUrl, setNewResUrl] = useState('');
  const [newResType, setNewResType] = useState<ResourceType>('link');
  const [newResSize, setNewResSize] = useState('External link');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resError, setResError] = useState('');
  const [isSubmittingRes, setIsSubmittingRes] = useState(false);

  // View Resource Modal
  const [viewingResource, setViewingResource] = useState<ResourceItem | null>(null);

  // Report Modal
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportingResource, setReportingResource] = useState<ResourceItem | null>(null);
  const [reportTitle, setReportTitle] = useState('');
  const [reportCategory, setReportCategory] = useState<ModerationReport['category']>('broken_link');
  const [reportError, setReportError] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const group = state.groups.find((g) => g.id === groupId && g.status === 'active');
  const userGroups = getUserGroups();

  if (!currentUser || !group || !isGroupMember(groupId)) {
    return (
      <AuthShell activeNav="groups">
        <AccessDeniedState
          title="Private study group access required"
          description="You do not have an active membership for this study group, or the invite has expired."
          actionLabel="Back to dashboard"
          onAction={() => navigate({ name: 'dashboard' })}
          secondaryLabel="Join with invite code"
          onSecondary={() => navigate({ name: 'create_join' })}
        />
      </AuthShell>
    );
  }

  const members = getGroupMembers(groupId);
  const groupTasks = state.tasks.filter((t) => t.groupId === groupId);
  const groupResources = state.resources.filter((r) => r.groupId === groupId);
  const groupActivities = state.activities.filter((a) => a.groupId === groupId);

  const overdueCount = groupTasks.filter((t) => t.status === 'overdue').length;
  const openCount = groupTasks.filter((t) => t.status === 'in_progress').length;
  const doneCount = groupTasks.filter((t) => t.status === 'completed').length;
  const progressPct = groupTasks.length > 0 ? Math.round((doneCount / groupTasks.length) * 100) : 0;

  const pinnedResources = useMemo(
    () => groupResources.slice(0, 2),
    [groupResources]
  );

  const handleCopyInvite = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(group.inviteCode).catch(() => {});
    }
    setCopied(true);
    pushToast(`Copied invite code ${group.inviteCode}`);
    setTimeout(() => setCopied(false), 1400);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskError('');
    const assigneeId = newTaskAssignee || members[0]?.user.id || currentUser.id;
    const res = await createTask(groupId, {
      title: newTaskTitle,
      assigneeId,
      dueDate: newTaskDue,
    });
    if (!res.ok) {
      setTaskError(res.error || 'Could not create task.');
      return;
    }
    setNewTaskTitle('');
    setNewTaskDue('10 Dec 2026');
    setTaskModalOpen(false);
    setActiveTab('tasks');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setResError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['pdf', 'docx', 'png'].includes(ext)) {
      setResError('Unsupported file type. Only PDF, DOCX, and PNG files are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setResError('File exceeds the 10 MB size limit. Choose a smaller file or share an external link.');
      e.target.value = '';
      return;
    }
    setNewResTitle(file.name);
    setNewResType(ext as ResourceType);
    setNewResUrl(`file://local/${file.name}`);
    setSelectedFile(file);
    const kb = Math.max(1, Math.round(file.size / 1024));
    setNewResSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
  };

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRes) return;
    setResError('');
    setIsSubmittingRes(true);
    const res = await addResource(groupId, {
      title: newResTitle,
      type: newResType,
      urlOrRef: newResUrl,
      fileSizeLabel: newResSize,
      file: selectedFile,
    });
    setIsSubmittingRes(false);
    if (!res.ok) {
      setResError(res.error || 'Could not add resource.');
      return;
    }
    setNewResTitle('');
    setNewResUrl('');
    setNewResType('link');
    setNewResSize('External link');
    setSelectedFile(null);
    setResModalOpen(false);
    setActiveTab('resources');
  };

  const openReportModal = (resource: ResourceItem | null = null) => {
    setReportingResource(resource);
    setReportTitle('');
    setReportCategory(resource ? 'broken_link' : 'unauthorized_invite');
    setReportError('');
    setReportModalOpen(true);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReport) return;
    setReportError('');
    setIsSubmittingReport(true);
    const res = await submitReport({
      groupId,
      resourceId: reportingResource?.id,
      title: reportTitle,
      category: reportCategory,
    });
    setIsSubmittingReport(false);
    if (!res.ok) {
      setReportError(res.error || 'Could not submit report.');
      return;
    }
    setReportTitle('');
    setReportingResource(null);
    setReportModalOpen(false);
  };

  return (
    <AuthShell activeNav="groups">
      {/* Contextual Breadcrumb & Group Header */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate({ name: 'dashboard' })}
            className="inline-flex items-center gap-1.5 self-start text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary font-label text-label-md transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to dashboard</span>
          </button>

          {userGroups.length > 1 && (
            <label className="inline-flex items-center gap-2">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Switch group:
              </span>
              <select
                aria-label="Switch active study group"
                value={groupId}
                onChange={(e) => navigate({ name: 'group_workspace', groupId: e.target.value })}
                className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1 font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                {userGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.courseCode} · {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex items-start gap-gutter-md">
            <div className="hidden sm:block w-24 aspect-[16/10] rounded-md overflow-hidden border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container shrink-0 mt-0.5">
              <SafeImage
                src={getGroupCoverImage(group)}
                fallbackSrc={DEFAULT_GROUP_COVER}
                alt={`${group.name} study group cover`}
                className="w-full h-full object-cover block dark:brightness-95"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm">
                  {group.courseCode}
                </span>
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  {group.name}
                </h1>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
                {group.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {/* Invite Code Pill */}
            <div className="inline-flex items-center gap-gutter-sm px-3.5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Invite:
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                {group.inviteRevoked ? 'REVOKED' : copied ? 'Copied!' : group.inviteCode}
              </span>
              {!group.inviteRevoked && (
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  aria-label="Copy invite code"
                  className="text-light-primary dark:text-dark-primary hover:opacity-80 cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => openReportModal(null)}
              aria-label="Report an issue in this group"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-error dark:hover:text-dark-error transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setResError('');
                setResModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors cursor-pointer"
            >
              <span className="font-label text-label-lg whitespace-nowrap">Add resource</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTaskError('');
                setNewTaskAssignee(members[0]?.user.id || currentUser.id);
                setTaskModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors cursor-pointer"
            >
              <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="font-label text-label-lg whitespace-nowrap">Create task</span>
            </button>
          </div>
        </div>
      </section>

      {/* Workspace Tabs */}
      <div className="flex flex-col gap-gutter-lg">
        <div
          role="tablist"
          aria-label="Group workspace sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 self-start rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'tasks'}
            onClick={() => setActiveTab('tasks')}
            className={`inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <CheckCircle2 className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Tasks</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'resources'}
            onClick={() => setActiveTab('resources')}
            className={`inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'resources'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <FolderOpen className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Resources</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'members'}
            onClick={() => setActiveTab('members')}
            className={`inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'members'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Users className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Members</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'activity'}
            onClick={() => setActiveTab('activity')}
            className={`inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'activity'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <History className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Activity</span>
          </button>
        </div>

        {/* 12-Column Workspace Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Main Tab Content (8 Columns) */}
          <div className="lg:col-span-8">
            {activeTab === 'tasks' && (
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
                <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Group tasks
                  </h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {groupTasks.length} ITEMS · {doneCount} COMPLETED
                  </span>
                </header>

                {groupTasks.length === 0 ? (
                  <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
                    <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      No tasks created yet
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Coordinate coursework by creating the first task and assigning a due date.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTaskModalOpen(true)}
                      className="mt-2 px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                    >
                      Create first task
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                    {groupTasks.map((task) => {
                      const assignee = state.users.find((u) => u.id === task.assigneeId);
                      const isDone = task.status === 'completed';
                      return (
                        <div
                          key={task.id}
                          className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low/50 dark:hover:bg-dark-surface-container/50 transition-colors"
                        >
                          <div className="flex items-start gap-gutter-md">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => toggleTaskStatus(task.id)}
                              aria-label={`Mark ${task.title} complete`}
                              className="mt-1 w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary cursor-pointer"
                            />
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`font-title text-title-md ${
                                  isDone
                                    ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                    : 'text-light-on-surface dark:text-dark-on-surface'
                                }`}
                              >
                                {task.title}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {assignee
                                  ? `Assigned to ${assignee.name}`
                                  : task.assigneeUnassignedNote || 'Unassigned'}{' '}
                                · {isDone ? `Completed ${task.completedAt || task.updatedAt}` : `Due ${task.dueDate}`}
                              </span>
                            </div>
                          </div>
                          <TaskStatusBadge status={task.status} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            )}

            {activeTab === 'resources' && (
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
                <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Shared resources
                  </h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {groupResources.length} ITEMS
                  </span>
                </header>

                {groupResources.length === 0 ? (
                  <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
                    <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      No shared resources yet
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Add lecture PDFs, lab sheets, or study links so everyone stays aligned.
                    </p>
                    <button
                      type="button"
                      onClick={() => setResModalOpen(true)}
                      className="mt-2 px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                    >
                      Add first resource
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                    {groupResources.map((res) => {
                      const creator = state.users.find((u) => u.id === res.creatorId)?.name ?? 'Member';
                      const thumb = getResourceThumbnail(res.type);
                      return (
                        <div key={res.id} className="p-gutter-md flex items-center justify-between gap-gutter-md">
                          <div className="flex items-center gap-gutter-md min-w-0">
                            <span className="w-11 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40 overflow-hidden inline-flex items-center justify-center shrink-0">
                              <SafeImage
                                src={thumb.src}
                                fallbackSrc={DEFAULT_RESOURCE_THUMB}
                                alt={thumb.alt}
                                className="w-full h-full object-contain block"
                              />
                            </span>
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {res.title}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                Shared by {creator} · {res.createdAt} · {res.fileSizeLabel}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-gutter-sm shrink-0">
                            <button
                              type="button"
                              onClick={() => openReportModal(res)}
                              aria-label={`Report ${res.title}`}
                              className="w-8 h-8 rounded-full text-light-outline hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Flag className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingResource(res)}
                              className="px-gutter-md py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            )}

            {activeTab === 'members' && (
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
                <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Group members
                  </h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {members.length} TOTAL
                  </span>
                </header>
                <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                  {members.map(({ user, role }) => (
                    <div key={user.id} className="p-gutter-md flex items-center justify-between gap-gutter-md">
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
                            {user.name} {user.id === currentUser.id ? '(You)' : ''}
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
                      ) : (
                        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Member
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            )}

            {activeTab === 'activity' && (
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Recent group activity
                </h2>
                {groupActivities.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No activity recorded yet. Task updates and shared resources will appear here chronologically.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-gutter-md">
                    {groupActivities.map((act) => (
                      <li key={act.id} className="flex items-start gap-gutter-sm">
                        <span
                          className={`w-2 h-2 mt-2 rounded-full shrink-0 ${
                            act.actionType === 'task_completed'
                              ? 'bg-success'
                              : 'bg-light-primary dark:bg-dark-primary'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex flex-col">
                          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                            <strong>{act.actorName}</strong> {act.summary} <em>{act.targetName}</em>
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {act.timestamp}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )}
          </div>

          {/* Contextual Right Rail (4 Columns) */}
          <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
            {/* Group Progress Summary */}
            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Group progress
                </h2>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'group_tasks', groupId })}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Full task board
                </button>
              </header>

              <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-gutter-xs text-center pt-gutter-xs">
                <div className="p-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                  <div className="font-headline text-title-md text-light-error dark:text-dark-error tabular-nums">
                    {overdueCount}
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Overdue
                  </div>
                </div>
                <div className="p-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                  <div className="font-headline text-title-md text-warning tabular-nums">{openCount}</div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Open
                  </div>
                </div>
                <div className="p-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                  <div className="font-headline text-title-md text-success tabular-nums">{doneCount}</div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Done
                  </div>
                </div>
              </div>
            </article>

            {/* Quick Pinned Resources */}
            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Pinned materials
                </h2>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'group_resources', groupId })}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  All resources
                </button>
              </div>
              {pinnedResources.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No materials shared yet.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm">
                  {pinnedResources.map((res) => {
                    const thumb = getResourceThumbnail(res.type);
                    return (
                      <li key={res.id}>
                        <button
                          type="button"
                          onClick={() => setViewingResource(res)}
                          className="w-full flex items-center justify-between gap-gutter-sm p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span className="w-8 h-8 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/40 dark:border-dark-outline-variant/40 overflow-hidden shrink-0">
                              <SafeImage
                                src={thumb.src}
                                fallbackSrc={DEFAULT_RESOURCE_THUMB}
                                alt={thumb.alt}
                                className="w-full h-full object-contain block"
                              />
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                              {res.title}
                            </span>
                          </div>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 uppercase">
                            {res.type === 'link' ? 'URL' : res.type}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button
                type="button"
                onClick={() => navigate({ name: 'group_members', groupId })}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline self-start cursor-pointer"
              >
                Manage {members.length} {members.length === 1 ? 'member' : 'members'} →
              </button>
            </article>
          </aside>
        </div>
      </div>

      {/* Create Task Modal */}
      <Modal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} titleId="ws-create-task-title">
        <form onSubmit={handleCreateTask} className="flex flex-col gap-gutter-md">
          <h3 id="ws-create-task-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Create task
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Task title
            </span>
            <input
              type="text"
              required
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="e.g. Review Trie insertion complexity"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Assignee
              </span>
              <select
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                {members.map(({ user }) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Due date
              </span>
              <input
                type="text"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
          </div>
          {taskError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {taskError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Save task
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Resource Modal */}
      <Modal open={resModalOpen} onClose={() => setResModalOpen(false)} titleId="ws-add-res-title">
        <form onSubmit={handleAddResource} className="flex flex-col gap-gutter-md">
          <h3 id="ws-add-res-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Add resource
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Resource title
            </span>
            <input
              type="text"
              required
              value={newResTitle}
              onChange={(e) => setNewResTitle(e.target.value)}
              placeholder="e.g. Segment Tree Lecture Notes.pdf"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Link or file reference
            </span>
            <input
              type="text"
              required
              value={newResUrl}
              onChange={(e) => {
                setNewResUrl(e.target.value);
                if (!e.target.value.startsWith('file://')) {
                  setNewResType('link');
                  setNewResSize('External link');
                }
              }}
              placeholder="https://..."
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Or attach a file (Max 10 MB · PDF, DOCX, PNG)
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.png"
              onChange={handleFileChange}
              className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-light-surface-container dark:file:bg-dark-surface-container file:text-light-primary dark:file:text-dark-primary file:font-label file:text-label-md cursor-pointer"
            />
          </label>
          {resError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {resError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setResModalOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingRes}
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Share resource
            </button>
          </div>
        </form>
      </Modal>

      {/* Resource Detail Modal */}
      <Modal open={!!viewingResource} onClose={() => setViewingResource(null)} titleId="ws-view-res-title">
        {viewingResource && (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-start gap-gutter-md">
              <span className="w-12 h-12 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40 overflow-hidden shrink-0">
                <SafeImage
                  src={getResourceThumbnail(viewingResource.type).src}
                  fallbackSrc={DEFAULT_RESOURCE_THUMB}
                  alt={getResourceThumbnail(viewingResource.type).alt}
                  className="w-full h-full object-contain block"
                />
              </span>
              <div className="flex flex-col gap-1 min-w-0">
                <h3 id="ws-view-res-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {viewingResource.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Shared by {state.users.find((u) => u.id === viewingResource.creatorId)?.name ?? 'Member'} ·{' '}
                  {viewingResource.createdAt} · {viewingResource.fileSizeLabel}
                </p>
              </div>
            </div>
            {viewingResource.unavailable ? (
              <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>This resource link is unavailable or flagged for review. The listing is preserved.</span>
              </div>
            ) : (
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                {viewingResource.urlOrRef}
              </div>
            )}
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  const target = viewingResource;
                  setViewingResource(null);
                  openReportModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-error dark:text-dark-error font-label text-label-md hover:bg-light-error-container/30 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report</span>
              </button>
              {!viewingResource.unavailable && viewingResource.urlOrRef.startsWith('http') && (
                <a
                  href={viewingResource.urlOrRef}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-md"
                >
                  <span>Open external</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {!viewingResource.unavailable && viewingResource.urlOrRef.startsWith('/api/') && (
                <button
                  type="button"
                  onClick={() => downloadResource(viewingResource)}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-md cursor-pointer"
                >
                  <span>Download file</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingResource(null)}
                className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Report Issue Modal (Feeds Admin Console) */}
      <Modal
        open={reportModalOpen}
        onClose={() => {
          if (isSubmittingReport) return;
          setReportModalOpen(false);
          setReportingResource(null);
          setReportError('');
        }}
        titleId="ws-report-title"
      >
        <form onSubmit={handleReportSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="ws-report-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {reportingResource ? 'Report resource' : 'Report group issue'}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {reportingResource
              ? `Flagging "${reportingResource.title}" for pilot moderators.`
              : 'Flag broken spam links, unauthorized invite sharing, or abusive content for pilot moderators.'}
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Category</span>
            <select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value as ModerationReport['category'])}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="broken_link">Broken or spam resource link</option>
              <option value="unauthorized_invite">Unauthorized invite sharing</option>
              <option value="inappropriate_content">Inappropriate content</option>
              <option value="other">Other issue</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Issue summary
            </span>
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={
                reportingResource
                  ? `e.g. Broken or inappropriate content in "${reportingResource.title}"`
                  : `e.g. Unauthorized invite sharing in "${group.name}"`
              }
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          {reportError && (
            <div
              role="alert"
              className="p-2.5 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
            >
              {reportError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              disabled={isSubmittingReport}
              onClick={() => {
                setReportModalOpen(false);
                setReportingResource(null);
                setReportError('');
              }}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingReport}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              {isSubmittingReport ? 'Submitting...' : 'Submit report'}
            </button>
          </div>
        </form>
      </Modal>
    </AuthShell>
  );
};
