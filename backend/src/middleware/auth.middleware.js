import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Verifies the Bearer JWT and attaches the authenticated user to `req.user`.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required', 401);
    }

    const secret = process.env.JWT_SECRET || env.jwtSecret;
    const decoded = jwt.verify(token, secret);

    const user = await User.findById(decoded.id);
    if (!user) {
      throw new AppError('User associated with token no longer exists', 401);
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restricts route access to users with the 'admin' role.
 */
export function authorizeAdmin(req, _res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Admin access required', 403));
  }
  next();
}

/**
 * Prevents admins from booking tickets; only standard users can book.
 */
export function authorizeUserOnly(req, _res, next) {
  if (!req.user || req.user.role === 'admin') {
    return next(new AppError('Admins are not permitted to book tickets', 403));
  }
  next();
}
