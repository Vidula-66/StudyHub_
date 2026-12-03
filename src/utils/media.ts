import { ResourceType, StudyGroup, User } from '../types';

export const DEFAULT_AVATAR_IMAGE = '/images/avatar-default.svg';
export const DEFAULT_GROUP_COVER = '/images/group-cover-default.svg';
export const DEFAULT_RESOURCE_THUMB = '/images/thumb-notes.svg';

/**
 * Returns the user's profile avatar URL or the local default avatar image.
 */
export function getUserAvatarSrc(user?: Pick<User, 'avatarUrl'> | null): string {
  const custom = user?.avatarUrl?.trim();
  return custom ? custom : DEFAULT_AVATAR_IMAGE;
}

/**
 * Resolves a study group's cover image, falling back to subject-matched or default artwork.
 */
export function getGroupCoverImage(group: Pick<StudyGroup, 'courseCode' | 'name' | 'coverImage'>): string {
  if (group.coverImage?.trim()) {
    return group.coverImage;
  }

  const key = `${group.courseCode} ${group.name}`.toUpperCase();
  if (key.includes('301') || key.includes('DATA STRUCTURE') || key.includes('ALGO')) {
    return '/images/group-cover-dsa.svg';
  }
  if (key.includes('304') || key.includes('DBMS') || key.includes('DATABASE')) {
    return '/images/group-cover-dbms.jpg';
  }
  if (
    key.includes('302') ||
    key.includes('305') ||
    key.includes('202') ||
    key.includes('OPERATING') ||
    key.includes('NETWORK') ||
    key.includes('SIGNAL')
  ) {
    return '/images/group-cover-systems.jpg';
  }

  return DEFAULT_GROUP_COVER;
}

/**
 * Maps a resource type to a local thumbnail path and accessible description.
 */
export function getResourceThumbnail(type: ResourceType): { src: string; alt: string } {
  switch (type) {
    case 'pdf':
      return { src: '/images/thumb-pdf.svg', alt: 'PDF lecture notes thumbnail' };
    case 'docx':
      return { src: '/images/thumb-doc.svg', alt: 'Document study sheet thumbnail' };
    case 'png':
      return { src: '/images/thumb-image.svg', alt: 'Diagram image thumbnail' };
    case 'link':
      return { src: '/images/thumb-link.svg', alt: 'External study link thumbnail' };
    default:
      return { src: DEFAULT_RESOURCE_THUMB, alt: 'Study resource thumbnail' };
  }
}
