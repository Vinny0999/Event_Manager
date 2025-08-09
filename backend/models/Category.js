const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Category name is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Category name cannot exceed 50 characters']
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  icon: {
    type: String,
    default: 'category'
  },
  color: {
    type: String,
    default: '#6366f1',
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please enter a valid hex color']
  },
  image: {
    url: String,
    alt: String
  },
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  sortOrder: {
    type: Number,
    default: 0
  },
  metadata: {
    keywords: [String],
    seoTitle: String,
    seoDescription: String
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for subcategories
categorySchema.virtual('subcategories', {
  ref: 'Category',
  localField: '_id',
  foreignField: 'parent'
});

// Virtual for events count
categorySchema.virtual('eventsCount', {
  ref: 'Event',
  localField: '_id',
  foreignField: 'category',
  count: true
});

// Virtual for full path (for nested categories)
categorySchema.virtual('fullPath').get(function() {
  // This would need to be populated with parent data
  return this.name;
});

// Indexes
categorySchema.index({ slug: 1 });
categorySchema.index({ parent: 1 });
categorySchema.index({ isActive: 1 });
categorySchema.index({ sortOrder: 1 });
categorySchema.index({ name: 'text', description: 'text' });

// Pre-save middleware to generate slug
categorySchema.pre('save', function(next) {
  if (this.isModified('name') || this.isNew) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  next();
});

// Static method to get category tree
categorySchema.statics.getCategoryTree = async function() {
  const categories = await this.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .populate('subcategories');
  
  // Build tree structure
  const tree = [];
  const categoryMap = new Map();
  
  // First pass: create map of all categories
  categories.forEach(cat => {
    categoryMap.set(cat._id.toString(), { ...cat.toObject(), children: [] });
  });
  
  // Second pass: build tree
  categories.forEach(cat => {
    const categoryObj = categoryMap.get(cat._id.toString());
    if (cat.parent) {
      const parent = categoryMap.get(cat.parent.toString());
      if (parent) {
        parent.children.push(categoryObj);
      }
    } else {
      tree.push(categoryObj);
    }
  });
  
  return tree;
};

// Static method to get popular categories
categorySchema.statics.getPopularCategories = async function(limit = 10) {
  return await this.aggregate([
    { $match: { isActive: true } },
    {
      $lookup: {
        from: 'events',
        localField: '_id',
        foreignField: 'category',
        as: 'events'
      }
    },
    {
      $addFields: {
        eventsCount: { $size: '$events' }
      }
    },
    { $sort: { eventsCount: -1, name: 1 } },
    { $limit: limit },
    {
      $project: {
        name: 1,
        slug: 1,
        icon: 1,
        color: 1,
        eventsCount: 1
      }
    }
  ]);
};

module.exports = mongoose.model('Category', categorySchema);