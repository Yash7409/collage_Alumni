const mongoose = require('mongoose');

const connectionSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requester_id_str: { type: String },
  receiver_id_str: { type: String },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected'],
    default: 'pending'
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

connectionSchema.index({ requester: 1, receiver: 1 });
connectionSchema.index({ status: 1 });

module.exports = mongoose.model('Connection', connectionSchema);
