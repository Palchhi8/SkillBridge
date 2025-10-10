const express = require('express');
const router = express.Router();
const {
  createRoadmap,
  getRoadmaps,
  getRoadmap,
  updateRoadmap,
  deleteRoadmap,
  getCrashCourseTasks,
  getRoadmapProgress,
  generateRoadmapFromJobProfile
} = require('../controllers/learningRoadmapController');

const { protect } = require('../middleware/auth');
const { validateRoadmap } = require('../middleware/validation');


router.use(protect);

router.get('/', getRoadmaps);
router.post('/', validateRoadmap, createRoadmap);
router.post('/generate-from-profile', generateRoadmapFromJobProfile);
router.get('/:id', getRoadmap);
router.put('/:id', updateRoadmap);
router.delete('/:id', deleteRoadmap);
router.get('/:id/crash-course-tasks', getCrashCourseTasks);
router.get('/:id/progress', getRoadmapProgress);

module.exports = router;