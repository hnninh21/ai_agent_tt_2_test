const mongoose = require('mongoose');
const PlanSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  rangeStart: { type: String, required: true }, // New: 'YYYY-MM-DD' for multi-week start
  rangeEnd: { type: String, required: true },   // New: 'YYYY-MM-DD' for end
  planDetails: [{                               // New: Array for full plan
    day: String,
    time: String,
    subject: String,
    activity: String,
    reason: String,
    week: Number
  }],
  generatedAt: {                                // Existing, but ensure default
    type: Date,
    default: Date.now
  },
  // Keep existing fields as optional for backward compat
  date: String,
  subject: String,
  goalDescription: String,
  suggestedResources: String,
  timeRange: String,
  type: String
}, { timestamps: true });                      // Add timestamps for sort

module.exports = mongoose.model('Plan', PlanSchema);