const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  category: {
    type: String,
    enum: ['branch', 'batch', 'placement', 'interest'],
    required: true
  },
  description: { type: String, required: true },
  icon: { type: String, default: '👥' },
  cover_gradient: { type: String, default: 'linear-gradient(135deg, #4f46e5, #06b6d4)' },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  members_count: { type: Number, default: 0 }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

groupSchema.index({ category: 1 });

module.exports = mongoose.model('Group', groupSchema);
