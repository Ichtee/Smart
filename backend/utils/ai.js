// Which provider answers. Groq (gpt-oss-120b) is faster and follows instructions better, but is text only and
// refuses requests over 8000 tokens, so photos and routine generation (whole exercise library) stay on Gemini.
const gemini = require('./gemini');
const groq = require('./groq');

const { AiError } = gemini;

// Text calls: Groq first, Gemini when Groq is not configured, busy, broken, or its answer fails `check`.
const generateText = async (opts, check = () => true) => {
  if (process.env.GROQ_API_KEY) {
    try {
      const result = await groq.generate(opts);
      if (check(result)) return result;
      console.error('Groq answer failed the check, retrying on Gemini');
    } catch (err) {
      if (!(err instanceof AiError)) throw err;
      console.error(`Groq failed (${err.status}), retrying on Gemini`);
    }
  }
  return gemini.generate(opts);
};

module.exports = { generateText, generateGemini: gemini.generate, AiError };
