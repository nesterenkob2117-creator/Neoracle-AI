
import { GoogleGenAI } from "@google/genai";
import { PROFILES, NeuralProfile } from "../constants";

const getAiClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates a short, thematic title for a chat session based on the first exchange.
 */
export const generateChatTitle = async (userPrompt: string, aiResponse: string): Promise<string> => {
  const ai = getAiClient();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Initial User Query: "${userPrompt}"\nInitial Assistant Response: "${aiResponse.slice(0, 200)}..."`,
      config: {
        systemInstruction: "You are a high-speed neural summarizer. Create a 2-4 word thematic title for this conversation. Start the title with a single relevant emoji. Output ONLY the title text. No quotes. No extra punctuation.",
        temperature: 0.5,
      }
    });
    return response.text?.trim() || userPrompt.slice(0, 30);
  } catch (error) {
    console.error("Titling Error:", error);
    return userPrompt.slice(0, 30);
  }
};

export const streamResponse = async (
  prompt: string, 
  onChunk: (chunk: string, sources?: { uri: string; title: string }[]) => void,
  history: { role: 'user' | 'assistant', content: string }[] = [],
  profile: NeuralProfile = 'neoracle',
  image?: { data: string; mimeType: string }
) => {
  const ai = getAiClient();
  const now = new Date();
  
  const timeContext = `Current Time: ${now.toLocaleTimeString()} | Date: ${now.toLocaleDateString()} | Day: ${now.toLocaleDateString('en-US', { weekday: 'long' })}.`;
  const baseInstruction = PROFILES[profile].instruction;
  const systemInstruction = `${baseInstruction}\n\n${timeContext}\n\nAlways provide accurate grounding for your claims by using Google Search when you are uncertain or need up-to-date information. If you use search, your groundingMetadata will contain the URLs.`;

  try {
    const modelName = 'gemini-3-flash-preview';
    
    // Construct parts for the current message
    const currentParts: any[] = [{ text: prompt }];
    if (image) {
      currentParts.push({
        inlineData: {
          data: image.data,
          mimeType: image.mimeType
        }
      });
    }

    const responseStream = await ai.models.generateContentStream({
      model: modelName,
      contents: [
        ...history.map(h => ({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: h.content }]
        })),
        { role: 'user', parts: currentParts }
      ],
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
        tools: [{ googleSearch: {} }]
      }
    });

    let fullText = "";
    let capturedSources: { uri: string; title: string }[] = [];

    for await (const chunk of responseStream) {
      const text = chunk.text;
      
      // Extract grounding metadata from this chunk if it exists
      const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks) {
        groundingChunks.forEach((c: any) => {
          if (c.web && c.web.uri) {
            const newSource = { uri: c.web.uri, title: c.web.title || c.web.uri };
            // Avoid duplicates
            if (!capturedSources.some(s => s.uri === newSource.uri)) {
              capturedSources.push(newSource);
            }
          }
        });
      }

      if (text || capturedSources.length > 0) {
        fullText += (text || "");
        onChunk(text || "", capturedSources.length > 0 ? [...capturedSources] : undefined);
      }
    }
    return fullText;
  } catch (error: any) {
    console.error("Neural Core Error:", error);
    onChunk("\n\n[System Notification: Neural link interrupted. Re-sync recommended.]");
    return "";
  }
};
