const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    throw new AppError(409, 'Email is already in use', [{ field: 'email', message: 'Already in use' }]);
  }

  // A concurrent duplicate that slips past the check above is caught by the
  // unique index (E11000) and mapped to 409 in the error handler.
  const user = await User.create({ name, email, password });
  res.status(201).json({ user, token: signToken(user._id) });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password so accounts cannot be enumerated.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  res.json({ user, token: signToken(user._id) });
});

const me = (req, res) => {
  res.json({ user: req.user });
};

module.exports = { register, login, me };
