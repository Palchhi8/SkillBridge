const express = require('express');
const router = express.Router();
const {
  getAllSkills,
  getSkill,
  addSkill,
  updateSkill,
  validateSkill,
  deleteSkill,
  getSkillsNeedingValidation,
  getSkillsByProficiency,
  bulkAddSkills,
  getSkillSuggestions
} = require('../controllers/userSkillController');

const { protect } = require('../middleware/auth');
const { validateAddSkill, validateUpdateSkill } = require('../middleware/validation');

router.use(protect);

router.get('/', getAllSkills);
router.post('/', validateAddSkill, addSkill);
router.post('/bulk', bulkAddSkills);
router.get('/suggestions', getSkillSuggestions);
router.get('/validation-needed', getSkillsNeedingValidation);
router.get('/by-proficiency', getSkillsByProficiency);
router.get('/:id', getSkill);
router.put('/:id', validateUpdateSkill, updateSkill);
router.put('/:id/validate', validateSkill);
router.delete('/:id', deleteSkill);

module.exports = router;