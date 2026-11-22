const mongoose = require('mongoose');

const bookmarkSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  user_id_str: { type: String },
  opportunity: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity', required: true },
  opportunity_id_str: { type: String }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false }
});

bookmarkSchema.index({ user: 1, opportunity: 1 }, { unique: true });
bookmarkSchema.index({ user_id_str: 1, opportunity_id_str: 1 });

module.exports = mongoose.model('Bookmark', bookmarkSchema);
