const LearningTask = require('../models/LearningTask');
const LearningRoadmap = require('../models/LearningRoadmap');
const UserSkill = require('../models/UserSkill');
const User = require('../models/User');

exports.getTasksByRoadmap = async (req, res, next) => {
  try {
    const { roadmapId } = req.params;
    const { status, priority, sort = 'priority' } = req.query;

    const roadmap = await LearningRoadmap.findOne({
      _id: roadmapId,
      user: req.user.id
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

  
    let query = { roadmapId };

    if (status) {
      query.status = status;
    }

    if (priority) {
      const priorityRange = priority.split(',').map(Number);
      if (priorityRange.length === 2) {
        query.priorityWeight = { $gte: priorityRange[0], $lte: priorityRange[1] };
      }
    }

    let sortOptions = {};
    switch (sort) {
      case 'priority':
        sortOptions = { priorityWeight: -1, createdAt: 1 };
        break;
      case 'duration':
        sortOptions = { estimatedDuration: 1 };
        break;
      case 'name':
        sortOptions = { skillName: 1 };
        break;
      case 'status':
        sortOptions = { status: 1, priorityWeight: -1 };
        break;
      default:
        sortOptions = { priorityWeight: -1, createdAt: 1 };
    }

    const tasks = await LearningTask.find(query).sort(sortOptions);
    const summary = {
      total: tasks.length,
      byStatus: tasks.reduce((acc, task) => {
        acc[task.status] = (acc[task.status] || 0) + 1;
        return acc;
      }, {}),
      totalEstimatedTime: tasks.reduce((sum, task) => sum + task.estimatedDuration, 0),
      averagePriority: tasks.length > 0 
        ? Math.round((tasks.reduce((sum, task) => sum + task.priorityWeight, 0) / tasks.length) * 10) / 10
        : 0
    };

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks,
      summary
    });

  } catch (error) {
    console.error('Get tasks by roadmap error:', error);
    next(error);
  }
};


exports.getTask = async (req, res, next) => {
  try {
    const task = await LearningTask.findById(req.params.id)
      .populate('roadmapId', 'roadmapName user');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Learning task not found'
      });
    }

    if (task.roadmapId.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this task'
      });
    }

    res.status(200).json({
      success: true,
      data: task
    });

  } catch (error) {
    console.error('Get task error:', error);
    next(error);
  }
};

exports.createTask = async (req, res, next) => {
  try {
    const { 
      roadmapId, 
      skillName, 
      estimatedDuration, 
      priorityWeight, 
      resources = [], 
      practiceQuestions = [] 
    } = req.body;

    if (!roadmapId || !skillName || !estimatedDuration || !priorityWeight) {
      return res.status(400).json({
        success: false,
        message: 'Roadmap ID, skill name, estimated duration, and priority weight are required'
      });
    }

    // Validate according to LearningTask model constraints
    if (skillName.trim().length === 0 || skillName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Skill name is required and cannot be more than 100 characters'
      });
    }

    if (estimatedDuration < 0.5 || estimatedDuration > 200) {
      return res.status(400).json({
        success: false,
        message: 'Estimated duration must be between 0.5 and 200 hours'
      });
    }

    if (priorityWeight < 1 || priorityWeight > 10) {
      return res.status(400).json({
        success: false,
        message: 'Priority weight must be between 1 and 10'
      });
    }

    // Validate practice questions length
    if (practiceQuestions.some(q => q.length > 1000)) {
      return res.status(400).json({
        success: false,
        message: 'Practice questions cannot be more than 1000 characters each'
      });
    }

    const roadmap = await LearningRoadmap.findOne({
      _id: roadmapId,
      user: req.user.id
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Learning roadmap not found'
      });
    }

  
    const task = await LearningTask.create({
      roadmapId,
      skillName,
      estimatedDuration,
      priorityWeight,
      resources,
      practiceQuestions,
      status: 'Todo'
    });

    await LearningRoadmap.findByIdAndUpdate(
      roadmapId,
      { $push: { tasks: task._id } }
    );

    res.status(201).json({
      success: true,
      message: 'Learning task created successfully',
      data: task
    });

  } catch (error) {
    console.error('Create task error:', error);
    next(error);
  }
};


exports.updateTask = async (req, res, next) => {
  try {
    const task = await LearningTask.findById(req.params.id)
      .populate('roadmapId', 'user');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Learning task not found'
      });
    }

    if (task.roadmapId.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this task'
      });
    }

    const allowedUpdates = [
      'skillName', 
      'estimatedDuration', 
      'priorityWeight', 
      'resources', 
      'practiceQuestions'
    ];
    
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

    // Validate updates according to LearningTask model
    if (updates.skillName !== undefined) {
      if (!updates.skillName || updates.skillName.trim().length === 0 || updates.skillName.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Skill name is required and cannot be more than 100 characters'
        });
      }
    }

    if (updates.estimatedDuration !== undefined) {
      if (updates.estimatedDuration < 0.5 || updates.estimatedDuration > 200) {
        return res.status(400).json({
          success: false,
          message: 'Estimated duration must be between 0.5 and 200 hours'
        });
      }
    }

    if (updates.priorityWeight !== undefined) {
      if (updates.priorityWeight < 1 || updates.priorityWeight > 10) {
        return res.status(400).json({
          success: false,
          message: 'Priority weight must be between 1 and 10'
        });
      }
    }

    if (updates.practiceQuestions !== undefined) {
      if (updates.practiceQuestions.some(q => q.length > 1000)) {
        return res.status(400).json({
          success: false,
          message: 'Practice questions cannot be more than 1000 characters each'
        });
      }
    }


    Object.assign(task, updates);
    await task.save();

    res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: task
    });

  } catch (error) {
    console.error('Update task error:', error);
    next(error);
  }
};

