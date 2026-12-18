const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (userId) =>
  jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

// Requires `Authorization: Bearer <token>` and attaches the user to req.user.
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Authentication required');
  }

  // Throws JsonWebTokenError / TokenExpiredError, mapped to 401 in the error handler.
  const payload = jwt.verify(token, config.jwtSecret);
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError(401, 'User no longer exists');

  req.user = user;
  next();
});

module.exports = { protect, signToken };
