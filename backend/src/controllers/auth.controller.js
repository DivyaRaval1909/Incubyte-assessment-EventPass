import * as authService from '../services/auth.service.js';

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    const result = await authService.registerUser({ name, email, password });
    res.status(201).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const result = await authService.loginUser({ email, password });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await authService.getUserById(req.user.id);
    res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    next(err);
  }
}
