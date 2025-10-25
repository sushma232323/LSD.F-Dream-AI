import { GoogleGenAI, GenerateContentResponse, Type, GroundingChunk, Modality } from "@google/genai";

// Base64 encoding function
const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
});

// --- Text and Grounding Services ---

export const generateText = async (prompt: string): Promise<GenerateContentResponse> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    return await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
};

export const generateGroundedSearch = async (prompt: string): Promise<GenerateContentResponse> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    return await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            tools: [{ googleSearch: {} }],
        },
    });
};

export const generateGroundedMaps = async (prompt: string, location: { latitude: number; longitude: number }): Promise<GenerateContentResponse> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    return await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            tools: [{ googleMaps: {} }],
            toolConfig: {
                retrievalConfig: {
                    latLng: location,
                }
            }
        },
    });
};

// --- Image Generation Service ---

export const generateImage = async (prompt: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: '1:1',
        },
    });
    const base64ImageBytes = response.generatedImages[0].image.imageBytes;
    return `data:image/jpeg;base64,${base64ImageBytes}`;
};

// --- Video Generation Service ---

export const generateVideo = async (prompt: string, imageFile: File | null, aspectRatio: '16:9' | '9:16') => {
    // A new instance is created here to ensure the latest API key is used after selection
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    let imagePayload = undefined;
    if (imageFile) {
        const base64Data = await toBase64(imageFile);
        imagePayload = {
            imageBytes: base64Data,
            mimeType: imageFile.type,
        };
    }

    const operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt,
        image: imagePayload,
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio,
        }
    });

    return operation;
};

export const pollVideoOperation = async (operation: any) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    return await ai.operations.getVideosOperation({ operation: operation });
}

// --- Audio Services ---

export const generateSpeech = async (text: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        // FIX: Use Modality.AUDIO enum instead of string literal 'AUDIO' as per API guidelines.
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
        },
      },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
};

export const transcribeAudio = async (audioFile: File): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    const audioBase64 = await toBase64(audioFile);
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { text: "Please transcribe the following audio:" },
                { inlineData: { mimeType: audioFile.type, data: audioBase64 } }
            ]
        }
    });
    return response.text;
}