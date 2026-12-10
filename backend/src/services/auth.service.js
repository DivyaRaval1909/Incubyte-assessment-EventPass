import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

/**
 * Generates a signed JWT for the given user.
 * @param {{ _id: any, role: string }} user
 * @returns {string}
 */
export function signToken(user) {
  const secret = process.env.JWT_SECRET || env.jwtSecret;
  return jwt.sign({ id: user._id.toString(), role: user.role }, secret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/**
 * Registers a standard user account. Role is always forced to 'user'.
 * @param {{ name: string, email: string, password: string }} payload
 */
export async function registerUser({ name, email, password }) {
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    throw new AppError('Name must be at least 2 characters long', 400);
  }
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError('Please provide a valid email address', 400);
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    throw new AppError('Password must be at least 6 characters long', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: password,
    role: 'user',
  });

  const token = signToken(user);
  return { user: user.toJSON(), token };
}

/**
 * Authenticates a user by email and password.
 * @param {{ email: string, password: string }} payload
 */
export async function loginUser({ email, password }) {
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    throw new AppError('Email and password are required', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user);
  return { user: user.toJSON(), token };
}

/**
 * Fetches a user profile by ID.
 * @param {string} userId
 */
export async function getUserById(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }
  return user.toJSON();
}
