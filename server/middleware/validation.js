const { body, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation errors',
      errors: errors.array()
    });
  }
  next();
};

exports.validateRegister = [
  body('username')
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  
  body('careerStage')
    .optional()
    .isIn(['Student', 'Entry Level', 'Mid Level', 'Senior Level', 'Lead/Manager', 'Executive'])
    .withMessage('Invalid career stage'),
  
  body('currentLevel')
    .optional()
    .isIn(['Beginner', 'Intermediate', 'Advanced', 'Expert'])
    .withMessage('Invalid current level'),
  
  handleValidationErrors
];

exports.validateLogin = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  handleValidationErrors
];

exports.validateUpdateDetails = [
  body('username')
    .optional()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  
  body('email')
    .optional()
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('careerStage')
    .optional()
    .isIn(['Student', 'Entry Level', 'Mid Level', 'Senior Level', 'Lead/Manager', 'Executive'])
    .withMessage('Invalid career stage'),
  
  body('currentLevel')
    .optional()
    .isIn(['Beginner', 'Intermediate', 'Advanced', 'Expert'])
    .withMessage('Invalid current level'),
  
  handleValidationErrors
];

exports.validateUpdatePassword = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number'),
  
  handleValidationErrors
];

exports.validateAddSkill = [
  body('skillName')
    .notEmpty()
    .withMessage('Skill name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Skill name must be between 2 and 50 characters'),
  
  body('proficiency')
    .isFloat({ min: 0, max: 5 })
    .withMessage('Proficiency must be between 0 and 5')
    .custom((value) => {
      if (value % 0.5 !== 0) {
        throw new Error('Proficiency must be in increments of 0.5');
      }
      return true;
    }),
  
  body('category')
    .optional()
    .isLength({ min: 2, max: 30 })
    .withMessage('Category must be between 2 and 30 characters'),
  
  handleValidationErrors
];

exports.validateUpdateSkill = [
  body('proficiency')
    .optional()
    .isFloat({ min: 0, max: 5 })
    .withMessage('Proficiency must be between 0 and 5')
    .custom((value) => {
      if (value && value % 0.5 !== 0) {
        throw new Error('Proficiency must be in increments of 0.5');
      }
      return true;
    }),
  
  body('category')
    .optional()
    .isLength({ min: 2, max: 30 })
    .withMessage('Category must be between 2 and 30 characters'),
  
  handleValidationErrors
];


exports.validateJobProfile = [
  body('inputMode')
    .isIn(['BOTH', 'JD_ONLY', 'RESUME_ONLY'])
    .withMessage('Input mode must be BOTH, JD_ONLY, or RESUME_ONLY'),
  
  body('rawJDText')
    .if(body('inputMode').isIn(['BOTH', 'JD_ONLY']))
    .notEmpty()
    .withMessage('Job description is required for selected input mode')
    .isLength({ min: 10 })
    .withMessage('Job description must be at least 10 characters long'),
  
  body('rawResumeText')
    .if(body('inputMode').isIn(['BOTH', 'RESUME_ONLY']))
    .notEmpty()
    .withMessage('Resume text is required for selected input mode')
    .isLength({ min: 10 })
    .withMessage('Resume text must be at least 10 characters long'),
  
  handleValidationErrors
];

exports.validateRoadmap = [
  body('jobProfileId')
    .notEmpty()
    .withMessage('Job profile ID is required')
    .isMongoId()
    .withMessage('Invalid job profile ID'),
  
  body('roadmapName')
    .optional()
    .isLength({ min: 3, max: 100 })
    .withMessage('Roadmap name must be between 3 and 100 characters'),
  
  body('targetInterviewDate')
    .optional()
    .isISO8601()
    .withMessage('Target interview date must be a valid date')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Target interview date must be in the future');
      }
      return true;
    }),
  
  handleValidationErrors
];

exports.validateTask = [
  body('roadmapId')
    .notEmpty()
    .withMessage('Roadmap ID is required')
    .isMongoId()
    .withMessage('Invalid roadmap ID'),
  
  body('taskName')
    .notEmpty()
    .withMessage('Task name is required')
    .isLength({ min: 3, max: 100 })
    .withMessage('Task name must be between 3 and 100 characters'),
  
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),
  
  body('estimatedDuration')
    .isInt({ min: 1, max: 1440 })
    .withMessage('Estimated duration must be between 1 and 1440 minutes'),
  
  body('priority')
    .optional()
    .isIn(['Low', 'Medium', 'High', 'Critical'])
    .withMessage('Priority must be Low, Medium, High, or Critical'),
  
  body('skillsTargeted')
    .optional()
    .isArray()
    .withMessage('Skills targeted must be an array'),
  
  handleValidationErrors
];

exports.validateInterview = [
  body('focusArea')
    .notEmpty()
    .withMessage('Focus area is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Focus area must be between 2 and 50 characters'),
  
  body('interviewType')
    .optional()
    .isIn(['Technical', 'Behavioral', 'System Design', 'Mixed'])
    .withMessage('Interview type must be Technical, Behavioral, System Design, or Mixed'),
  
  body('difficulty')
    .optional()
    .isIn(['Easy', 'Medium', 'Hard', 'Expert'])
    .withMessage('Difficulty must be Easy, Medium, Hard, or Expert'),
  
  body('duration')
    .optional()
    .isInt({ min: 5, max: 180 })
    .withMessage('Duration must be between 5 and 180 minutes'),
  
  body('jobProfileId')
    .optional()
    .isMongoId()
    .withMessage('Invalid job profile ID'),
  
  handleValidationErrors
];

exports.validateInterviewQuestion = [
  body('questionText')
    .notEmpty()
    .withMessage('Question text is required')
    .isLength({ min: 10, max: 1000 })
    .withMessage('Question text must be between 10 and 1000 characters'),
  
  body('userAnswer')
    .notEmpty()
    .withMessage('User answer is required')
    .isLength({ min: 5, max: 2000 })
    .withMessage('User answer must be between 5 and 2000 characters'),
  
  body('aiFeedback')
    .notEmpty()
    .withMessage('AI feedback is required')
    .isLength({ min: 10, max: 1000 })
    .withMessage('AI feedback must be between 10 and 1000 characters'),
  
  body('questionScore')
    .isInt({ min: 0, max: 100 })
    .withMessage('Question score must be between 0 and 100'),
  
  body('difficulty')
    .optional()
    .isIn(['Easy', 'Medium', 'Hard'])
    .withMessage('Difficulty must be Easy, Medium, or Hard'),
  
  body('category')
    .optional()
    .isIn(['Technical', 'Behavioral', 'System Design', 'Problem Solving'])
    .withMessage('Category must be Technical, Behavioral, System Design, or Problem Solving'),
  
  body('timeSpent')
    .optional()
    .isInt({ min: 1, max: 3600 })
    .withMessage('Time spent must be between 1 and 3600 seconds'),
  
  body('keywords')
    .optional()
    .isArray()
    .withMessage('Keywords must be an array'),
  
  handleValidationErrors
];

