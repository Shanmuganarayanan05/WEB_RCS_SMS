const express = require('express');
const router = express.Router();
const { sendSMS, dlrCallback } = require('../controllers/smsControlle');
const { protect } = require('../middleware/authMIddleware');

router.post('/send', protect(['admin', 'reseller']), sendSMS);

router.post('/dlr', dlrCallback);

module.exports = router;
