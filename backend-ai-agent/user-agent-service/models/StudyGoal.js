const mongoose = require('mongoose');

const StudyGoalSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  subject: { type: String, required: true },
  goalDescription: { type: String, required: true },
  priority: { type: String, enum: ['high', 'medium', 'low'], required: true, default: 'medium' },
  deadline: { type: Date, required: true },
  selectedChapters: [{ type: String, default: [] }]
}, { timestamps: true });

module.exports = mongoose.model('StudyGoal', StudyGoalSchema);