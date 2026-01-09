
import { GoogleGenAI } from "@google/genai";
import { ImageSize, AspectRatio } from "../types";

export const generateImage = async (
  prompt: string,
  referenceImages?: string[],
  config?: {
    size?: ImageSize;
    aspectRatio?: AspectRatio;
  }
) => {
  // Always use { apiKey: process.env.API_KEY }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const contents: any = {
    parts: []
  };

  // Add multiple reference images if they exist
  if (referenceImages && referenceImages.length > 0) {
    referenceImages.forEach(img => {
      contents.parts.push({
        inlineData: {
          data: img.split(',')[1],
          mimeType: 'image/png'
        }
      });
    });
  }

  // Add the text prompt
  contents.parts.push({ text: prompt });

  // Use generateContent for gemini-3-pro-image-preview
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: contents,
    config: {
      imageConfig: {
        aspectRatio: config?.aspectRatio || "1:1",
        imageSize: config?.size || "1K"
      },
      // Search grounding is only available for gemini-3-pro-image-preview
      tools: [{ googleSearch: {} }]
    }
  });

  // Iterate through parts to find the image
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("No image data received from API");
};
