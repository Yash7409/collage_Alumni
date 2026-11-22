const mongoose = require('mongoose');

const resumeReviewSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  resume: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resume_id_str: { type: String },
  student_id_str: { type: String },
  reviewer_id_str: { type: String },
  target_role: { type: String, required: true },
  target_company: { type: String, default: '' },
  student_notes: { type: String, default: '' },
  status: {
    type: String,
    enum: ['pending', 'in_review', 'completed', 'declined'],
    default: 'pending'
  },
  score_ats: { type: Number, default: 0 },
  score_impact: { type: Number, default: 0 },
  score_skills: { type: Number, default: 0 },
  overall_feedback: { type: String, default: '' },
  action_items: { type: String, default: '' }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

resumeReviewSchema.index({ student: 1, status: 1 });
resumeReviewSchema.index({ reviewer: 1, status: 1 });

module.exports = mongoose.model('ResumeReview', resumeReviewSchema);
