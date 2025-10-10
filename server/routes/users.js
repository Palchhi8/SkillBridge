const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  getDashboard,
  updateStreak,
  setCurrentJobProfile,
  getStats
} = require('../controllers/userController');

const { protect } = require('../middleware/auth');
const { validateUpdateDetails } = require('../middleware/validation');

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', validateUpdateDetails, updateProfile);
router.get('/dashboard', getDashboard);
router.put('/streak', updateStreak);
router.put('/current-job-profile', setCurrentJobProfile);
router.get('/stats', getStats);

module.exports = router;