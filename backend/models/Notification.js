const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  user_id_str: { type: String },
  type: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  link_type: { type: String, default: null },
  link_id: { type: String, default: null },
  is_read: { type: Boolean, default: false }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

notificationSchema.index({ user: 1, is_read: 1, created_at: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
