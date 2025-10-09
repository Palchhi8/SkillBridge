const mongoose = require('mongoose');

const JobProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  inputMode: {
    type: String,
    enum: ['BOTH', 'RESUME_ONLY', 'JD_ONLY'],
    required: [true, 'Input mode is required']
  },
  rawJDText: {
    type: String,
    required: false,
    default: null
  },
  rawResumeText: {
    type: String,
    required: false,
    default: null
  },
  analysisScore: {
    type: Number,
    min: 0,
    max: 100
  },
  grammaticalErrors: [{
    type: String
  }],
  tailoringSuggestions: [{
    section: {
      type: String,
      required: true
    },
    originalText: {
      type: String,
      required: true
    },
    suggestedText: {
      type: String,
      required: true
    },
    reason: {
      type: String,
      required: true
    },
    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium'
    }
  }],
  missingSkills: [{
    type: String
  }]
}, {
  timestamps: true
});

JobProfileSchema.pre('save', function(next) {
  if (this.inputMode === 'RESUME_ONLY' && !this.rawResumeText) {
    return next(new Error('rawResumeText is required when inputMode is RESUME_ONLY'));
  }
  
  if (this.inputMode === 'JD_ONLY' && !this.rawJDText) {
    return next(new Error('rawJDText is required when inputMode is JD_ONLY'));
  }
  
  if (this.inputMode === 'BOTH' && (!this.rawResumeText || !this.rawJDText)) {
    return next(new Error('Both rawResumeText and rawJDText are required when inputMode is BOTH'));
  }
  
  next();
});

JobProfileSchema.methods.getAnalysisType = function() {
  switch(this.inputMode) {
    case 'BOTH':
      return 'ATS Match Score';
    case 'RESUME_ONLY':
      return 'Resume Quality Score';
    case 'JD_ONLY':
      return 'JD Analysis Score';
    default:
      return 'Unknown';
  }
};

JobProfileSchema.methods.isResumeMode = function() {
  return this.inputMode === 'BOTH' || this.inputMode === 'RESUME_ONLY';
};

JobProfileSchema.methods.isJDMode = function() {
  return this.inputMode === 'BOTH' || this.inputMode === 'JD_ONLY';
};

module.exports = mongoose.model('JobProfile', JobProfileSchema);