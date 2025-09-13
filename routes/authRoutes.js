const express = require('express');
const router = express.Router();
const { registerUser, login } = require('../controllers/authController');
const { protect } = require('../middleware/authMIddleware');

// Admin-only: Create user
router.post('/register', protect(['admin']), registerUser);

// Login (Public)
router.post('/login', login);

module.exports = router;
