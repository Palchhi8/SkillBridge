const mongoose = require('mongoose');

const MockInterviewSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  jobProfile: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'JobProfile',
    required: false
  },
  totalScore: {
    type: Number,
    required: [true, 'Total score is required'],
    min: [0, 'Total score cannot be less than 0'],
    max: [100, 'Total score cannot be more than 100']
  },
  focusArea: {
    type: String,
    required: [true, 'Focus area is required'],
    trim: true,
    maxlength: [200, 'Focus area cannot be more than 200 characters']
  },
  questions: [{
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      maxlength: [1000, 'Question text cannot be more than 1000 characters']
    },
    userAnswer: {
      type: String,
      required: [true, 'User answer is required'],
      maxlength: [5000, 'User answer cannot be more than 5000 characters']
    },
    aiFeedback: {
      type: String,
      required: [true, 'AI feedback is required'],
      maxlength: [2000, 'AI feedback cannot be more than 2000 characters']
    },
    questionScore: {
      type: Number,
      required: [true, 'Question score is required'],
      min: [0, 'Question score cannot be less than 0'],
      max: [100, 'Question score cannot be more than 100']
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      required: [true, 'Question difficulty is required']
    },
    category: {
      type: String,
      enum: ['Technical', 'Behavioral', 'System Design', 'Problem Solving', 'Cultural Fit'],
      required: [true, 'Question category is required']
    },
    timeSpent: {
      type: Number,
      min: [0, 'Time spent cannot be negative'],
      required: false 
    },
    keywords: [{
      type: String,
      maxlength: [50, 'Keyword cannot be more than 50 characters']
    }]
  }],
  duration: {
    type: Number,
    required: [true, 'Interview duration is required'],
    min: [1, 'Interview duration must be at least 1 minute']
  },
  interviewType: {
    type: String,
    enum: ['Technical', 'Behavioral', 'System Design', 'Mixed', 'Custom'],
    default: 'Mixed'
  },
  difficulty: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced'],
    required: [true, 'Difficulty level is required']
  },
  status: {
    type: String,
    enum: ['Completed', 'Incomplete', 'In Progress'],
    default: 'Completed'
  }
}, {
  timestamps: true
});

MockInterviewSchema.virtual('averageQuestionScore').get(function() {
  if (!this.questions || this.questions.length === 0) return 0;
  
  const total = this.questions.reduce((sum, q) => sum + q.questionScore, 0);
  return Math.round((total / this.questions.length) * 100) / 100;
});

MockInterviewSchema.virtual('performanceRating').get(function() {
  const score = this.totalScore;
  
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'Very Good';
  if (score >= 70) return 'Good';
  if (score >= 60) return 'Fair';
  if (score >= 50) return 'Needs Improvement';
  return 'Poor';
});

MockInterviewSchema.virtual('categoryBreakdown').get(function() {
  if (!this.questions || this.questions.length === 0) return {};
  
  const breakdown = {};
  this.questions.forEach(q => {
    if (!breakdown[q.category]) {
      breakdown[q.category] = {
        count: 0,
        totalScore: 0,
        averageScore: 0
      };
    }
    breakdown[q.category].count++;
    breakdown[q.category].totalScore += q.questionScore;
    breakdown[q.category].averageScore = Math.round((breakdown[q.category].totalScore / breakdown[q.category].count) * 100) / 100;
  });
  
  return breakdown;
});

MockInterviewSchema.methods.addQuestion = function(questionData) {
  this.questions.push(questionData);
  
  if (this.questions.length > 0) {
    const total = this.questions.reduce((sum, q) => sum + q.questionScore, 0);
    this.totalScore = Math.round((total / this.questions.length) * 100) / 100;
  }
  
  return this.save();
};

MockInterviewSchema.methods.updateUserSkills = async function() {
  const UserSkill = this.constructor.model('UserSkill');
  
  for (const question of this.questions) {
    if (question.questionScore >= 70 && question.keywords.length > 0) {
      for (const keyword of question.keywords) {
        try {
          const existingSkill = await UserSkill.findOne({
            user: this.user,
            skillName: { $regex: new RegExp(keyword, 'i') }
          });
          
          if (existingSkill) {
   
            await existingSkill.validateSkill('mock_interview');
     
            if (question.questionScore >= 90 && existingSkill.proficiency < 5) {
              existingSkill.proficiency = Math.min(5, existingSkill.proficiency + 0.1);
              await existingSkill.save();
            }
          }
        } catch (error) {
          console.error('Error updating skill:', error);
        }
      }
    }
  }
};


MockInterviewSchema.statics.getUserInterviewStats = function(userId, limit = 10) {
  return this.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId) } },
    { $sort: { createdAt: -1 } },
    { $limit: limit },
    {
      $group: {
        _id: null,
        totalInterviews: { $sum: 1 },
        averageScore: { $avg: '$totalScore' },
        highestScore: { $max: '$totalScore' },
        lowestScore: { $min: '$totalScore' },
        totalDuration: { $sum: '$duration' },
        recentInterviews: { $push: '$$ROOT' }
      }
    }
  ]);
};


MockInterviewSchema.statics.findByFocusArea = function(userId, focusArea) {
  return this.find({
    user: userId,
    focusArea: { $regex: new RegExp(focusArea, 'i') }
  }).sort({ createdAt: -1 });
};

MockInterviewSchema.statics.getPerformanceTrend = function(userId, days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return this.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        createdAt: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        },
        averageScore: { $avg: '$totalScore' },
        interviewCount: { $sum: 1 },
        date: { $first: '$createdAt' }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
  ]);
};


MockInterviewSchema.pre('save', function(next) {
  if (this.questions && this.questions.length > 0 && this.isModified('questions')) {
    const total = this.questions.reduce((sum, q) => sum + q.questionScore, 0);
    this.totalScore = Math.round((total / this.questions.length) * 100) / 100;
  }
  next();
});

MockInterviewSchema.set('toJSON', { virtuals: true });
MockInterviewSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('MockInterview', MockInterviewSchema);