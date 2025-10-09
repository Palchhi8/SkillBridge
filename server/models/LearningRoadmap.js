const mongoose = require('mongoose');

const LearningRoadmapSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  jobProfile: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'JobProfile',
    required: [true, 'JobProfile reference is required']
  },
  roadmapName: {
    type: String,
    required: [true, 'Roadmap name is required'],
    trim: true,
    maxlength: [200, 'Roadmap name cannot be more than 200 characters']
  },
  targetInterviewDate: {
    type: Date,
    required: false
  },
  tasks: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LearningTask'
  }]
}, {
  timestamps: true
});

LearningRoadmapSchema.virtual('isCrashCourseMode').get(function() {
  if (!this.targetInterviewDate) return false;
  
  const now = new Date();
  const timeDiff = this.targetInterviewDate.getTime() - now.getTime();
  const daysUntilInterview = Math.ceil(timeDiff / (1000 * 3600 * 24));
  
  return daysUntilInterview <= 30 && daysUntilInterview > 0;
});

LearningRoadmapSchema.virtual('daysUntilInterview').get(function() {
  if (!this.targetInterviewDate) return null;
  
  const now = new Date();
  const timeDiff = this.targetInterviewDate.getTime() - now.getTime();
  return Math.ceil(timeDiff / (1000 * 3600 * 24));
});

LearningRoadmapSchema.methods.generateDefaultName = async function() {
  await this.populate('jobProfile');
  
  if (this.jobProfile && this.jobProfile.rawJDText) {
    const jdText = this.jobProfile.rawJDText.toLowerCase();

    const companyPatterns = [
      /at (\w+)/,
      /join (\w+)/,
      /(\w+) is hiring/,
      /(\w+) company/
    ];
    
    let companyName = 'Target Company';
    for (const pattern of companyPatterns) {
      const match = jdText.match(pattern);
      if (match) {
        companyName = match[1].charAt(0).toUpperCase() + match[1].slice(1);
        break;
      }
    }
    
    const rolePatterns = [
      /software engineer/,
      /senior developer/,
      /full stack/,
      /backend/,
      /frontend/,
      /data scientist/,
      /product manager/
    ];
    
    let roleName = 'Position';
    for (const pattern of rolePatterns) {
      if (jdText.includes(pattern.source.replace(/\//g, ''))) {
        roleName = pattern.source.replace(/\//g, '').split(' ')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
        break;
      }
    }
    
    this.roadmapName = `Prep for ${companyName} ${roleName}`;
  } else {
    await this.populate('user');
    const stage = this.user?.careerStage || 'Job Seeker';
    
    if (stage === 'Student') {
      this.roadmapName = 'Student Career Preparation';
    } else if (stage === 'Mid-Career') {
      this.roadmapName = 'Mid-Career Upskilling';
    } else if (stage === 'Expert') {
      this.roadmapName = 'Expert Level Advancement';
    } else {
      this.roadmapName = 'Job Search Preparation';
    }
  }
  
  return this.roadmapName;
};

LearningRoadmapSchema.statics.findActiveForUser = function(userId) {
  return this.findOne({ user: userId })
    .populate('jobProfile')
    .populate('tasks')
    .sort({ updatedAt: -1 });
};


LearningRoadmapSchema.set('toJSON', { virtuals: true });
LearningRoadmapSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('LearningRoadmap', LearningRoadmapSchema);