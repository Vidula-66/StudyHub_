import { gamificationService } from '../services/gamification.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createGamificationController(service = gamificationService) {
  return {
    getSummary: asyncHandler(async (req, res) => {
      const summary = await service.getUserSummary(req.user.id);
      return sendSuccess(res, 200, summary);
    }),
  };
}

export const gamificationController = createGamificationController();
