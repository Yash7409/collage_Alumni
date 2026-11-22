const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
  post_id_str: { type: String },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  author_id_str: { type: String },
  content: { type: String, required: true }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

commentSchema.index({ post: 1, created_at: 1 });

module.exports = mongoose.model('Comment', commentSchema);
