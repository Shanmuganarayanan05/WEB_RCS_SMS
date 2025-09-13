const mongoose = require('mongoose');

const messageLogSchema = new mongoose.Schema({
  userId: mongoose.Types.ObjectId,
  templateId: String,
  rcstype: String,
  msisdn: [String],
  msgid: String,
  status: { type: String, default: 'PENDING' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('MessageLog', messageLogSchema);