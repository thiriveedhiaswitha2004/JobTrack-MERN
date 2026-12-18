const Application = require('../models/Application');
const { STATUSES } = require('../models/Application');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  company: { company: 1 },
};

// Every query below includes `user: req.user._id`, so users can only ever touch
// their own data. Another user's id returns 404 (not 403) to avoid leaking existence.
const findOwned = async (req) => {
  const doc = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!doc) throw new AppError(404, 'Application not found');
  return doc;
};

const list = asyncHandler(async (req, res) => {
  const { status, search, sort, page, limit } = req.query;

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: rx }, { role: rx }];
  }

  const [data, total] = await Promise.all([
    Application.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    data,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

const stats = asyncHandler(async (req, res) => {
  const [rows, followUpsDue] = await Promise.all([
    Application.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.countDocuments({
      user: req.user._id,
      status: { $in: ['applied', 'interview'] },
      followUpDate: { $lte: new Date() },
    }),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => {
    byStatus[r._id] = r.count;
  });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  res.json({ total, byStatus, followUpsDue });
});

const create = asyncHandler(async (req, res) => {
  const application = await Application.create({ ...req.body, user: req.user._id });
  res.status(201).json({ data: application });
});

const getOne = asyncHandler(async (req, res) => {
  res.json({ data: await findOwned(req) });
});

const update = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!application) throw new AppError(404, 'Application not found');
  res.json({ data: application });
});

const remove = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!application) throw new AppError(404, 'Application not found');
  res.status(204).end();
});

module.exports = { list, stats, create, getOne, update, remove };
