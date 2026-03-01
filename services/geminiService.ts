import { GoogleGenAI, Modality, Type } from "@google/genai";
import { TravelPhoto, GroundingChunk, SceneTiming, SocialMetadata, VideoFormat, StoryArchetype, AppMode } from "../types.ts";

export const analyzePhotos = async (photos: TravelPhoto[], mode: AppMode): Promise<string[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const strategy = mode === AppMode.TRAVEL 
    ? "Focus on identifying specific landmarks, natural wonders, architectural styles, and geographic indicators."
    : "Focus on human emotions, interpersonal relationships, era-specific clothing/objects, and the overall nostalgic vibe.";

  const parts: any[] = [
    { text: `Analyze these photos for a ${mode === AppMode.TRAVEL ? 'Travel Vlog' : 'Life Documentary'}.
    Task: ${strategy}
    Context Metadata: ${JSON.stringify(photos.map(p => ({ id: p.id, meta: p.metadata })))}
    Return a JSON array of concise scene descriptions.` }
  ];

  photos.forEach(photo => {
    parts.push({
      inlineData: { data: photo.base64, mimeType: photo.mimeType }
    });
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  } catch (err: any) {
    if (err.message?.includes('429')) throw new Error("API Limit Reached. Enable billing in AI Studio to increase rate limits.");
    throw new Error("Vision analysis failed.");
  }
};

export const runDocumentaryAgent = async (
  descriptions: string[], 
  photos: TravelPhoto[],
  directive: string,
  archetype: StoryArchetype,
  mode: AppMode
): Promise<{ script: string; citations: GroundingChunk[]; timings: SceneTiming[] }> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `Act as a Professional ${mode === AppMode.TRAVEL ? 'Travel Filmmaker' : 'Heritage Archivist'}.
  Project Type: ${archetype}
  Scenes: ${JSON.stringify(descriptions.map((d, i) => ({ id: photos[i].id, desc: d, meta: photos[i].metadata })))}
  Director's Intent: ${directive}

  Objectives:
  1. ${mode === AppMode.TRAVEL 
      ? "Use Google Search to find travel guide facts, hidden history of locations, and local lore." 
      : "Use Google Search to find historical context for the years detected in photos. What was the culture like then?"}
  2. Write a script (120-140 words). For Travel, be vibrant and informative. For Life, be soulful and timeless.
  3. Output timings for each photo.
  4. Use mood markers like [mood: energetic], [mood: cinematic], or [mood: nostalgic].

  Return JSON: { "script": "...", "timings": [{"photoId": "...", "durationSeconds": 5}, ...] }`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 16000 }
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    const citations = (response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[]) || [];

    return { 
      script: parsed.script, 
      citations, 
      timings: parsed.timings 
    };
  } catch (err: any) {
    throw new Error("Narrative Agent failed.");
  }
};

export const generateSocialMetadata = async (script: string, format: VideoFormat, archetype: StoryArchetype): Promise<SocialMetadata> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const platform = format === VideoFormat.LANDSCAPE ? 'YouTube' : 'TikTok/Reels';
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `Generate viral metadata for: ${archetype}. Script: ${script}. Target: ${platform}`,
    config: { responseMimeType: "application/json" }
  });

  return JSON.parse(response.text || "{}");
};

export const generateVoiceover = async (script: string): Promise<Uint8Array> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const moodMatch = script.match(/\[mood:(.*?)\]/);
  const mood = moodMatch ? moodMatch[1] : 'cinematic';
  const cleanScript = script.replace(/\[mood:.*?\]/g, '');

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: `Tone: ${mood}. Text: ${cleanScript}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("TTS failed.");

  const binaryString = atob(base64Audio);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
};

export const decodePCM = async (data: Uint8Array, ctx: AudioContext): Promise<AudioBuffer> => {
  const dataInt16 = new Int16Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 2));
  const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < dataInt16.length; i++) channelData[i] = dataInt16[i] / 32768.0;
  return buffer;
};