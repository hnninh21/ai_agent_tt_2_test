const mongoose = require('mongoose');

const KnowledgeGapSchema = new mongoose.Schema({
  chapterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chapter',
    required: true,
  },
  gaps: [{
    type: String,
  }],
});

const ProgressSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
  },
  subjectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true,
  },
  completionPercentage: {
    type: Number,
    min: 0,
    max: 100,
    default: 0,
  },
  knowledgeGaps: [KnowledgeGapSchema],
  updatedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: { updatedAt: 'updatedAt' },
});

module.exports = mongoose.model('Progress', ProgressSchema);