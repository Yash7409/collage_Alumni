const mongoose = require('mongoose');

const groupMemberSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  group_id_str: { type: String },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  user_id_str: { type: String },
  role: {
    type: String,
    enum: ['member', 'moderator', 'admin'],
    default: 'member'
  }
}, {
  timestamps: { createdAt: 'joined_at', updatedAt: false }
});

groupMemberSchema.index({ group: 1, user: 1 }, { unique: true });
groupMemberSchema.index({ user: 1 });

module.exports = mongoose.model('GroupMember', groupMemberSchema);
