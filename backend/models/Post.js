const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  author_id_str: { type: String }, // For SQLite compatibility
  type: {
    type: String,
    enum: ['post', 'job', 'internship', 'experience', 'resource', 'event', 'ask', 'general'],
    default: 'general'
  },
  title: { type: String, required: true, trim: true },
  content: { type: String, required: true },
  company: { type: String, default: null },
  role: { type: String, default: null },
  deadline: { type: String, default: null },
  external_url: { type: String, default: null },
  tags: { type: [String], default: [] },
  group_id: { type: String, default: null },
  likes_count: { type: Number, default: 0 },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

postSchema.index({ created_at: -1 });
postSchema.index({ type: 1 });
postSchema.index({ group_id: 1 });
postSchema.index({ author: 1 });

module.exports = mongoose.model('Post', postSchema);
