const mongoose = require('mongoose');

const jobApplicationSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  user_id_str: { type: String },
  company: { type: String, required: true, trim: true },
  role: { type: String, required: true, trim: true },
  type: {
    type: String,
    enum: ['internship', 'full_time', 'contract', 'job', 'course'],
    default: 'internship'
  },
  status: {
    type: String,
    enum: ['applied', 'assessment', 'interview', 'offer', 'rejected', 'screening'],
    default: 'applied'
  },
  location: { type: String, default: '' },
  salary_or_stipend: { type: String, default: '' },
  applied_date: { type: Date, default: Date.now },
  next_round_date: { type: Date, default: null },
  job_url: { type: String, default: '' },
  notes: { type: String, default: '' },
  referral_id: { type: String, default: null }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

jobApplicationSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('JobApplication', jobApplicationSchema);
