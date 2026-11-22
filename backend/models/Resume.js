const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  custom_id: { type: String, unique: true, sparse: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  user_id_str: { type: String },
  title: { type: String, required: true },
  template: {
    type: String,
    enum: ['modern_ats', 'minimal_clean', 'classic_serif'],
    default: 'modern_ats'
  },
  data: {
    personal: {
      full_name: { type: String, default: '' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      location: { type: String, default: '' },
      github: { type: String, default: '' },
      linkedin: { type: String, default: '' },
      portfolio: { type: String, default: '' },
      summary: { type: String, default: '' }
    },
    education: [{
      institution: String,
      degree: String,
      field: String,
      start_year: String,
      end_year: String,
      grade: String
    }],
    experience: [{
      company: String,
      role: String,
      location: String,
      start_date: String,
      end_date: String,
      current: Boolean,
      bullets: [String]
    }],
    projects: [{
      title: String,
      tech_stack: [String],
      link: String,
      bullets: [String]
    }],
    skills: {
      technical: [String],
      frameworks: [String],
      tools: [String],
      coursework: [String]
    }
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

resumeSchema.index({ user: 1 });

module.exports = mongoose.model('Resume', resumeSchema);
