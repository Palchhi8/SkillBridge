const MockInterview = require('../models/MockInterview');
const JobProfile = require('../models/JobProfile');
const UserSkill = require('../models/UserSkill');
exports.createInterview = async (req, res, next) => {
  try {
    const { 
      jobProfileId, 
      focusArea, 
      interviewType = 'Mixed', 
      difficulty = 'Intermediate',
      duration = 30 
    } = req.body;

    if (!focusArea) {
      return res.status(400).json({
        success: false,
        message: 'Focus area is required'
      });
    }

    // Validate enum values according to MockInterview model
    const validInterviewTypes = ['Technical', 'Behavioral', 'System Design', 'Mixed', 'Custom'];
    const validDifficulties = ['Beginner', 'Intermediate', 'Advanced'];
    
    if (!validInterviewTypes.includes(interviewType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid interview type. Must be one of: ${validInterviewTypes.join(', ')}`
      });
    }

    if (!validDifficulties.includes(difficulty)) {
      return res.status(400).json({
        success: false,
        message: `Invalid difficulty. Must be one of: ${validDifficulties.join(', ')}`
      });
    }

    // Validate duration
    if (duration < 1) {
      return res.status(400).json({
        success: false,
        message: 'Duration must be at least 1 minute'
      });
    }
    let jobProfile = null;
    if (jobProfileId) {
      jobProfile = await JobProfile.findOne({
        _id: jobProfileId,
        user: req.user.id
      });

      if (!jobProfile) {
        return res.status(404).json({
          success: false,
          message: 'Job profile not found'
        });
      }
    }
    const interview = await MockInterview.create({
      user: req.user.id,
      jobProfile: jobProfileId || null,
      focusArea,
      interviewType,
      difficulty,
      duration,
      totalScore: 0, 
      questions: [],
      status: 'In Progress'
    });

    res.status(201).json({
      success: true,
      message: 'Mock interview session created successfully',
      data: interview
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getInterviews = async (req, res, next) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      focusArea, 
      interviewType, 
      sortBy = 'createdAt' 
    } = req.query;

    let query = { user: req.user.id };
    
    if (focusArea) {
      query.focusArea = { $regex: focusArea, $options: 'i' };
    }
    
    if (interviewType) {
      query.interviewType = interviewType;
    }

    let sortOptions = {};
    switch (sortBy) {
      case 'score':
        sortOptions = { totalScore: -1 };
        break;
      case 'date':
      case 'createdAt':
        sortOptions = { createdAt: -1 };
        break;
      case 'duration':
        sortOptions = { duration: -1 };
        break;
      default:
        sortOptions = { createdAt: -1 };
    }

    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const interviews = await MockInterview.find(query)
      .populate('jobProfile', 'inputMode analysisScore')
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNumber)
      .select('-questions.userAnswer -questions.aiFeedback'); 

    const total = await MockInterview.countDocuments(query);

    const enrichedInterviews = interviews.map(interview => ({
      ...interview.toObject(),
      performanceRating: interview.performanceRating,
      questionCount: interview.questions.length
    }));

    res.status(200).json({
      success: true,
      count: interviews.length,
      pagination: {
        page: pageNumber,
        limit: limitNumber,
        total,
        pages: Math.ceil(total / limitNumber)
      },
      data: enrichedInterviews
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getInterview = async (req, res, next) => {
  try {
    const interview = await MockInterview.findOne({
      _id: req.params.id,
      user: req.user.id
    }).populate('jobProfile');

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Mock interview not found'
      });
    }

    const enrichedInterview = {
      ...interview.toObject(),
      performanceRating: interview.performanceRating,
      averageQuestionScore: interview.averageQuestionScore,
      categoryBreakdown: interview.categoryBreakdown
    };

    res.status(200).json({
      success: true,
      data: enrichedInterview
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.addQuestion = async (req, res, next) => {
  try {
    const {
      questionText,
      userAnswer,
      aiFeedback,
      questionScore,
      difficulty = 'Medium',
      category = 'Technical',
      timeSpent,
      keywords = []
    } = req.body;

    if (!questionText || !userAnswer || !aiFeedback || questionScore === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Question text, user answer, AI feedback, and question score are required'
      });
    }

    // Validate enum values
    const validDifficulties = ['Easy', 'Medium', 'Hard'];
    const validCategories = ['Technical', 'Behavioral', 'System Design', 'Problem Solving', 'Cultural Fit'];
    
    if (!validDifficulties.includes(difficulty)) {
      return res.status(400).json({
        success: false,
        message: `Invalid difficulty. Must be one of: ${validDifficulties.join(', ')}`
      });
    }

    if (!validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Must be one of: ${validCategories.join(', ')}`
      });
    }

    // Validate question score range
    if (questionScore < 0 || questionScore > 100) {
      return res.status(400).json({
        success: false,
        message: 'Question score must be between 0 and 100'
      });
    }

    const interview = await MockInterview.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Mock interview not found'
      });
    }

    const questionData = {
      questionText,
      userAnswer,
      aiFeedback,
      questionScore,
      difficulty,
      category,
      timeSpent: timeSpent || null,
      keywords
    };

    await interview.addQuestion(questionData);

    res.status(200).json({
      success: true,
      message: 'Question added successfully',
      data: {
        interview: {
          _id: interview._id,
          totalScore: interview.totalScore,
          questionCount: interview.questions.length
        },
        addedQuestion: questionData
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
exports.completeInterview = async (req, res, next) => {
  try {
    const interview = await MockInterview.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Mock interview not found'
      });
    }

    if (interview.questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot complete interview without any questions'
      });
    }

    interview.status = 'Completed';
    await interview.save();

    await interview.updateUserSkills();

    const enrichedInterview = {
      ...interview.toObject(),
      performanceRating: interview.performanceRating,
      averageQuestionScore: interview.averageQuestionScore,
      categoryBreakdown: interview.categoryBreakdown
    };

    res.status(200).json({
      success: true,
      message: 'Interview completed successfully',
      data: enrichedInterview
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.updateInterview = async (req, res, next) => {
  try {
    const interview = await MockInterview.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Mock interview not found'
      });
    }

    const allowedUpdates = ['focusArea', 'interviewType', 'difficulty'];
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

    Object.assign(interview, updates);
    await interview.save();

    res.status(200).json({
      success: true,
      message: 'Interview updated successfully',
      data: interview
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
exports.deleteInterview = async (req, res, next) => {
  try {
    const interview = await MockInterview.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Mock interview not found'
      });
    }

    await interview.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Interview deleted successfully'
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getInterviewStats = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;

    const stats = await MockInterview.getUserInterviewStats(req.user.id, 50);
    const performanceTrend = await MockInterview.getPerformanceTrend(req.user.id, parseInt(days));

    const statsData = stats[0] || {
      totalInterviews: 0,
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0,
      totalDuration: 0,
      recentInterviews: []
    };


    const allInterviews = await MockInterview.find({ user: req.user.id })
      .select('questions totalScore');

    const categoryPerformance = {};
    let totalQuestions = 0;

    allInterviews.forEach(interview => {
      interview.questions.forEach(q => {
        if (!categoryPerformance[q.category]) {
          categoryPerformance[q.category] = {
            totalQuestions: 0,
            totalScore: 0,
            averageScore: 0
          };
        }
        categoryPerformance[q.category].totalQuestions++;
        categoryPerformance[q.category].totalScore += q.questionScore;
        totalQuestions++;
      });
    });

 
    Object.keys(categoryPerformance).forEach(category => {
      const cat = categoryPerformance[category];
      cat.averageScore = Math.round((cat.totalScore / cat.totalQuestions) * 100) / 100;
    });

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalInterviews: statsData.totalInterviews,
          averageScore: Math.round(statsData.averageScore * 100) / 100,
          highestScore: statsData.highestScore,
          lowestScore: statsData.lowestScore,
          totalDuration: statsData.totalDuration,
          totalQuestions
        },
        categoryPerformance,
        performanceTrend,
        recentInterviews: statsData.recentInterviews.slice(0, 5)
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getInterviewsByFocus = async (req, res, next) => {
  try {
    const { focusArea } = req.params;
    const { limit = 10 } = req.query;

    const interviews = await MockInterview.findByFocusArea(req.user.id, focusArea)
      .limit(parseInt(limit))
      .populate('jobProfile', 'inputMode analysisScore')
      .select('-questions.userAnswer -questions.aiFeedback');

    const scores = interviews.map(i => i.totalScore);
    const focusStats = {
      totalInterviews: interviews.length,
      averageScore: scores.length > 0 
        ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
        : 0,
      highestScore: scores.length > 0 ? Math.max(...scores) : 0,
      improvement: interviews.length >= 2 
        ? Math.round((scores[0] - scores[scores.length - 1]) * 100) / 100
        : 0
    };

    res.status(200).json({
      success: true,
      count: interviews.length,
      data: interviews,
      focusAreaStats: focusStats
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.generatePracticeQuestions = async (req, res, next) => {
  try {
    const { focusArea, difficulty = 'Medium', count = 5, category = 'Technical' } = req.body;

    if (!focusArea) {
      return res.status(400).json({
        success: false,
        message: 'Focus area is required'
      });
    }

    const questions = generateQuestionsForFocusArea(focusArea, difficulty, category, parseInt(count));

    res.status(200).json({
      success: true,
      data: {
        focusArea,
        difficulty,
        category,
        questions
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getRecommendations = async (req, res, next) => {
  try {
    const recentInterviews = await MockInterview.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('totalScore focusArea questions.category questions.questionScore');

    const recommendations = generateInterviewRecommendations(recentInterviews, req.user);

    res.status(200).json({
      success: true,
      data: recommendations
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};



const generateQuestionsForFocusArea = (focusArea, difficulty, category, count) => {
  const questionBank = {
    'System Design': {
      Easy: [
        'Design a simple URL shortener',
        'Design a basic chat application',
        'Design a simple social media feed'
      ],
      Medium: [
        'Design a distributed cache system',
        'Design a notification system',
        'Design a rate limiter'
      ],
      Hard: [
        'Design Netflix video streaming service',
        'Design Google search engine',
        'Design Uber ride-sharing system'
      ]
    },
    'JavaScript': {
      Easy: [
        'What is the difference between let, const, and var?',
        'Explain hoisting in JavaScript',
        'What are closures?'
      ],
      Medium: [
        'Implement a debounce function',
        'Explain the event loop in JavaScript',
        'What is the difference between call, apply, and bind?'
      ],
      Hard: [
        'Implement a promise from scratch',
        'Explain how JavaScript engines work',
        'Implement a custom event emitter'
      ]
    },
    'React': {
      Easy: [
        'What are React components?',
        'Explain the difference between state and props',
        'What is JSX?'
      ],
      Medium: [
        'Explain React hooks and their benefits',
        'What is the virtual DOM?',
        'How do you optimize React performance?'
      ],
      Hard: [
        'Implement a custom hook for data fetching',
        'Explain React Fiber architecture',
        'How would you implement server-side rendering?'
      ]
    }
  };

  const questions = questionBank[focusArea]?.[difficulty] || [
    `What are the key concepts in ${focusArea}?`,
    `How would you approach a ${difficulty.toLowerCase()} problem in ${focusArea}?`,
    `Explain best practices for ${focusArea}`,
    `What are common pitfalls in ${focusArea}?`,
    `How do you stay updated with ${focusArea} trends?`
  ];

  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(questions[i % questions.length]);
  }

  return result;
};

const generateInterviewRecommendations = (recentInterviews, user) => {
  const recommendations = [];

  if (recentInterviews.length === 0) {
    return [
      {
        type: 'start',
        title: 'Take Your First Mock Interview',
        description: 'Start with a basic technical interview to assess your current level',
        priority: 'high',
        focusArea: 'JavaScript',
        difficulty: 'Easy'
      }
    ];
  }

  const averageScore = recentInterviews.reduce((sum, interview) => sum + interview.totalScore, 0) / recentInterviews.length;

  const categoryScores = {};
  recentInterviews.forEach(interview => {
    interview.questions.forEach(q => {
      if (!categoryScores[q.category]) {
        categoryScores[q.category] = [];
      }
      categoryScores[q.category].push(q.questionScore);
    });
  });

  Object.keys(categoryScores).forEach(category => {
    const scores = categoryScores[category];
    const categoryAverage = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    
    if (categoryAverage < 70) {
      recommendations.push({
        type: 'improvement',
        title: `Improve ${category} Skills`,
        description: `Your ${category} average is ${Math.round(categoryAverage)}%. Focus on this area.`,
        priority: 'high',
        focusArea: category,
        difficulty: 'Medium'
      });
    }
  });

  if (averageScore < 60) {
    recommendations.push({
      type: 'foundation',
      title: 'Focus on Fundamentals',
      description: 'Build strong foundation with easier questions before progressing',
      priority: 'high',
      focusArea: 'JavaScript',
      difficulty: 'Easy'
    });
  } else if (averageScore > 80) {
    recommendations.push({
      type: 'challenge',
      title: 'Take on Advanced Challenges',
      description: 'Great performance! Try harder questions and system design',
      priority: 'medium',
      focusArea: 'System Design',
      difficulty: 'Hard'
    });
  }

  const daysSinceLastInterview = Math.floor((new Date() - new Date(recentInterviews[0].createdAt)) / (1000 * 60 * 60 * 24));
  if (daysSinceLastInterview > 7) {
    recommendations.push({
      type: 'consistency',
      title: 'Maintain Practice Rhythm',
      description: 'Regular practice is key. Take an interview this week.',
      priority: 'medium',
      focusArea: 'Mixed',
      difficulty: 'Medium'
    });
  }

  return recommendations.slice(0, 5);
};

