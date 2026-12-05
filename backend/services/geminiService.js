
const { GoogleGenAI } = require("@google/genai");

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing from backend .env");
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 30000,
  },
});

const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";


const isTemporaryError = (error) => {
  const message = String(error.message || "").toLowerCase();
  const errorDetails = JSON.stringify(error).toLowerCase();

  return (
    [429, 503, 504].includes(error.status) ||
    error.code === "ETIMEDOUT" ||
    error.code === "DEADLINE_EXCEEDED" ||
    error.name === "AbortError" ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("deadline expired") ||
    errorDetails.includes("deadline_exceeded") ||
    errorDetails.includes("deadline expired") ||
    message.includes("fetch failed")
  );
};


const generateAIResponse = async (prompt) => {
  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A valid prompt is required.");
  }

  try {
    console.log("Trying primary Gemini model:", PRIMARY_MODEL);

    const response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: prompt,
    });

    if (!response.text) {
      throw new Error("Gemini returned an empty response.");
    }

    console.log("Primary Gemini model succeeded.");
    return response.text;

  } catch (error) {
    if (!isTemporaryError(error)) {
      throw error;
    }

    console.log(
      "Primary model unavailable or timed out. Trying fallback:",
      FALLBACK_MODEL
    );

    const fallbackResponse = await ai.models.generateContent({
      model: FALLBACK_MODEL,
      contents: prompt,
    });

    if (!fallbackResponse.text) {
      throw new Error("Fallback Gemini model returned an empty response.");
    }

    console.log("Fallback Gemini model succeeded.");
    return fallbackResponse.text;
  }
};

module.exports = {
  generateAIResponse,
};
