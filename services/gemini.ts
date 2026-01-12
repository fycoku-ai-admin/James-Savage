import { GoogleGenAI, Type } from "@google/genai";
import { ChatMode, ImageAspectRatio, ImageSize } from "../types";

export const getClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// CHAT
export const sendMessage = async (
  message: string,
  mode: ChatMode,
  history: any[],
  location?: { lat: number; lng: number }
) => {
  const ai = getClient();
  let modelName = 'gemini-3-flash-preview';
  let tools: any[] | undefined = undefined;
  let toolConfig: any | undefined = undefined;
  let thinkingConfig: any | undefined = undefined;
  let maxOutputTokens: number | undefined = undefined;

  switch (mode) {
    case ChatMode.THINKING:
      modelName = 'gemini-3-pro-preview';
      thinkingConfig = { thinkingBudget: 32768 };
      break;
    case ChatMode.SEARCH:
      modelName = 'gemini-3-flash-preview'; // Explicit use of flash for search as per prompt
      tools = [{ googleSearch: {} }];
      break;
    case ChatMode.MAPS:
      modelName = 'gemini-2.5-flash';
      tools = [{ googleMaps: {} }];
      if (location) {
        toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: location.lat,
              longitude: location.lng
            }
          }
        };
      }
      break;
    case ChatMode.FAST:
    default:
        modelName = 'gemini-2.5-flash-lite-latest'; // Lite for speed
      break;
  }

  const config: any = {};
  if (tools) config.tools = tools;
  if (toolConfig) config.toolConfig = toolConfig;
  if (thinkingConfig) config.thinkingConfig = thinkingConfig;
  
  // Important: remove maxOutputTokens if thinking is enabled to let it think, 
  // but prompt says "Do not set maxOutputTokens" for thinking mode anyway.

  const response = await ai.models.generateContent({
    model: modelName,
    contents: [
        ...history,
        { role: 'user', parts: [{ text: message }] }
    ],
    config
  });

  return response;
};

// IMAGES
export const generateImage = async (prompt: string, size: ImageSize, aspectRatio: ImageAspectRatio) => {
  const ai = getClient();
  // Using Pro for generation as requested for high quality + size control
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: [{ text: prompt }] },
    config: {
      imageConfig: {
        imageSize: size,
        aspectRatio: aspectRatio
      }
    }
  });
  return response;
};

export const editImage = async (prompt: string, base64Image: string, mimeType: string) => {
  const ai = getClient();
  // Using Flash Image (Nano Banana) for editing as requested
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { inlineData: { data: base64Image, mimeType } },
        { text: prompt }
      ]
    }
  });
  return response;
};

// VIDEO (VEO)
export const generateVideo = async (prompt: string, aspectRatio: string, imageBase64?: string, imageMime?: string) => {
  // Ensure Key Selection for Veo
  const aistudio = (window as any).aistudio;
  if (aistudio) {
    const hasKey = await aistudio.hasSelectedApiKey();
    if (!hasKey) {
       await aistudio.openSelectKey();
    }
  }

  // Create NEW client after key selection potentially happened
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const payload: any = {
    model: 'veo-3.1-fast-generate-preview',
    prompt: prompt,
    config: {
      numberOfVideos: 1,
      resolution: '720p', // Fast preview supports 720p usually
      aspectRatio: aspectRatio
    }
  };

  if (imageBase64 && imageMime) {
    payload.image = {
        imageBytes: imageBase64,
        mimeType: imageMime
    };
  }

  let operation = await ai.models.generateVideos(payload);

  // Polling
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  if (operation.response?.generatedVideos?.[0]?.video?.uri) {
     return `${operation.response.generatedVideos[0].video.uri}&key=${process.env.API_KEY}`;
  }
  throw new Error("Video generation failed");
};

// ANALYZE
export const analyzeContent = async (text: string, fileData: string, mimeType: string, isVideo: boolean) => {
  const ai = getClient();
  // Gemini 3 Pro for analysis
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
        parts: [
            { inlineData: { data: fileData, mimeType } },
            { text: text || (isVideo ? "Analyze this video." : "Analyze this image.") }
        ]
    }
  });
  return response.text;
};

// TTS
export const generateSpeech = async (text: string) => {
    const ai = getClient();
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
            },
        },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
}