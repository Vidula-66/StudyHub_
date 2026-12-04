import { userService } from '../services/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createUserController(service = userService) {
  return {
    getMe: asyncHandler(async (req, res) => {
      const user = await service.getProfile(req.user.id);
      return sendSuccess(res, 200, { user });
    }),

    updateMe: asyncHandler(async (req, res) => {
      const user = await service.updateProfile(req.user.id, req.body);
      return sendSuccess(res, 200, { user }, 'Profile details saved');
    }),

    requestDeletion: asyncHandler(async (req, res) => {
      const result = await service.requestAccountDeletion(req.user.id);
      return sendSuccess(res, 200, result, 'Account deletion request recorded');
    }),
  };
}

export const userController = createUserController();
