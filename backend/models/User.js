const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  role: {
    type: String,
    enum: ['pre_final', 'final', 'recent_grad', 'alumni', 'admin'],
    required: true
  },
  batch_year: { type: Number, required: true },
  branch: { type: String, required: true, trim: true },
  bio: { type: String, default: '' },
  current_company: { type: String, default: '' },
  current_role: { type: String, default: '' },
  linkedin_url: { type: String, default: '' },
  github_url: { type: String, default: '' },
  skills: { type: [String], default: [] },
  mentorship_areas: { type: [String], default: [] },
  looking_for: { type: [String], default: [] },
  open_to_mentor: { type: Boolean, default: false },
  open_to_messages: { type: Boolean, default: true },
  is_verified: { type: Boolean, default: false },
  avatar_url: { type: String, default: null },
  last_seen: { type: Date, default: Date.now },
  theme_preference: { type: String, enum: ['system', 'light', 'dark'], default: 'system' }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

userSchema.index({ role: 1, is_verified: 1 });
userSchema.index({ branch: 1, batch_year: 1 });

module.exports = mongoose.model('User', userSchema);
