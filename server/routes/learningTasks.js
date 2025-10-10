const express = require('express');
const router = express.Router();
const {
  getTasksByRoadmap,
  getTask,
  createTask,
  updateTask,
  updateTaskStatus,
  addResource,
  addPracticeQuestions,
  deleteTask,
  getTasksByStatus,
  getHighPriorityTasks,
  getTaskAnalytics
} = require('../controllers/learningTaskController');

const { protect } = require('../middleware/auth');
const { validateTask } = require('../middleware/validation');


router.use(protect);

router.get('/by-status', getTasksByStatus);
router.get('/high-priority', getHighPriorityTasks);
router.get('/analytics', getTaskAnalytics);
router.get('/roadmap/:roadmapId', getTasksByRoadmap);
router.post('/', validateTask, createTask);
router.get('/:id', getTask);
router.put('/:id', updateTask);
router.put('/:id/status', updateTaskStatus);
router.post('/:id/resources', addResource);
router.post('/:id/practice-questions', addPracticeQuestions);
router.delete('/:id', deleteTask);

module.exports = router;