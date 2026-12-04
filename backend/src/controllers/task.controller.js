import { taskService } from '../services/task.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createTaskController(service = taskService) {
  return {
    listAssigned: asyncHandler(async (req, res) => {
      const tasks = await service.listAssignedTasks(req.user.id);
      return sendSuccess(res, 200, { tasks });
    }),

    listByGroup: asyncHandler(async (req, res) => {
      const tasks = await service.listGroupTasks(req.group.id, {
        status: req.query.status,
        q: req.query.q,
      });
      return sendSuccess(res, 200, { tasks });
    }),

    create: asyncHandler(async (req, res) => {
      const task = await service.createTask(req.user, req.group.id, req.body);
      return sendSuccess(res, 201, { task }, 'Task added');
    }),

    update: asyncHandler(async (req, res) => {
      const result = await service.updateTask(req.user, req.group.id, req.params.taskId, req.body);
      return sendSuccess(res, 200, result, 'Task updated');
    }),

    toggle: asyncHandler(async (req, res) => {
      const result = await service.toggleTaskStatus(req.user, req.group.id, req.params.taskId);
      return sendSuccess(res, 200, result);
    }),

    remove: asyncHandler(async (req, res) => {
      const result = await service.deleteTask(req.user, req.group, req.params.taskId);
      return sendSuccess(res, 200, result, 'Task deleted');
    }),
  };
}

export const taskController = createTaskController();
