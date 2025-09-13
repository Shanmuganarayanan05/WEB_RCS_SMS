const express = require('express');
const router = express.Router();
const { getReports } = require('../controllers/reportController');
const { protect } = require('../middleware/authMIddleware');

router.get('/', protect(['user','admin','reseller']), getReports);

module.exports = router;
