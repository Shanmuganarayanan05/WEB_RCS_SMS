const crypto = require('crypto');
module.exports = () => crypto.randomBytes(12).toString('hex');