import { authService } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createAuthController(service = authService) {
  return {
    register: asyncHandler(async (req, res) => {
      const result = await service.register(req.body);
      return sendSuccess(res, 201, result, 'Student account created');
    }),

    login: asyncHandler(async (req, res) => {
      const result = await service.login(req.body);
      return sendSuccess(res, 200, result);
    }),

    logout: asyncHandler(async (_req, res) => {
      return sendSuccess(res, 200, { loggedOut: true });
    }),

    me: asyncHandler(async (req, res) => {
      return sendSuccess(res, 200, { user: req.user });
    }),
  };
}

export const authController = createAuthController();
