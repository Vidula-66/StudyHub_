import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Flag,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AccessDeniedState, AuthShell, GroupSubNav } from '../components/Layout';
import { SafeImage } from '../components/MediaImage';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import { ModerationReport, ResourceItem, ResourceType } from '../types';
import { DEFAULT_RESOURCE_THUMB, getResourceThumbnail } from '../utils/media';

export const GroupResourcesScreen: React.FC<{ groupId: string }> = ({ groupId }) => {
  const {
    state,
    currentUser,
    navigate,
    isGroupMember,
    isGroupOwner,
    addResource,
    updateResource,
    deleteResource,
    downloadResource,
    submitReport,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'pdf' | 'docs' | 'link'>('all');

  // Add Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newType, setNewType] = useState<ResourceType>('link');
  const [newSize, setNewSize] = useState('External link');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [addError, setAddError] = useState('');

  // View Modal
  const [viewingRes, setViewingRes] = useState<ResourceItem | null>(null);

  // Edit Modal
  const [editingRes, setEditingRes] = useState<ResourceItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editError, setEditError] = useState('');

  // Delete Confirmation Modal
  const [deletingRes, setDeletingRes] = useState<ResourceItem | null>(null);

  // Report Resource Modal
  const [reportingRes, setReportingRes] = useState<ResourceItem | null>(null);
  const [reportTitle, setReportTitle] = useState('');
  const [reportCategory, setReportCategory] = useState<ModerationReport['category']>('broken_link');
  const [reportError, setReportError] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const group = state.groups.find((g) => g.id === groupId && g.status === 'active');

  if (!currentUser || !group || !isGroupMember(groupId)) {
    return (
      <AuthShell activeNav="groups">
        <AccessDeniedState
          title="Private study group access required"
          description="You must be an active member of this study group to view or share resources."
          actionLabel="Back to dashboard"
          onAction={() => navigate({ name: 'dashboard' })}
        />
      </AuthShell>
    );
  }

  const groupResources = state.resources.filter((r) => r.groupId === groupId);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupResources.filter((r) => {
      const matchesType =
        typeFilter === 'all' ||
        (typeFilter === 'pdf' && r.type === 'pdf') ||
        (typeFilter === 'docs' && (r.type === 'docx' || r.type === 'png')) ||
        (typeFilter === 'link' && r.type === 'link');
      const creatorName = state.users.find((u) => u.id === r.creatorId)?.name.toLowerCase() ?? '';
      const matchesQuery = !q || r.title.toLowerCase().includes(q) || creatorName.includes(q);
      return matchesType && matchesQuery;
    });
  }, [groupResources, typeFilter, searchQuery, state.users]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAddError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['pdf', 'docx', 'png'].includes(ext)) {
      setAddError('Unsupported file type. Allowed formats: PDF, DOCX, PNG.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAddError('File exceeds the 10 MB limit. Please upload a smaller file.');
      e.target.value = '';
      return;
    }
    setNewTitle(file.name);
    setNewType(ext as ResourceType);
    setNewUrl(`file://local/${file.name}`);
    setSelectedFile(file);
    const kb = Math.max(1, Math.round(file.size / 1024));
    setNewSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const res = await addResource(groupId, {
      title: newTitle,
      type: newType,
      urlOrRef: newUrl,
      fileSizeLabel: newSize,
      file: selectedFile,
    });
    if (!res.ok) {
      setAddError(res.error || 'Could not add resource.');
      return;
    }
    setNewTitle('');
    setNewUrl('');
    setNewType('link');
    setNewSize('External link');
    setSelectedFile(null);
    setAddOpen(false);
  };

  const handleOpenEdit = (res: ResourceItem) => {
    setEditingRes(res);
    setEditTitle(res.title);
    setEditUrl(res.urlOrRef);
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRes) return;
    const res = await updateResource(editingRes.id, { title: editTitle, urlOrRef: editUrl });
    if (!res.ok) {
      setEditError(res.error || 'Could not update resource.');
      return;
    }
    setEditingRes(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingRes) return;
    deleteResource(deletingRes.id);
    setDeletingRes(null);
  };

  const handleOpenReport = (res: ResourceItem) => {
    setReportingRes(res);
    setReportTitle('');
    setReportCategory('broken_link');
    setReportError('');
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingRes || isSubmittingReport) return;
    setReportError('');
    setIsSubmittingReport(true);
    const res = await submitReport({
      groupId,
      resourceId: reportingRes.id,
      title: reportTitle,
      category: reportCategory,
    });
    setIsSubmittingReport(false);
    if (!res.ok) {
      setReportError(res.error || 'Could not submit report.');
      return;
    }
    setReportTitle('');
    setReportingRes(null);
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
                Resources — {group.name}
              </h1>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Shared lecture notes, past papers, and reference links. Max file size 10 MB (PDF, DOCX, PNG).
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setAddError('');
              setAddOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-label-lg whitespace-nowrap">Add resource</span>
          </button>
        </div>

        <GroupSubNav groupId={groupId} active="resources" />
      </section>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="relative flex items-center max-w-md w-full">
          <Search
            className="w-[18px] h-[18px] absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, papers, or links"
            className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-10 pr-4 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          />
        </div>
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'pdf', label: 'PDFs' },
              { key: 'docs', label: 'Docs & Images' },
              { key: 'link', label: 'Links' },
            ] as const
          ).map((chip) => {
            const active = typeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setTypeFilter(chip.key)}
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
      </div>

      {/* Resources List */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
        {filteredResources.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {groupResources.length === 0 ? 'No resources shared yet' : 'No matching resources'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {groupResources.length === 0
                ? 'Click "Add resource" to upload lecture notes or share a study link.'
                : 'Try adjusting your search query or resource type filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
            {filteredResources.map((res) => {
              const creator = state.users.find((u) => u.id === res.creatorId)?.name ?? 'Member';
              const canManage = res.creatorId === currentUser.id || isGroupOwner(groupId);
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
                        <span className="font-mono text-mono-sm uppercase text-light-primary dark:text-dark-primary mr-1.5">
                          {res.type === 'link' ? 'LINK' : res.type}
                        </span>
                        · Shared by {creator} · {res.createdAt} · {res.fileSizeLabel}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenReport(res)}
                      aria-label={`Report ${res.title}`}
                      className="w-8 h-8 rounded-full text-light-outline hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Flag className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingRes(res)}
                      className="px-gutter-md py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                    >
                      Open
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(res)}
                          aria-label={`Edit ${res.title}`}
                          className="w-8 h-8 rounded-full text-light-outline hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRes(res)}
                          aria-label={`Delete ${res.title}`}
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

      {/* Add Resource Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} titleId="res-add-title">
        <form onSubmit={handleAddSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="res-add-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Add resource
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Resource title
            </span>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Segment Tree Lecture Notes.pdf"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Link or file URL
            </span>
            <input
              type="text"
              required
              value={newUrl}
              onChange={(e) => {
                setNewUrl(e.target.value);
                if (!e.target.value.startsWith('file://')) {
                  setNewType('link');
                  setNewSize('External link');
                }
              }}
              placeholder="https://..."
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Or upload file (Max 10 MB · PDF, DOCX, PNG)
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.png"
              onChange={handleFileChange}
              className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-light-surface-container dark:file:bg-dark-surface-container file:text-light-primary dark:file:text-dark-primary file:font-label file:text-label-md cursor-pointer"
            />
          </label>
          {addError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {addError}
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Share resource
            </button>
          </div>
        </form>
      </Modal>

      {/* View Resource Modal */}
      <Modal open={!!viewingRes} onClose={() => setViewingRes(null)} titleId="res-view-title">
        {viewingRes && (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-start gap-gutter-md">
              <span className="w-12 h-12 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40 overflow-hidden shrink-0">
                <SafeImage
                  src={getResourceThumbnail(viewingRes.type).src}
                  fallbackSrc={DEFAULT_RESOURCE_THUMB}
                  alt={getResourceThumbnail(viewingRes.type).alt}
                  className="w-full h-full object-contain block"
                />
              </span>
              <div className="flex flex-col gap-1 min-w-0">
                <h3 id="res-view-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {viewingRes.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Shared by {state.users.find((u) => u.id === viewingRes.creatorId)?.name ?? 'Member'} ·{' '}
                  {viewingRes.createdAt} · {viewingRes.fileSizeLabel}
                </p>
              </div>
            </div>
            {viewingRes.unavailable ? (
              <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Resource link unavailable. The listing has been preserved for group context.</span>
              </div>
            ) : (
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                {viewingRes.urlOrRef}
              </div>
            )}
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  const target = viewingRes;
                  setViewingRes(null);
                  handleOpenReport(target);
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-error dark:text-dark-error font-label text-label-md hover:bg-light-error-container/30 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report</span>
              </button>
              {!viewingRes.unavailable && viewingRes.urlOrRef.startsWith('http') && (
                <a
                  href={viewingRes.urlOrRef}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-md"
                >
                  <span>Open link</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {!viewingRes.unavailable && viewingRes.urlOrRef.startsWith('/api/') && (
                <button
                  type="button"
                  onClick={() => downloadResource(viewingRes)}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-md cursor-pointer"
                >
                  <span>Download file</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingRes(null)}
                className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Resource Modal */}
      <Modal open={!!editingRes} onClose={() => setEditingRes(null)} titleId="res-edit-title">
        <form onSubmit={handleEditSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="res-edit-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Edit resource
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Title</span>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Link or reference
            </span>
            <input
              type="text"
              required
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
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
              onClick={() => setEditingRes(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Save changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Resource Confirmation Modal (FR-RES-04) */}
      <Modal open={!!deletingRes} onClose={() => setDeletingRes(null)} titleId="res-del-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="res-del-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Remove this resource?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            &ldquo;{deletingRes?.title}&rdquo; will no longer be visible to members of {group.name}.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setDeletingRes(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer"
            >
              Remove resource
            </button>
          </div>
        </div>
      </Modal>

      {/* Report Resource Modal */}
      <Modal
        open={!!reportingRes}
        onClose={() => {
          if (isSubmittingReport) return;
          setReportingRes(null);
          setReportError('');
        }}
        titleId="res-report-title"
      >
        <form onSubmit={handleReportSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="res-report-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Report resource
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Flagging &ldquo;{reportingRes?.title}&rdquo; for pilot moderators.
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Category</span>
            <select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value as ModerationReport['category'])}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="broken_link">Broken or spam resource link</option>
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
              placeholder={`e.g. Broken link or inappropriate content in "${reportingRes?.title ?? ''}"`}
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
                setReportingRes(null);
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
