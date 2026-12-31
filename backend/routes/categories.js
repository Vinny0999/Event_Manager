const { Router } = require('express');
const { body } = require('express-validator');
const ApiError = require('../lib/ApiError');
const { asyncHandler, created, ok } = require('../lib/http');
const { pick } = require('../lib/text');
const { requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const Category = require('../models/Category');
const Event = require('../models/Event');
const { idParam } = require('./validators');

const router = Router();
const EDITABLE_FIELDS = ['name', 'description', 'icon', 'color', 'parent', 'isActive', 'sortOrder'];

const rules = (optional) => {
  const field = (path) => (optional ? body(path).optional() : body(path));
  return [
    field('name').isString().trim().isLength({ min: 2, max: 50 }).withMessage('The name must be 2 to 50 characters'),
    body('description').optional().isString().trim().isLength({ max: 500 }).withMessage('The description is too long'),
    body('color').optional().matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).withMessage('Use a hex color such as #0071e3')
  ];
};

router.get('/', asyncHandler(async (req, res) => {
  if (req.query.tree === 'true') return ok(res, { categories: await Category.getCategoryTree() });

  const categories = await Category.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .select('name slug icon color description parent');
  ok(res, { categories });
}));

router.get('/popular', asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  ok(res, { categories: await Category.getPopularCategories(limit) });
}));

router.get('/:id', validate([idParam()]), asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id).populate('subcategories').populate('parent', 'name slug');
  if (!category) throw ApiError.notFound('Category');
  ok(res, { category });
}));

router.post('/', requireAdmin, validate(rules(false)), asyncHandler(async (req, res) =>
  created(res, { category: await Category.create(pick(req.body, EDITABLE_FIELDS)) }, 'Category created')));

router.put('/:id', requireAdmin, validate([idParam(), ...rules(true)]), asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category');
  // save() rather than findByIdAndUpdate(), so a rename also updates the slug.
  category.set(pick(req.body, EDITABLE_FIELDS));
  await category.save();
  ok(res, { category }, 'Category updated');
}));

router.delete('/:id', requireAdmin, validate([idParam()]), asyncHandler(async (req, res) => {
  if (await Event.exists({ category: req.params.id })) {
    throw ApiError.badRequest('Events still use this category. Move them first.');
  }
  if (!(await Category.findByIdAndDelete(req.params.id))) throw ApiError.notFound('Category');
  ok(res, null, 'Category deleted');
}));

module.exports = router;
