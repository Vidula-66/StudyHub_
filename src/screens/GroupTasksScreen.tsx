import React, { useMemo, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AccessDeniedState, AuthShell, GroupSubNav } from '../components/Layout';
import { Modal } from '../components/Modal';
import { TaskStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { TaskItem, TaskStatus } from '../types';

export const GroupTasksScreen: React.FC<{ groupId: string }> = ({ groupId }) => {
  const {
    state,
    currentUser,
    navigate,
    isGroupMember,
    isGroupOwner,
    getGroupMembers,
    toggleTaskStatus,
    createTask,
    updateTask,
    deleteTask,
  } = useApp();

  const [filter, setFilter] = useState<'all' | TaskStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newDue, setNewDue] = useState('10 Dec 2026');
  const [createError, setCreateError] = useState('');

  // Edit Modal
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [editDue, setEditDue] = useState('');
  const [editStatus, setEditStatus] = useState<TaskStatus>('in_progress');
  const [editError, setEditError] = useState('');

  // Delete Confirmation Modal
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);

  const group = state.groups.find((g) => g.id === groupId && g.status === 'active');

  if (!currentUser || !group || !isGroupMember(groupId)) {
    return (
      <AuthShell activeNav="groups">
        <AccessDeniedState
          title="Private study group access required"
          description="You must be an active member of this study group to view or manage its tasks."
          actionLabel="Back to dashboard"
          onAction={() => navigate({ name: 'dashboard' })}
        />
      </AuthShell>
    );
  }

  const members = getGroupMembers(groupId);
  const groupTasks = state.tasks.filter((t) => t.groupId === groupId);

  const counts = useMemo(
    () => ({
      all: groupTasks.length,
      overdue: groupTasks.filter((t) => t.status === 'overdue').length,
      in_progress: groupTasks.filter((t) => t.status === 'in_progress').length,
      completed: groupTasks.filter((t) => t.status === 'completed').length,
    }),
    [groupTasks]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupTasks.filter((t) => {
      const matchesStatus = filter === 'all' || t.status === filter;
      const matchesQuery = !q || t.title.toLowerCase().includes(q) || (t.description?.toLowerCase().includes(q) ?? false);
      return matchesStatus && matchesQuery;
    });
  }, [groupTasks, filter, searchQuery]);

  const handleOpenCreate = () => {
    setCreateError('');
    setNewAssignee(members[0]?.user.id || currentUser.id);
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const res = await createTask(groupId, {
      title: newTitle,
      description: newDesc,
      assigneeId: newAssignee || null,
      dueDate: newDue,
    });
    if (!res.ok) {
      setCreateError(res.error || 'Unable to save task.');
      return;
    }
    setNewTitle('');
    setNewDesc('');
    setNewDue('10 Dec 2026');
    setCreateOpen(false);
  };

  const handleOpenEdit = (task: TaskItem) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditAssignee(task.assigneeId || '');
    setEditDue(task.dueDate);
    setEditStatus(task.status);
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    const res = await updateTask(editingTask.id, {
      title: editTitle,
      description: editDesc,
      assigneeId: editAssignee || null,
      dueDate: editDue,
      status: editStatus,
    });
    if (!res.ok) {
      setEditError(res.error || 'Could not update task.');
      return;
    }
    setEditingTask(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingTask) return;
    deleteTask(deletingTask.id);
    setDeletingTask(null);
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
                Tasks — {group.name}
              </h1>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Assign coursework, filter by status, and update completion across the group.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-label-lg whitespace-nowrap">Create task</span>
          </button>
        </div>

        <GroupSubNav groupId={groupId} active="tasks" />
      </section>

      {/* Filter Chips & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="Filter tasks by status">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'overdue', label: `Overdue (${counts.overdue})` },
              { key: 'in_progress', label: `In progress (${counts.in_progress})` },
              { key: 'completed', label: `Completed (${counts.completed})` },
            ] as const
          ).map((chip) => {
            const active = filter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilter(chip.key)}
                className={`px-gutter-md py-1.5 rounded-full font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="relative flex items-center w-full sm:w-64">
          <Search
            className="w-4 h-4 absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter tasks..."
            className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-9 pr-4 py-1.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          />
        </div>
      </div>

      {/* Tasks List */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {groupTasks.length === 0 ? 'No tasks in this group yet' : 'No tasks match your filter'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {groupTasks.length === 0
                ? 'Create the first task to assign work and track deadlines.'
                : 'Clear the search or select "All" to see every task.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {filteredTasks.map((task) => {
              const assignee = state.users.find((u) => u.id === task.assigneeId);
              const isDone = task.status === 'completed';
              const canManage = task.creatorId === currentUser.id || isGroupOwner(groupId);

              return (
                <div
                  key={task.id}
                  className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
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
                      {task.description && (
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {task.description}
                        </span>
                      )}
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {assignee ? (
                          `Assigned to ${assignee.name}`
                        ) : (
                          <span className="text-warning font-label">
                            {task.assigneeUnassignedNote || 'Unassigned — please reassign'}
                          </span>
                        )}{' '}
                        · {isDone ? `Completed ${task.completedAt || task.updatedAt}` : `Due ${task.dueDate}`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-gutter-sm self-end sm:self-center shrink-0">
                    <TaskStatusBadge status={task.status} />
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(task)}
                          aria-label={`Edit ${task.title}`}
                          className="w-8 h-8 rounded-full text-light-outline hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTask(task)}
                          aria-label={`Delete ${task.title}`}
                          className="w-8 h-8 rounded-full text-light-outline hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>

      {/* Create Task Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} titleId="tasks-create-title">
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="tasks-create-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Create task
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Task title</span>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Review Trie insertion complexity"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Notes (optional)
            </span>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Scope or acceptance notes for the assignee"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Assignee</span>
              <select
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="">Unassigned</option>
                {members.map(({ user }) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Due date</span>
              <input
                type="text"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
          </div>
          {createError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {createError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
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

      {/* Edit Task Modal */}
      <Modal open={!!editingTask} onClose={() => setEditingTask(null)} titleId="tasks-edit-title">
        <form onSubmit={handleEditSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="tasks-edit-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Edit task
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Task title</span>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Notes</span>
            <textarea
              rows={2}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Assignee</span>
              <select
                value={editAssignee}
                onChange={(e) => setEditAssignee(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="">Unassigned</option>
                {members.map(({ user }) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Status</span>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="in_progress">In progress</option>
                <option value="overdue">Overdue</option>
                <option value="completed">Completed</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Due date</span>
            <input
              type="text"
              value={editDue}
              onChange={(e) => setEditDue(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          {editError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {editError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setEditingTask(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Update task
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal (FR-TASK-05) */}
      <Modal open={!!deletingTask} onClose={() => setDeletingTask(null)} titleId="tasks-del-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="tasks-del-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Delete this task?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            &ldquo;{deletingTask?.title}&rdquo; will be permanently removed from {group.name}.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setDeletingTask(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer"
            >
              Delete task
            </button>
          </div>
        </div>
      </Modal>
    </AuthShell>
  );
};
