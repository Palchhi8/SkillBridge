const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Username cannot be more than 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  careerStage: {
    type: String,
    enum: ['Student', 'Job Seeker', 'Mid-Career', 'Expert'],
    default: 'Job Seeker'
  },
  currentLevel: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Expert'],
    required: [true, 'Current level is required']
  },
  currentJobProfile: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'JobProfile'
  },
  streakCount: {
    type: Number,
    default: 0
  },
  skills: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UserSkill'
  }]
}, {
  timestamps: true
});

UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

UserSchema.methods.getSignedJwtToken = function() {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

UserSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);