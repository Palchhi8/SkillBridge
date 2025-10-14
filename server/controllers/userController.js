const User = require('../models/User');
const UserSkill = require('../models/UserSkill');
const JobProfile = require('../models/JobProfile');
const LearningRoadmap = require('../models/LearningRoadmap');
const MockInterview = require('../models/MockInterview');

exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('currentJobProfile')
      .populate({
        path: 'skills',
        options: { sort: { proficiency: -1, updatedAt: -1 } }
      });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const stats = await getUserStats(req.user.id);

    res.status(200).json({
      success: true,
      data: {
        user,
        stats
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const allowedUpdates = ['username', 'careerStage', 'currentLevel'];
    const updates = {};

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

   
    if (updates.username) {
      const existingUser = await User.findOne({
        username: updates.username,
        _id: { $ne: req.user.id }
      });

      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Username already taken'
        });
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updates,
      {
        new: true,
        runValidators: true
      }
    ).populate('currentJobProfile').populate('skills');

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};


exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const user = await User.findById(userId)
      .populate('currentJobProfile')
      .select('username careerStage currentLevel streakCount currentJobProfile');

    const activeRoadmap = await LearningRoadmap.findOne({ user: userId })
      .populate('jobProfile')
      .populate({
        path: 'tasks',
        options: { sort: { priorityWeight: -1 } }
      })
      .sort({ updatedAt: -1 });

   
    const topSkills = await UserSkill.find({ user: userId })
      .sort({ proficiency: -1, updatedAt: -1 })
      .limit(5);

    const recentInterviews = await MockInterview.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(3)
      .select('totalScore focusArea createdAt');

    const stats = await getUserStats(userId);

    const isCrashCourseMode = activeRoadmap?.isCrashCourseMode || false;

    res.status(200).json({
      success: true,
      data: {
        user,
        activeRoadmap: activeRoadmap ? {
          ...activeRoadmap.toObject(),
          isCrashCourseMode,
          daysUntilInterview: activeRoadmap.daysUntilInterview
        } : null,
        topSkills,
        recentInterviews,
        stats,
        recommendations: generateRecommendations(user, stats, activeRoadmap)
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

exports.updateStreak = async (req, res, next) => {
  try {
    const { increment } = req.body;

    if (typeof increment !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Increment must be a boolean value'
      });
    }

    const user = await User.findById(req.user.id);
    
    if (increment) {
      user.streakCount += 1;
    } else {
      user.streakCount = 0; 
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: `Streak ${increment ? 'incremented' : 'reset'} successfully`,
      data: {
        streakCount: user.streakCount
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

exports.setCurrentJobProfile = async (req, res, next) => {
  try {
    const { jobProfileId } = req.body;

    if (!jobProfileId) {
      return res.status(400).json({
        success: false,
        message: 'Job profile ID is required'
      });
    }

    const jobProfile = await JobProfile.findOne({
      _id: jobProfileId,
      user: req.user.id
    });

    if (!jobProfile) {
      return res.status(404).json({
        success: false,
        message: 'Job profile not found or does not belong to user'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { currentJobProfile: jobProfileId },
      { new: true }
    ).populate('currentJobProfile');

    res.status(200).json({
      success: true,
      message: 'Current job profile updated successfully',
      data: user
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const stats = await getUserStats(req.user.id);

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};

const getUserStats = async (userId) => {
  try {

    const skillsStats = await UserSkill.getUserSkillSummary(userId);
    const skillsData = skillsStats[0] || {
      totalSkills: 0,
      averageProficiency: 0,
      expertSkills: 0,
      intermediateSkills: 0,
      beginnerSkills: 0,
      recentlyValidated: 0
    };

    
    const interviewStats = await MockInterview.getUserInterviewStats(userId, 10);
    const interviewData = interviewStats[0] || {
      totalInterviews: 0,
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0,
      totalDuration: 0
    };

    
    const jobProfilesCount = await JobProfile.countDocuments({ user: userId });

    const roadmapsCount = await LearningRoadmap.countDocuments({ user: userId });

    return {
      skills: skillsData,
      interviews: interviewData,
      jobProfiles: jobProfilesCount,
      roadmaps: roadmapsCount,
      lastUpdated: new Date()
    };

  } catch (error) {
    return {
      skills: { totalSkills: 0, averageProficiency: 0 },
      interviews: { totalInterviews: 0, averageScore: 0 },
      jobProfiles: 0,
      roadmaps: 0,
      lastUpdated: new Date()
    };
  }
};


const generateRecommendations = (user, stats, activeRoadmap) => {
  const recommendations = [];

  if (user.careerStage === 'Student') {
    recommendations.push({
      type: 'career',
      title: 'Build Your Portfolio',
      description: 'Focus on creating projects that demonstrate your skills',
      priority: 'high'
    });
  } else if (user.careerStage === 'Job Seeker') {
    recommendations.push({
      type: 'career',
      title: 'Practice Mock Interviews',
      description: 'Regular interview practice will boost your confidence',
      priority: 'high'
    });
  }

  if (stats.skills.totalSkills < 5) {
    recommendations.push({
      type: 'skills',
      title: 'Add More Skills',
      description: 'Add at least 5 core skills to strengthen your profile',
      priority: 'medium'
    });
  }


  if (stats.interviews.totalInterviews === 0) {
    recommendations.push({
      type: 'practice',
      title: 'Start Mock Interviews',
      description: 'Take your first mock interview to assess your current level',
      priority: 'high'
    });
  } else if (stats.interviews.averageScore < 70) {
    recommendations.push({
      type: 'practice',
      title: 'Improve Interview Performance',
      description: 'Focus on areas where you scored below 70%',
      priority: 'high'
    });
  }

  if (!activeRoadmap) {
    recommendations.push({
      type: 'learning',
      title: 'Create Learning Roadmap',
      description: 'Set up a structured learning plan based on your goals',
      priority: 'medium'
    });
  } else if (activeRoadmap.isCrashCourseMode) {
    recommendations.push({
      type: 'urgent',
      title: 'Crash Course Mode Active',
      description: `Focus on high-priority tasks. Interview in ${activeRoadmap.daysUntilInterview} days!`,
      priority: 'critical'
    });
  }

  return recommendations.slice(0, 5);
};

