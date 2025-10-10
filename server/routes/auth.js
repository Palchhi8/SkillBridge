const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateDetails,
  updatePassword,
  logout,
  forgotPassword
} = require('../controllers/authController');

const { protect } = require('../middleware/auth');
const {
  validateRegister,
  validateLogin,
  validateUpdateDetails,
  validateUpdatePassword
} = require('../middleware/validation');

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);

router.get('/me', protect, getMe);
router.put('/update-details', protect, validateUpdateDetails, updateDetails);
router.put('/update-password', protect, validateUpdatePassword, updatePassword);

module.exports = router;