import path from 'node:path';
import { resourceService } from '../services/resource.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validationError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';
import { validateCreateLinkResource } from '../validators/resource.validator.js';

export function createResourceController(service = resourceService) {
  return {
    list: asyncHandler(async (req, res) => {
      const resources = await service.listResources(req.group.id, {
        type: req.query.type,
        q: req.query.q,
      });
      return sendSuccess(res, 200, { resources });
    }),

    create: asyncHandler(async (req, res) => {
      const errors = validateCreateLinkResource(req.body || {}, Boolean(req.file));
      if (errors.length > 0) {
        throw validationError(errors[0].message, errors);
      }

      const resource = req.file
        ? await service.createUploadedResource(req.user, req.group.id, req.file, req.body || {})
        : await service.createLinkResource(req.user, req.group.id, req.body);

      return sendSuccess(res, 201, { resource }, 'Resource shared with group');
    }),

    download: asyncHandler(async (req, res) => {
      const { resource, filePath } = await service.getDownloadableResource(req.group.id, req.params.resourceId);
      const ext = path.extname(resource.storageKey || '');
      const downloadName =
        ext && !resource.title.toLowerCase().endsWith(ext.toLowerCase())
          ? `${resource.title}${ext}`
          : resource.title;
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.download(filePath, downloadName);
    }),

    update: asyncHandler(async (req, res) => {
      const resource = await service.updateResource(req.user, req.group, req.params.resourceId, req.body);
      return sendSuccess(res, 200, { resource }, 'Resource updated');
    }),

    remove: asyncHandler(async (req, res) => {
      const result = await service.deleteResource(req.user, req.group, req.params.resourceId);
      return sendSuccess(res, 200, result, 'Resource removed');
    }),
  };
}

export const resourceController = createResourceController();
