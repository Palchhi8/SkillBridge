const mongoose = require('mongoose');

const UserSkillSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  skillName: {
    type: String,
    required: [true, 'Skill name is required'],
    trim: true,
    maxlength: [100, 'Skill name cannot be more than 100 characters']
  },
  proficiency: {
    type: Number,
    required: [true, 'Proficiency level is required'],
    min: [0, 'Proficiency cannot be less than 0'],
    max: [5, 'Proficiency cannot be more than 5'],
    validate: {
      validator: function(v) {
        return v % 0.5 === 0; 
      },
      message: 'Proficiency must be in increments of 0.5'
    }
  },
  lastValidated: {
    type: Date,
    required: false
  }
}, {
  timestamps: true
});

UserSkillSchema.index({ user: 1, skillName: 1 }, { unique: true });

UserSkillSchema.virtual('proficiencyDescription').get(function() {
  const level = this.proficiency;
  
  if (level === 0) return 'No Knowledge';
  if (level <= 1) return 'Beginner';
  if (level <= 2) return 'Novice';
  if (level <= 3) return 'Intermediate';
  if (level <= 4) return 'Advanced';
  if (level === 5) return 'Expert';
  
  return 'Unknown';
});

UserSkillSchema.virtual('isRecentlyValidated').get(function() {
  if (!this.lastValidated) return false;
  
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  return this.lastValidated >= thirtyDaysAgo;
});

UserSkillSchema.virtual('daysSinceValidation').get(function() {
  if (!this.lastValidated) return null;
  
  const now = new Date();
  const timeDiff = now.getTime() - this.lastValidated.getTime();
  return Math.floor(timeDiff / (1000 * 3600 * 24));
});

UserSkillSchema.methods.updateProficiency = function(newLevel, validationSource = null) {
  this.proficiency = newLevel;
  this.lastValidated = new Date();
  
  return this.save();
};

UserSkillSchema.methods.validateSkill = function(source = 'manual') {
  this.lastValidated = new Date();
  return this.save();
};

UserSkillSchema.statics.findByProficiencyRange = function(userId, minLevel, maxLevel) {
  return this.find({
    user: userId,
    proficiency: { $gte: minLevel, $lte: maxLevel }
  }).sort({ proficiency: -1, skillName: 1 });
};

UserSkillSchema.statics.findNeedingValidation = function(userId, daysSince = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysSince);
  
  return this.find({
    user: userId,
    $or: [
      { lastValidated: { $lt: cutoffDate } },
      { lastValidated: { $exists: false } }
    ]
  }).sort({ proficiency: -1 });
};

UserSkillSchema.statics.getUserSkillSummary = function(userId) {
  return this.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: null,
        totalSkills: { $sum: 1 },
        averageProficiency: { $avg: '$proficiency' },
        expertSkills: {
          $sum: { $cond: [{ $gte: ['$proficiency', 4] }, 1, 0] }
        },
        intermediateSkills: {
          $sum: { $cond: [{ $and: [{ $gte: ['$proficiency', 2] }, { $lt: ['$proficiency', 4] }] }, 1, 0] }
        },
        beginnerSkills: {
          $sum: { $cond: [{ $lt: ['$proficiency', 2] }, 1, 0] }
        },
        recentlyValidated: {
          $sum: {
            $cond: [
              { $gte: ['$lastValidated', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)] },
              1,
              0
            ]
          }
        }
      }
    }
  ]);
};


UserSkillSchema.statics.findSimilarSkills = function(skillName, userId = null) {
  const regex = new RegExp(skillName.split(' ').join('|'), 'i');
  
  const query = { skillName: { $regex: regex } };
  if (userId) {
    query.user = { $ne: userId }; 
  }
  
  return this.find(query)
    .select('skillName proficiency')
    .limit(10)
    .sort({ proficiency: -1 });
};

UserSkillSchema.pre('save', function(next) {
  if (this.isModified('skillName')) {

    this.skillName = this.skillName
      .trim()
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
  next();
});

UserSkillSchema.set('toJSON', { virtuals: true });
UserSkillSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('UserSkill', UserSkillSchema);