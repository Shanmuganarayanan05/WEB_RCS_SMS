const mongoose = require('mongoose');

const templateSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rcstype: { type: String, required: true, enum: ['BASIC', 'RICH', 'RICHCASOUREL'] },
    templateid: { type: String, required: true },
    cname: { type: String, required: true },
    description: { type: String },
    rawPayload: { type: mongoose.Schema.Types.Mixed } 
  },
  { timestamps: true }
);

module.exports = mongoose.model('Template', templateSchema);
