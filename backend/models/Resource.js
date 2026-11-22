const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  author_id_str: { type: String },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  category: {
    type: String,
    enum: ['resume', 'interview', 'roadmap', 'event_recording', 'other'],
    required: true
  },
  url: { type: String, default: '' },
  upvotes: { type: Number, default: 0 },
  upvoted_by: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

resourceSchema.index({ category: 1 });
resourceSchema.index({ upvotes: -1 });

module.exports = mongoose.model('Resource', resourceSchema);
