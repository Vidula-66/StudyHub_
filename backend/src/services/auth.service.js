import bcrypt from 'bcryptjs';
import { signAccessToken } from '../middlewares/auth.js';
import { userRepository } from '../repositories/user.repository.js';
import { conflict, forbidden, unauthorized } from '../utils/AppError.js';

export function createAuthService(usersRepo = userRepository) {
  return {
    async register({ name, email, password, academicContext }) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await usersRepo.findByEmail(normalizedEmail);
      if (existing) {
        throw conflict('An account with this campus email already exists.');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await usersRepo.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        academicContext: academicContext?.trim() || 'Undergraduate Student · Campus Pilot',
        role: 'student',
        status: 'active',
        onboardingCompleted: false,
        theme: 'light',
      });

      const token = signAccessToken(user);
      return { token, user };
    },

    async login({ email, password }) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const userWithHash = await usersRepo.findByEmail(normalizedEmail, { includePassword: true });
      if (!userWithHash) {
        throw unauthorized('Invalid campus email or password.');
      }

      const matches = await bcrypt.compare(password, userWithHash.passwordHash);
      if (!matches) {
        throw unauthorized('Invalid campus email or password.');
      }

      if (userWithHash.status === 'suspended') {
        throw forbidden('This account is currently suspended. Contact Pilot Operations.');
      }
      if (userWithHash.status === 'pending_deletion') {
        throw forbidden('Account deletion has been requested for this profile.');
      }

      const { passwordHash: _ignored, ...safeUser } = userWithHash;
      const token = signAccessToken(safeUser);
      return { token, user: safeUser };
    },
  };
}

export const authService = createAuthService();
