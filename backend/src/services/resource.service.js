import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { formatFileSizeLabel } from '../middlewares/upload.js';
import { groupRepository } from '../repositories/group.repository.js';
import { resourceRepository } from '../repositories/resource.repository.js';
import { badRequest, forbidden, notFound } from '../utils/AppError.js';

export function createResourceService({
  resourcesRepo = resourceRepository,
  groupsRepo = groupRepository,
} = {}) {
  async function deleteStoredFileIfPresent(storageKey) {
    if (!storageKey) return;
    const safeName = path.basename(storageKey);
    const fullPath = path.join(env.uploadDir, safeName);
    try {
      await fs.unlink(fullPath);
    } catch {
      // File may already be missing; keep delete resilient
    }
  }

  return {
    async listResources(groupId, filters) {
      return resourcesRepo.listByGroup(groupId, filters);
    },

    async createLinkResource(user, groupId, { title, urlOrRef }) {
      const resource = await resourcesRepo.create({
        groupId,
        title: title.trim(),
        type: 'link',
        urlOrRef: urlOrRef.trim(),
        fileSizeLabel: 'External link',
        creatorId: user.id,
      });

      await groupsRepo.createActivity({
        groupId,
        actorId: user.id,
        actorName: user.name,
        actionType: 'resource_shared',
        summary: 'shared',
        targetName: resource.title,
      });

      return resource;
    },

    async createUploadedResource(user, groupId, file, { title }) {
      if (!file) {
        throw badRequest('No file provided.');
      }
      const ext = path.extname(file.originalname).replace('.', '').toLowerCase();
      const resourceTitle = title?.trim() || file.originalname;

      let resource;
      try {
        resource = await resourcesRepo.create({
          groupId,
          title: resourceTitle,
          type: ext,
          urlOrRef: `/api/v1/groups/${groupId}/resources/download/${file.filename}`,
          storageKey: file.filename,
          mimeType: file.mimetype,
          fileSizeBytes: file.size,
          fileSizeLabel: formatFileSizeLabel(file.size),
          creatorId: user.id,
        });

        // Normalize download URL to use created resource id
        const updated = await resourcesRepo.updateById(resource.id, {
          urlOrRef: `/api/v1/groups/${groupId}/resources/${resource.id}/download`,
        });

        await groupsRepo.createActivity({
          groupId,
          actorId: user.id,
          actorName: user.name,
          actionType: 'resource_shared',
          summary: 'shared',
          targetName: resourceTitle,
        });

        return updated || resource;
      } catch (err) {
        await deleteStoredFileIfPresent(file.filename);
        throw err;
      }
    },

    async getDownloadableResource(groupId, resourceId) {
      const resource = await resourcesRepo.findById(resourceId, { includeStorage: true });
      if (!resource || String(resource.groupId) !== String(groupId)) {
        throw notFound('Resource not found in this study group.');
      }
      if (resource.unavailable) {
        throw badRequest('This resource is unavailable.');
      }
      if (!resource.storageKey) {
        throw badRequest('External link resources must be opened via their URL rather than downloaded.');
      }

      const safeName = path.basename(resource.storageKey);
      const filePath = path.join(env.uploadDir, safeName);
      try {
        await fs.access(filePath);
      } catch {
        throw notFound('Uploaded file could not be found in storage.');
      }

      return { resource, filePath };
    },

    async updateResource(user, group, resourceId, patch) {
      const existing = await resourcesRepo.findById(resourceId);
      if (!existing || String(existing.groupId) !== String(group.id)) {
        throw notFound('Resource not found in this study group.');
      }

      const isCreator = String(existing.creatorId) === String(user.id);
      const isOwner = String(group.ownerId) === String(user.id);
      if (!isCreator && !isOwner) {
        throw forbidden('Only the contributor or group owner can edit this resource.');
      }

      const updates = {};
      if (patch.title !== undefined) updates.title = patch.title.trim();
      if (patch.urlOrRef !== undefined) {
        if (existing.type !== 'link') {
          throw badRequest('Uploaded file download links cannot be overwritten directly.');
        }
        updates.urlOrRef = patch.urlOrRef.trim();
      }

      return resourcesRepo.updateById(resourceId, updates);
    },

    async deleteResource(user, group, resourceId) {
      const existing = await resourcesRepo.findById(resourceId, { includeStorage: true });
      if (!existing || String(existing.groupId) !== String(group.id)) {
        throw notFound('Resource not found in this study group.');
      }

      const isCreator = String(existing.creatorId) === String(user.id);
      const isOwner = String(group.ownerId) === String(user.id);
      if (!isCreator && !isOwner) {
        throw forbidden('Only the contributor or group owner can remove this resource.');
      }

      await resourcesRepo.deleteById(resourceId);
      await deleteStoredFileIfPresent(existing.storageKey);
      return { deletedId: resourceId };
    },
  };
}

export const resourceService = createResourceService();
