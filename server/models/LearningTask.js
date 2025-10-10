const mongoose = require('mongoose');

const LearningTaskSchema = new mongoose.Schema({
  roadmapId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LearningRoadmap',
    required: [true, 'Roadmap reference is required']
  },
  skillName: {
    type: String,
    required: [true, 'Skill name is required'],
    trim: true,
    maxlength: [100, 'Skill name cannot be more than 100 characters']
  },
  estimatedDuration: {
    type: Number,
    required: [true, 'Estimated duration is required'],
    min: [0.5, 'Estimated duration must be at least 0.5 hours'],
    max: [200, 'Estimated duration cannot exceed 200 hours']
  },
  priorityWeight: {
    type: Number,
    required: [true, 'Priority weight is required'],
    min: [1, 'Priority weight must be at least 1'],
    max: [10, 'Priority weight cannot exceed 10']
  },
  resources: [{
    type: {
      type: String,
      enum: ['Article', 'Video', 'Documentation', 'Practice'],
      required: [true, 'Resource type is required']
    },
    link: {
      type: String,
      required: [true, 'Resource link is required'],
      validate: {
        validator: function(v) {
          return /^https?:\/\/.+/.test(v);
        },
        message: 'Resource link must be a valid URL'
      }
    },
    title: {
      type: String,
      required: [true, 'Resource title is required'],
      maxlength: [200, 'Resource title cannot be more than 200 characters']
    },
    description: {
      type: String,
      maxlength: [500, 'Resource description cannot be more than 500 characters']
    },
    estimatedReadTime: {
      type: Number,
      min: [1, 'Estimated read time must be at least 1 minute']
    }
  }],
  practiceQuestions: [{
    type: String,
    required: true,
    maxlength: [1000, 'Practice question cannot be more than 1000 characters']
  }],
  status: {
    type: String,
    enum: ['Todo', 'InProgress', 'Completed'],
    default: 'Todo'
  }
}, {
  timestamps: true
});

LearningTaskSchema.virtual('totalResourceTime').get(function() {
  return this.resources.reduce((total, resource) => {
    return total + (resource.estimatedReadTime || 0);
  }, 0);
});

LearningTaskSchema.virtual('progressPercentage').get(function() {
  if (this.status === 'Completed') return 100;
  if (this.status === 'Todo') return 0;
  
  return 50;
});

LearningTaskSchema.methods.startTask = function() {
  if (this.status === 'Todo') {
    this.status = 'InProgress';
    return this.save();
  }
  return Promise.resolve(this);
};

LearningTaskSchema.methods.completeTask = function() {
  this.status = 'Completed';
  return this.save();
};

LearningTaskSchema.methods.addResource = function(resourceData) {
  this.resources.push(resourceData);
  return this.save();
};

LearningTaskSchema.methods.addPracticeQuestions = function(questions) {
  if (Array.isArray(questions)) {
    this.practiceQuestions.push(...questions);
  } else {
    this.practiceQuestions.push(questions);
  }
  return this.save();
};

LearningTaskSchema.statics.findHighPriorityTasks = function(roadmapId, minPriority = 7) {
  return this.find({ 
    roadmapId: roadmapId, 
    priorityWeight: { $gte: minPriority },
    status: { $ne: 'Completed' }
  }).sort({ priorityWeight: -1 });
};

LearningTaskSchema.statics.findByStatus = function(roadmapId, status) {
  return this.find({ roadmapId: roadmapId, status: status })
    .sort({ priorityWeight: -1, createdAt: 1 });
};

LearningTaskSchema.statics.calculateTotalDuration = function(roadmapId) {
  return this.aggregate([
    { $match: { roadmapId: new mongoose.Types.ObjectId(roadmapId) } },
    { $group: { _id: null, totalHours: { $sum: '$estimatedDuration' } } }
  ]);
};

LearningTaskSchema.pre('save', async function(next) {
  if (this.isNew || this.isModified('estimatedDuration')) {
    try {
      const LearningRoadmap = this.constructor.model('LearningRoadmap');
      const roadmap = await LearningRoadmap
        .findById(this.roadmapId)
        .populate('user');
      
      if (roadmap && roadmap.user) {
        const userLevel = roadmap.user.currentLevel;
        let multiplier = 1;
        
        switch(userLevel) {
          case 'Beginner':
            multiplier = 1.5; 
            break;
          case 'Intermediate':
            multiplier = 1.0; 
            break;
          case 'Expert':
            multiplier = 0.7;
            break;
        }
        
        this.estimatedDuration = Math.round(this.estimatedDuration * multiplier * 10) / 10;
      }
    } catch (error) {
      console.error('Error adjusting duration:', error);
    }
  }
  next();
});

LearningTaskSchema.set('toJSON', { virtuals: true });
LearningTaskSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('LearningTask', LearningTaskSchema);