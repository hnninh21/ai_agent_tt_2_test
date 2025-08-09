const mongoose = require('mongoose');

const AttemptSchema = new mongoose.Schema({
  answers: [{
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise' },
    answer: { type: String, required: true },
  }],
  score: { type: Number, required: true }, // Percentage (0-100)
  correctAnswers: [{
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise' },
    correctAnswer: { type: String },
  }], // Only populated for multiple-choice questions
  timestamp: { type: Date, default: Date.now },
});

const ExerciseResultSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  chapterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter' }, // Optional if no chapter
  attempts: [AttemptSchema],
}, {
  timestamps: true,
});

module.exports = mongoose.model('ExerciseResult', ExerciseResultSchema);