exports.updateTaskStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!['Todo', 'InProgress', 'Completed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be Todo, InProgress, or Completed'
      });
    }

    const task = await LearningTask.findById(req.params.id)
      .populate('roadmapId', 'user');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Learning task not found'
      });
    }
    if (task.roadmapId.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this task'
      });
    }

    const oldStatus = task.status;
    
    if (status === 'InProgress' && oldStatus === 'Todo') {
      await task.startTask();
    } else if (status === 'Completed') {
      await task.completeTask();
      
      await updateUserSkillFromTaskCompletion(task, req.user.id);
    } else {
      task.status = status;
      await task.save();
    }

    res.status(200).json({
      success: true,
      message: `Task status updated to ${status}`,
      data: task
    });

  } catch (error) {
    console.error('Update task status error:', error);
    next(error);
  }
};

exports.addResource = async (req, res, next) => {
  try {
    const { type, link, title, description, estimatedReadTime } = req.body;

    if (!type || !link || !title) {
      return res.status(400).json({
        success: false,
        message: 'Type, link, and title are required'
      });
    }

    // Validate resource type according to LearningTask model
    const validResourceTypes = ['Article', 'Video', 'Documentation', 'Practice'];
    if (!validResourceTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid resource type. Must be one of: ${validResourceTypes.join(', ')}`
      });
    }

    // Validate URL format
    const urlPattern = /^https?:\/\/.+/;
    if (!urlPattern.test(link)) {
      return res.status(400).json({
        success: false,
        message: 'Resource link must be a valid URL starting with http:// or https://'
      });
    }

    // Validate title length
    if (title.length > 200) {
      return res.status(400).json({
        success: false,
        message: 'Resource title cannot be more than 200 characters'
      });
    }

    // Validate description length if provided
    if (description && description.length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Resource description cannot be more than 500 characters'
      });
    }

    // Validate estimated read time if provided
    if (estimatedReadTime !== undefined && estimatedReadTime < 1) {
      return res.status(400).json({
        success: false,
        message: 'Estimated read time must be at least 1 minute'
      });
    }

    const task = await LearningTask.findById(req.params.id)
      .populate('roadmapId', 'user');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Learning task not found'
      });
    }

    // Verify task belongs to user
    if (task.roadmapId.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this task'
      });
    }

    const resourceData = {
      type,
      link,
      title,
      description,
      estimatedReadTime
    };

    await task.addResource(resourceData);

    res.status(200).json({
      success: true,
      message: 'Resource added successfully',
      data: task
    });

  } catch (error) {
    console.error('Add resource error:', error);
    next(error);
  }
};


exports.addPracticeQuestions = async (req, res, next) => {
  try {
    const { questions } = req.body;

    if (!questions || (!Array.isArray(questions) && typeof questions !== 'string')) {
      return res.status(400).json({
        success: false,
        message: 'Questions must be a string or array of strings'
      });
    }

    const task = await LearningTask.findById(req.params.id)
      .populate('roadmapId', 'user');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Learning task not found'
      });
    }

    if (task.roadmapId.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this task'
      });
    }

    await task.addPracticeQuestions(questions);

    res.status(200).json({
      success: true,
      message: 'Practice questions added successfully',
      data: task
    });

  } catch (error) {
    console.error('Add practice questions error:', error);
    next(error);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    const task = await LearningTask.findById(req.params.id)
      .populate('roadmapId', 'user');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Learning task not found'
      });
    }
    if (task.roadmapId.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this task'
      });
    }
    await LearningRoadmap.findByIdAndUpdate(
      task.roadmapId._id,
      { $pull: { tasks: task._id } }
    );
    await task.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Task deleted successfully'
    });

  } catch (error) {
    console.error('Delete task error:', error);
    next(error);
  }
};

exports.getTasksByStatus = async (req, res, next) => {
  try {
    const { status } = req.params;
    const { limit = 20 } = req.query;

    if (!['Todo', 'InProgress', 'Completed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be Todo, InProgress, or Completed'
      });
    }

    const userRoadmaps = await LearningRoadmap.find({ user: req.user.id })
      .select('_id');
    
    const roadmapIds = userRoadmaps.map(r => r._id);
    const tasks = await LearningTask.find({
      roadmapId: { $in: roadmapIds },
      status
    })
    .populate('roadmapId', 'roadmapName')
    .sort({ priorityWeight: -1, updatedAt: -1 })
    .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks
    });

  } catch (error) {
    console.error('Get tasks by status error:', error);
    next(error);
  }
};

exports.getHighPriorityTasks = async (req, res, next) => {
  try {
    const { minPriority = 7, limit = 15 } = req.query;

    const userRoadmaps = await LearningRoadmap.find({ user: req.user.id })
      .select('_id');
    
    const roadmapIds = userRoadmaps.map(r => r._id);
    const tasks = await LearningTask.find({
      roadmapId: { $in: roadmapIds },
      priorityWeight: { $gte: parseInt(minPriority) },
      status: { $ne: 'Completed' }
    })
    .populate('roadmapId', 'roadmapName targetInterviewDate')
    .sort({ priorityWeight: -1, createdAt: 1 })
    .limit(parseInt(limit));

  
    const tasksWithUrgency = tasks.map(task => ({
      ...task.toObject(),
      isUrgent: task.roadmapId.targetInterviewDate && 
                new Date(task.roadmapId.targetInterviewDate) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }));

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasksWithUrgency,
      summary: {
        averagePriority: tasks.length > 0 
          ? Math.round((tasks.reduce((sum, task) => sum + task.priorityWeight, 0) / tasks.length) * 10) / 10
          : 0,
        totalEstimatedTime: tasks.reduce((sum, task) => sum + task.estimatedDuration, 0),
        urgentTasks: tasksWithUrgency.filter(task => task.isUrgent).length
      }
    });

  } catch (error) {
    console.error('Get high priority tasks error:', error);
    next(error);
  }
};

exports.getTaskAnalytics = async (req, res, next) => {
  try {
   
    const userRoadmaps = await LearningRoadmap.find({ user: req.user.id })
      .select('_id');
    
    const roadmapIds = userRoadmaps.map(r => r._id);

    // Get all tasks for user
    const tasks = await LearningTask.find({
      roadmapId: { $in: roadmapIds }
    });

    if (tasks.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          totalTasks: 0,
          statusBreakdown: { Todo: 0, InProgress: 0, Completed: 0 },
          priorityBreakdown: { High: 0, Medium: 0, Low: 0 },
          skillBreakdown: {},
          timeAnalytics: { totalTime: 0, completedTime: 0, remainingTime: 0 }
        }
      });
    }

   
    const analytics = {
      totalTasks: tasks.length,
      statusBreakdown: tasks.reduce((acc, task) => {
        acc[task.status] = (acc[task.status] || 0) + 1;
        return acc;
      }, { Todo: 0, InProgress: 0, Completed: 0 }),
      
      priorityBreakdown: tasks.reduce((acc, task) => {
        const priority = task.priorityWeight >= 8 ? 'High' : 
                        task.priorityWeight >= 6 ? 'Medium' : 'Low';
        acc[priority] = (acc[priority] || 0) + 1;
        return acc;
      }, { High: 0, Medium: 0, Low: 0 }),
      
      skillBreakdown: tasks.reduce((acc, task) => {
        acc[task.skillName] = (acc[task.skillName] || 0) + 1;
        return acc;
      }, {}),
      
      timeAnalytics: {
        totalTime: tasks.reduce((sum, task) => sum + task.estimatedDuration, 0),
        completedTime: tasks
          .filter(task => task.status === 'Completed')
          .reduce((sum, task) => sum + task.estimatedDuration, 0),
        remainingTime: tasks
          .filter(task => task.status !== 'Completed')
          .reduce((sum, task) => sum + task.estimatedDuration, 0)
      },
      
      completionRate: Math.round((analytics.statusBreakdown?.Completed || 0) / tasks.length * 100),
      averagePriority: Math.round((tasks.reduce((sum, task) => sum + task.priorityWeight, 0) / tasks.length) * 10) / 10
    };

    res.status(200).json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Get task analytics error:', error);
    next(error);
  }
};

const updateUserSkillFromTaskCompletion = async (task, userId) => {
  try {
    let userSkill = await UserSkill.findOne({
      user: userId,
      skillName: { $regex: new RegExp(task.skillName, 'i') }
    });

    if (userSkill) {
      await userSkill.validateSkill('task_completion');
      
      if (userSkill.proficiency < 5) {
        const boost = task.priorityWeight >= 8 ? 0.2 : 0.1;
        userSkill.proficiency = Math.min(5, userSkill.proficiency + boost);
        await userSkill.save();
      }
    } else {
      const initialProficiency = task.priorityWeight >= 8 ? 1.5 : 1.0;
      
      userSkill = await UserSkill.create({
        user: userId,
        skillName: task.skillName,
        proficiency: initialProficiency,
        lastValidated: new Date()
      });

      await User.findByIdAndUpdate(
        userId,
        { $push: { skills: userSkill._id } }
      );
    }
  } catch (error) {
    console.error('Error updating user skill from task completion:', error);
  }
};

