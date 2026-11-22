const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sender_id_str: { type: String },
  receiver_id_str: { type: String },
  content: { type: String, required: true },
  is_read: { type: Boolean, default: false }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

messageSchema.index({ sender: 1, receiver: 1, created_at: 1 });
messageSchema.index({ receiver: 1, is_read: 1 });

module.exports = mongoose.model('Message', messageSchema);
