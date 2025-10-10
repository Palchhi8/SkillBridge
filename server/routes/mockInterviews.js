const express = require('express');
const router = express.Router();
const {
  createInterview,
  getInterviews,
  getInterview,
  addQuestion,
  completeInterview,
  updateInterview,
  deleteInterview,
  getInterviewStats,
  getInterviewsByFocus,
  generatePracticeQuestions,
  getRecommendations
} = require('../controllers/mockInterviewController');

const { protect } = require('../middleware/auth');
const { validateInterview, validateInterviewQuestion } = require('../middleware/validation');


router.use(protect);

router.get('/', getInterviews);
router.post('/', validateInterview, createInterview);
router.get('/stats', getInterviewStats);
router.get('/recommendations', getRecommendations);
router.post('/practice-questions', generatePracticeQuestions);
router.get('/focus/:focusArea', getInterviewsByFocus);
router.get('/:id', getInterview);
router.put('/:id', updateInterview);
router.delete('/:id', deleteInterview);
router.post('/:id/questions', validateInterviewQuestion, addQuestion);
router.put('/:id/complete', completeInterview);

module.exports = router;