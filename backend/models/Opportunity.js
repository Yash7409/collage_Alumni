const mongoose = require('mongoose');

const opportunitySchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  external_id: { type: String, unique: true, required: true },
  title: { type: String, required: true, trim: true },
  company: { type: String, required: true, trim: true },
  type: {
    type: String,
    enum: ['job', 'internship', 'course'],
    required: true
  },
  work_mode: {
    type: String,
    enum: ['remote', 'onsite', 'hybrid'],
    default: 'remote'
  },
  location: { type: String, default: 'Worldwide / Remote' },
  salary_or_stipend: { type: String, default: 'Competitive' },
  eligibility: { type: String, default: 'Open to eligible college students & graduates' },
  required_skills: { type: [String], default: [] },
  description: { type: String, default: '' },
  source_name: { type: String, required: true }, // 'RemoteOK' | 'Arbeitnow' | 'freeCodeCamp' | 'MIT OpenCourseWare' | 'Harvard CS50'
  source_url: { type: String, default: '' },
  apply_url: { type: String, required: true }, // Official direct application / enrollment URL
  deadline: { type: String, default: 'Rolling Applications' },
  posted_at: { type: Date, default: Date.now },
  is_active: { type: Boolean, default: true },
  tags: { type: [String], default: [] }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

opportunitySchema.index({ type: 1, is_active: 1, posted_at: -1 });
opportunitySchema.index({ work_mode: 1 });
opportunitySchema.index({ required_skills: 1 });
opportunitySchema.index({ title: 'text', company: 'text', description: 'text' });

module.exports = mongoose.model('Opportunity', opportunitySchema);
