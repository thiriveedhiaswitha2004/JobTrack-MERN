const express = require('express');
const controller = require('../controllers/applicationController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const AppError = require('../utils/AppError');
const {
  createApplicationSchema,
  updateApplicationSchema,
  listQuerySchema,
} = require('../validators/application');

const router = express.Router();

router.use(protect);

// Strict 24-hex check: mongoose.isValidObjectId() also accepts any 12-character string.
router.param('id', (req, res, next, id) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) return next(new AppError(400, 'Invalid application id'));
  return next();
});

router.get('/', validate(listQuerySchema, 'query'), controller.list);
router.post('/', validate(createApplicationSchema), controller.create);
router.get('/stats', controller.stats); // must be declared before '/:id'
router.get('/:id', controller.getOne);
router.patch('/:id', validate(updateApplicationSchema), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
