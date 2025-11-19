import { GoogleGenAI, Type, Schema } from "@google/genai";

// Define the response schema for the tool analysis
const toolAnalysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'The official name of the AI tool.',
    },
    description: {
      type: Type.STRING,
      description: 'A concise 1-sentence description of what the tool does in Korean.',
    },
    suggestedCategory: {
      type: Type.STRING,
      description: 'The exact name of the category from the provided list that best fits this tool.',
    },
  },
  required: ['title', 'description', 'suggestedCategory'],
};

export const analyzeUrlOrName = async (input: string, existingCategories: string[]) => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("No API Key found for Gemini");
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const categoriesStr = existingCategories.join(', ');

    const prompt = `
      Analyze the following input which is either a URL or a name of an AI tool: "${input}".
      
      1. Identify the official Name/Title of the tool.
      2. Write a short description in Korean (한국어).
      3. Select the most appropriate category from this list: [${categoriesStr}].
      
      If the tool doesn't fit perfectly, pick the closest match from the list.
      If it is a URL, extract the name cleanly.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: toolAnalysisSchema,
      },
    });

    const text = response.text;
    if (!text) return null;
    return JSON.parse(text);

  } catch (error) {
    console.error("Error analyzing tool with Gemini:", error);
    return null;
  }
};