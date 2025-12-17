import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "../types";

export const checkAudioForCry = async (base64Audio: string): Promise<AnalysisResult> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "audio/wav", // Assuming WAV from recorder
              data: base64Audio
            }
          },
          {
            text: "Analyze this audio clip. Is this sound a baby crying? Ignore silence, white noise, or adult speech. Only answer YES if it is distinctly a baby crying or fussing. Return JSON."
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isCrying: { type: Type.BOOLEAN },
            confidence: { type: Type.NUMBER, description: "A number between 0 and 1 indicating confidence" },
            description: { type: Type.STRING, description: "Short description of the sound detected" }
          },
          required: ["isCrying", "confidence"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    return JSON.parse(text) as AnalysisResult;

  } catch (error) {
    console.error("Error analyzing audio:", error);
    return { isCrying: false, confidence: 0 };
  }
};