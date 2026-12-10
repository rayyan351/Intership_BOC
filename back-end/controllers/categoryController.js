// back-end/controllers/categoryController.js
//
// No try/catch here on purpose. Express 5 sends any error thrown in an async
// handler to middleware/errorHandler.ts, which logs it, reports it to Sentry
// and answers with a generic message. Catching it here and replying with
// res.status(500) would hide the error from both, and sending error.message
// to the browser can leak internal details.
// Expected problems (missing name, not found) still answer directly with 4xx.
const Category = require('../models/Category');
const { triggerRevalidation } = require('../utils/revalidate');

// GET all categories
const getCategories = async (req, res) => {
  const categories = await Category.find({}).sort({ createdAt: -1 });
  res.status(200).json(categories);
};

// POST create category
const createCategory = async (req, res) => {
  const { label, hasBanner, banner } = req.body;

  if (!label || !label.trim()) {
    return res.status(400).json({ message: 'Category name is required' });
  }

  const categoryId = label.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');

  const existingCategory = await Category.findOne({
    $or: [{ id: categoryId }, { label: { $regex: new RegExp(`^${label.trim()}$`, 'i') } }]
  });

  if (existingCategory) {
    return res.status(400).json({ message: 'Category already exists' });
  }

  const categoryCount = await Category.countDocuments();

  const newCategory = new Category({
    id: categoryId,
    label: label.trim(),
    sourceName: label.trim(),
    order: categoryCount + 1,
    hasBanner: hasBanner ?? true,
    banner: banner || '/placeholder-banner.png',
    isShown: true,
  });

  const savedCategory = await newCategory.save();
  res.status(201).json(savedCategory);
  triggerRevalidation();
};

// PUT update category by MongoDB _id
const updateCategory = async (req, res) => {
  const { id } = req.params;
  const { label, isShown } = req.body;

  const category = await Category.findById(id);
  if (!category) {
    return res.status(404).json({ message: 'Category not found' });
  }

  if (label) {
    const newLabel = label.trim();
    const newSlug = newLabel.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');

    category.label = newLabel;
    category.sourceName = newLabel;
    category.id = newSlug; // Keeps Category ID slug updated with label change
  }

  if (isShown !== undefined) {
    category.isShown = typeof isShown === 'string' ? isShown === 'true' : Boolean(isShown);
  }

  const updatedCategory = await category.save();
  res.status(200).json(updatedCategory);
  triggerRevalidation();
};

// DELETE category
const deleteCategory = async (req, res) => {
  const { id } = req.params;
  await Category.findByIdAndDelete(id);
  res.status(200).json({ message: 'Category deleted successfully' });
  triggerRevalidation();
};

module.exports = { getCategories, createCategory, updateCategory, deleteCategory };