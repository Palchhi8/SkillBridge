const express = require('express');
const router = express.Router();
const {
  createJobProfile,
  getJobProfiles,
  getJobProfile,
  updateJobProfile,
  deleteJobProfile,
  setCurrentJobProfile,
  getAnalysisSummary
} = require('../controllers/jobProfileController');

const { protect } = require('../middleware/auth');
const { validateJobProfile } = require('../middleware/validation');


router.use(protect);

router.get('/', getJobProfiles);
router.post('/', validateJobProfile, createJobProfile);
router.get('/analysis-summary', getAnalysisSummary);
router.get('/:id', getJobProfile);
router.put('/:id', updateJobProfile);
router.delete('/:id', deleteJobProfile);
router.put('/:id/set-current', setCurrentJobProfile);

module.exports = router;