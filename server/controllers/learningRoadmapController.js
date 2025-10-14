const LearningRoadmap = require('../models/LearningRoadmap');
const LearningTask = require('../models/LearningTask');
const JobProfile = require('../models/JobProfile');
const User = require('../models/User');

exports.createRoadmap = async (req, res, next) => {
  try {
    const { jobProfileId, roadmapName, targetInterviewDate } = req.body;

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

    const roadmap = await LearningRoadmap.create({
      user: req.user.id,
      jobProfile: jobProfileId,
      roadmapName: roadmapName || await generateDefaultRoadmapName(jobProfile, req.user),
      targetInterviewDate: targetInterviewDate ? new Date(targetInterviewDate) : null
    });

    const tasks = await generateLearningTasks(roadmap._id, jobProfile, req.user);

    roadmap.tasks = tasks.map(task => task._id);
    await roadmap.save();

    const populatedRoadmap = await LearningRoadmap.findById(roadmap._id)
      .populate('jobProfile')
      .populate('tasks');

    res.status(201).json({
      success: true,
      message: 'Learning roadmap created successfully',
      data: populatedRoadmap
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getRoadmaps = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    let query = { user: req.user.id };

    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const roadmaps = await LearningRoadmap.find(query)
      .populate('jobProfile', 'inputMode analysisScore createdAt')
      .populate({
        path: 'tasks',
        options: { sort: { priorityWeight: -1 } },
        select: 'skillName status priorityWeight estimatedDuration'
      })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limitNumber);

    const total = await LearningRoadmap.countDocuments(query);

    const enrichedRoadmaps = roadmaps.map(roadmap => ({
      ...roadmap.toObject(),
      isCrashCourseMode: roadmap.isCrashCourseMode,
      daysUntilInterview: roadmap.daysUntilInterview,
      progress: calculateRoadmapProgress(roadmap.tasks)
    }));

    res.status(200).json({
      success: true,
      count: roadmaps.length,
      pagination: {
        page: pageNumber,
        limit: limitNumber,
        total,
        pages: Math.ceil(total / limitNumber)
      },
      data: enrichedRoadmaps
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getRoadmap = async (req, res, next) => {
  try {
    const roadmap = await LearningRoadmap.findOne({
      _id: req.params.id,
      user: req.user.id
    })
    .populate('jobProfile')
    .populate({
      path: 'tasks',
      options: { sort: { priorityWeight: -1 } }
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

    const enrichedRoadmap = {
      ...roadmap.toObject(),
      isCrashCourseMode: roadmap.isCrashCourseMode,
      daysUntilInterview: roadmap.daysUntilInterview,
      progress: calculateRoadmapProgress(roadmap.tasks),
      estimatedTotalTime: roadmap.tasks.reduce((total, task) => total + task.estimatedDuration, 0)
    };

    res.status(200).json({
      success: true,
      data: enrichedRoadmap
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.updateRoadmap = async (req, res, next) => {
  try {
    const { roadmapName, targetInterviewDate } = req.body;

    const roadmap = await LearningRoadmap.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

    if (roadmapName !== undefined) {
      roadmap.roadmapName = roadmapName;
    }
    if (targetInterviewDate !== undefined) {
      roadmap.targetInterviewDate = targetInterviewDate ? new Date(targetInterviewDate) : null;
    }

    await roadmap.save();
    const updatedRoadmap = await LearningRoadmap.findById(roadmap._id)
      .populate('jobProfile')
      .populate('tasks');

    res.status(200).json({
      success: true,
      message: 'Roadmap updated successfully',
      data: {
        ...updatedRoadmap.toObject(),
        isCrashCourseMode: updatedRoadmap.isCrashCourseMode,
        daysUntilInterview: updatedRoadmap.daysUntilInterview
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};


exports.deleteRoadmap = async (req, res, next) => {
  try {
    const roadmap = await LearningRoadmap.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

    await LearningTask.deleteMany({ roadmapId: roadmap._id });

    await roadmap.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Roadmap and associated tasks deleted successfully'
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};


exports.getCrashCourseTasks = async (req, res, next) => {
  try {
    const { minPriority = 7 } = req.query;

    const roadmap = await LearningRoadmap.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

    const crashCourseTasks = await LearningTask.findHighPriorityTasks(
      roadmap._id, 
      parseInt(minPriority)
    );

    const totalEstimatedTime = crashCourseTasks.reduce(
      (total, task) => total + task.estimatedDuration, 
      0
    );

    res.status(200).json({
      success: true,
      data: {
        roadmapId: roadmap._id,
        roadmapName: roadmap.roadmapName,
        isCrashCourseMode: roadmap.isCrashCourseMode,
        daysUntilInterview: roadmap.daysUntilInterview,
        crashCourseTasks,
        summary: {
          totalTasks: crashCourseTasks.length,
          totalEstimatedTime,
          averagePriority: crashCourseTasks.reduce((sum, task) => sum + task.priorityWeight, 0) / crashCourseTasks.length
        }
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getRoadmapProgress = async (req, res, next) => {
  try {
    const roadmap = await LearningRoadmap.findOne({
      _id: req.params.id,
      user: req.user.id
    }).populate('tasks');

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

    const tasks = roadmap.tasks;
    const progress = calculateDetailedProgress(tasks);

    res.status(200).json({
      success: true,
      data: {
        roadmapId: roadmap._id,
        roadmapName: roadmap.roadmapName,
        progress,
        recommendations: generateProgressRecommendations(progress, roadmap)
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.generateRoadmapFromJobProfile = async (req, res, next) => {
  try {
    const { jobProfileId, focusAreas, difficulty = 'Intermediate' } = req.body;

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
        message: 'Job profile not found'
      });
    }

    const roadmapName = await generateDefaultRoadmapName(jobProfile, req.user);
    
    const roadmap = await LearningRoadmap.create({
      user: req.user.id,
      jobProfile: jobProfileId,
      roadmapName
    });

    const tasks = await generateAdvancedLearningTasks(
      roadmap._id, 
      jobProfile, 
      req.user, 
      { focusAreas, difficulty }
    );

    roadmap.tasks = tasks.map(task => task._id);
    await roadmap.save();

    const populatedRoadmap = await LearningRoadmap.findById(roadmap._id)
      .populate('jobProfile')
      .populate('tasks');

    res.status(201).json({
      success: true,
      message: 'Advanced roadmap generated successfully',
      data: populatedRoadmap
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};



const generateDefaultRoadmapName = async (jobProfile, user) => {
  if (jobProfile.rawJDText) {

    const jdText = jobProfile.rawJDText.toLowerCase();

    if (jdText.includes('google')) return 'Google Interview Prep';
    if (jdText.includes('microsoft')) return 'Microsoft Interview Prep';
    if (jdText.includes('amazon')) return 'Amazon Interview Prep';
    if (jdText.includes('netflix')) return 'Netflix Interview Prep';
    
    
    if (jdText.includes('senior')) return 'Senior Developer Preparation';
    if (jdText.includes('full stack')) return 'Full Stack Developer Prep';
    if (jdText.includes('backend')) return 'Backend Developer Prep';
    if (jdText.includes('frontend')) return 'Frontend Developer Prep';
    if (jdText.includes('data scientist')) return 'Data Science Interview Prep';
  }
  
  
  const userDoc = await User.findById(user.id);
  switch (userDoc.careerStage) {
    case 'Student': return 'Student Career Preparation';
    case 'Mid-Career': return 'Mid-Career Advancement';
    case 'Expert': return 'Senior Level Preparation';
    default: return 'Job Interview Preparation';
  }
};

const generateLearningTasks = async (roadmapId, jobProfile, user) => {
  const tasks = [];
  
  const missingSkills = jobProfile.missingSkills || [];
  
  for (const skill of missingSkills.slice(0, 10)) { 
    const task = await LearningTask.create({
      roadmapId,
      skillName: skill,
      estimatedDuration: calculateEstimatedDuration(skill, user.currentLevel),
      priorityWeight: calculatePriorityWeight(skill, jobProfile),
      resources: generateResourcesForSkill(skill),
      practiceQuestions: generatePracticeQuestions(skill),
      status: 'Todo'
    });
    tasks.push(task);
  }
  
 
  const generalTasks = [
    {
      skillName: 'System Design Basics',
      estimatedDuration: 8,
      priorityWeight: 8,
      resources: [
        {
          type: 'Article',
          link: 'https://github.com/donnemartin/system-design-primer',
          title: 'System Design Primer',
          description: 'Comprehensive system design guide'
        }
      ],
      practiceQuestions: [
        'Design a URL shortener like bit.ly',
        'Design a chat system like WhatsApp'
      ]
    },
    {
      skillName: 'Behavioral Interview Prep',
      estimatedDuration: 4,
      priorityWeight: 7,
      resources: [
        {
          type: 'Article',
          link: 'https://www.amazon.jobs/en/landing_pages/in-person-interview',
          title: 'STAR Method Guide',
          description: 'Structure your behavioral responses'
        }
      ],
      practiceQuestions: [
        'Tell me about a time you faced a challenge',
        'Describe a situation where you had to work with a difficult team member'
      ]
    }
  ];
  
  for (const taskData of generalTasks) {
    const task = await LearningTask.create({
      roadmapId,
      ...taskData,
      status: 'Todo'
    });
    tasks.push(task);
  }
  
  return tasks;
};

const generateAdvancedLearningTasks = async (roadmapId, jobProfile, user, options) => {

  return generateLearningTasks(roadmapId, jobProfile, user);
};

const calculateEstimatedDuration = (skill, userLevel) => {
  const baseDuration = {
    'JavaScript': 6,
    'React': 8,
    'Node.js': 7,
    'Python': 6,
    'SQL': 5,
    'AWS': 10,
    'Docker': 4,
    'System Design': 12
  };
  
  const duration = baseDuration[skill] || 6;
  

  switch (userLevel) {
    case 'Beginner': return duration;
    case 'Intermediate': return duration * 0.8;
    case 'Expert': return duration * 0.6;
    default: return duration;
  }
};

const calculatePriorityWeight = (skill, jobProfile) => {

  const jdText = jobProfile.rawJDText?.toLowerCase() || '';
  const skillLower = skill.toLowerCase();
  
  const mentions = (jdText.match(new RegExp(skillLower, 'g')) || []).length;
  
  if (mentions >= 3) return 9;
  if (mentions >= 2) return 8;
  if (mentions >= 1) return 7;
  return 6;
};

const generateResourcesForSkill = (skill) => {
  const resourceMap = {
    'JavaScript': [
      {
        type: 'Documentation',
        link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
        title: 'MDN JavaScript Guide',
        description: 'Comprehensive JavaScript documentation'
      }
    ],
    'React': [
      {
        type: 'Documentation',
        link: 'https://reactjs.org/docs/getting-started.html',
        title: 'React Official Docs',
        description: 'Official React documentation'
      }
    ]
  };
  
  return resourceMap[skill] || [
    {
      type: 'Article',
      link: `https://www.google.com/search?q=${encodeURIComponent(skill + ' tutorial')}`,
      title: `${skill} Learning Resources`,
      description: `Curated resources for learning ${skill}`
    }
  ];
};

const generatePracticeQuestions = (skill) => {
  const questionMap = {
    'JavaScript': [
      'What is the difference between let, const, and var?',
      'Explain closures in JavaScript with an example'
    ],
    'React': [
      'What are React hooks and why were they introduced?',
      'Explain the difference between controlled and uncontrolled components'
    ],
    'System Design': [
      'Design a scalable web application architecture',
      'How would you handle database scaling?'
    ]
  };
  
  return questionMap[skill] || [
    `What are the key concepts in ${skill}?`,
    `How would you implement a basic ${skill} solution?`
  ];
};

const calculateRoadmapProgress = (tasks) => {
  if (!tasks || tasks.length === 0) {
    return { overall: 0, byStatus: { Todo: 0, InProgress: 0, Completed: 0 } };
  }
  
  const statusCount = { Todo: 0, InProgress: 0, Completed: 0 };
  tasks.forEach(task => statusCount[task.status]++);
  
  const completedPercentage = Math.round((statusCount.Completed / tasks.length) * 100);
  
  return {
    overall: completedPercentage,
    byStatus: statusCount,
    totalTasks: tasks.length
  };
};

const calculateDetailedProgress = (tasks) => {
  const basic = calculateRoadmapProgress(tasks);
  
  const totalEstimatedTime = tasks.reduce((sum, task) => sum + task.estimatedDuration, 0);
  const completedTime = tasks
    .filter(task => task.status === 'Completed')
    .reduce((sum, task) => sum + task.estimatedDuration, 0);
  
  const priorityBreakdown = tasks.reduce((acc, task) => {
    const priority = task.priorityWeight >= 8 ? 'High' : task.priorityWeight >= 6 ? 'Medium' : 'Low';
    acc[priority] = (acc[priority] || 0) + 1;
    return acc;
  }, {});
  
  return {
    ...basic,
    timeProgress: {
      totalEstimatedTime,
      completedTime,
      percentage: Math.round((completedTime / totalEstimatedTime) * 100)
    },
    priorityBreakdown
  };
};

const generateProgressRecommendations = (progress, roadmap) => {
  const recommendations = [];
  
  if (progress.overall < 25) {
    recommendations.push({
      type: 'start',
      message: 'Start with high-priority tasks to build momentum'
    });
  } else if (progress.overall < 75) {
    recommendations.push({
      type: 'continue',
      message: 'Great progress! Focus on completing in-progress tasks'
    });
  } else {
    recommendations.push({
      type: 'finish',
      message: 'Almost there! Complete remaining tasks for full preparation'
    });
  }
  
  if (roadmap.isCrashCourseMode) {
    recommendations.push({
      type: 'urgent',
      message: `Interview in ${roadmap.daysUntilInterview} days - prioritize high-weight tasks!`
    });
  }
  
  return recommendations;
};

