const express = require('express');
const router = express.Router();
const { createTemplate, getUserTemplates } = require('../controllers/templateController');
const { protect } = require('../middleware/authMIddleware');

router.post('/', protect(['admin', 'reseller', 'user']), createTemplate);

router.get('/', protect(['admin', 'reseller', 'user']), getUserTemplates);

module.exports = router;
