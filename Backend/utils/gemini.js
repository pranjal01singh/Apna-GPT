import "dotenv/config";
import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const getLlamaAPIResponse = async (message) => {
  try {
    const chatCompletion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "user",
          content: message,
        },
      ],
    });

    const reply = chatCompletion.choices[0]?.message?.content;
    return reply;
  } catch (err) {
    console.log(err);
  }
};

const getGroqVisionResponse = async ({ prompt, imageUrl }) => {
  try {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not set");
    }
    const chatCompletion = await groq.chat.completions.create({
      model: process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
      max_tokens: 512,
      temperature: 0.7,
    });

    const reply = chatCompletion.choices[0]?.message?.content;
    return reply;
  } catch (err) {
    console.log(err);
    throw err;
  }
};

export default getLlamaAPIResponse;
export { getGroqVisionResponse };
