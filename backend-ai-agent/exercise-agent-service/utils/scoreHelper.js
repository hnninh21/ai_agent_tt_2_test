// Helper to calculate score from AI results (isCorrect array)
exports.calculateScore = (results, numExercises) => {
  if (!results || !Array.isArray(results) || results.length !== numExercises) {
    throw new Error(`Invalid results length for score calculation. Expected ${numExercises}, got ${results?.length || 0}`);
  }
  const totalCorrect = results.reduce((sum, r) => sum + (r.isCorrect ? 1 : 0), 0);
  return (totalCorrect / numExercises) * 100;
};