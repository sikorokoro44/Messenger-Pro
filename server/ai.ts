import { GoogleGenAI, Type } from '@google/genai';

// Free Gemini models tried in order. The router falls through to the next model
// whenever a model is unavailable, rate-limited, or errors out.
export const FREE_AI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

export const FREE_AI_IMAGE_MODELS = [
  'gemini-2.5-flash-image',
  'gemini-2.0-flash-preview-image-generation',
];

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isAiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

async function generateTextWithFallback(
  buildContents: (model: string) => string,
  config?: Record<string, unknown>
): Promise<{ text: string; model: string }> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  let lastError: unknown = null;
  for (const model of FREE_AI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: buildContents(model),
        config,
      });
      return {
        text: (response.text ?? '').trim(),
        model,
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}

export async function runAiTextTask(params: {
  mode: 'chat' | 'draft' | 'rewrite' | 'grammar' | 'translate' | 'summarize' | 'accessibility' | 'detect_language';
  input: string;
  targetLanguage?: string;
  tone?: string;
  contextMessages?: string[];
}): Promise<{ text: string; model: string }> {
  const systemMap: Record<typeof params.mode, string> = {
    chat: 'You are Messenger Pro AI Assistant. Be concise, accurate, and practical for workplace and personal messaging.',
    draft: `Draft a clear, natural message based on the user's intent. Tone: ${params.tone || 'professional'}. Return only the ready-to-send message.`,
    rewrite: `Rewrite the following message to be ${params.tone || 'clear and concise'} while preserving meaning. Return only the rewritten message.`,
    grammar: 'Correct grammar, spelling, and punctuation in the following message without changing its voice. Return only the corrected message.',
    translate: `Translate the following text accurately into ${params.targetLanguage || 'Spanish'}. Return only the translation.`,
    summarize: 'Summarize the following conversation concisely with key decisions and open follow-ups.',
    accessibility: 'Generate a concise, clear screen-reader accessible description of the provided message or media caption.',
    detect_language: 'Detect the language of the following text. Return only the language name.',
  };

  const contextBlock =
    params.contextMessages && params.contextMessages.length > 0
      ? `Recent conversation context:\n${params.contextMessages.join('\n')}\n\nRequest:\n`
      : '';

  return generateTextWithFallback(
    () => `${contextBlock}${params.input}`,
    { systemInstruction: systemMap[params.mode] }
  );
}

export async function generateSmartReplies(messages: string[]): Promise<string[]> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  let lastError: unknown = null;
  for (const model of FREE_AI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Conversation:\n${messages.slice(-6).join('\n')}\n\nProvide 3 short, natural reply options.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '[]').trim()) as unknown;
      return Array.isArray(parsed) ? parsed.slice(0, 3).map(String) : [];
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}

export async function extractTasksFromConversation(messages: string[]): Promise<Array<{ title: string; dueHint: string }>> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  let lastError: unknown = null;
  for (const model of FREE_AI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Extract actionable follow-up tasks from this chat transcript:\n${messages.join('\n')}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                dueHint: { type: Type.STRING },
              },
              required: ['title', 'dueHint'],
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '[]').trim()) as unknown;
      return Array.isArray(parsed) ? (parsed as Array<{ title: string; dueHint: string }>) : [];
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}

export async function analyzeModerationRisk(text: string): Promise<{
  flagged: boolean;
  category: string;
  confidence: number;
  rationale: string;
}> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  let lastError: unknown = null;
  for (const model of FREE_AI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Evaluate this user message for spam, phishing, or abuse:\n"${text}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              flagged: { type: Type.BOOLEAN },
              category: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              rationale: { type: Type.STRING },
            },
            required: ['flagged', 'category', 'confidence', 'rationale'],
          },
        },
      });
      return JSON.parse((response.text ?? '{}').trim()) as {
        flagged: boolean;
        category: string;
        confidence: number;
        rationale: string;
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}

export async function generateAiImage(prompt: string): Promise<{ imageDataUrl: string; model: string }> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  let lastError: unknown = null;
  for (const model of FREE_AI_IMAGE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
        },
      });
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = (part as { inlineData?: { data?: string; mimeType?: string } }).inlineData;
        if (inline?.data) {
          const mime = inline.mimeType || 'image/png';
          return {
            imageDataUrl: `data:${mime};base64,${inline.data}`,
            model,
          };
        }
      }
      throw new Error('No image data returned by model.');
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free image models failed.');
}

export async function runAiWebSearch(query: string): Promise<{ text: string; model: string; sources: string[] }> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  let lastError: unknown = null;
  for (const model of FREE_AI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: query,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      const sources: string[] = [];
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks as Array<{ web?: { uri?: string } }>) {
        if (chunk?.web?.uri) sources.push(chunk.web.uri);
      }
      return {
        text: (response.text ?? '').trim(),
        model,
        sources,
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}


export async function describeImage(imageUrlOrBase64: string): Promise<{ text: string; model: string }> {
  const ai = getAiClient();
  if (!ai) throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  let lastError: unknown = null;
  const dataUrlMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,/i.exec(imageUrlOrBase64);
  const raw = imageUrlOrBase64.includes(',') ? imageUrlOrBase64.split(',')[1] : imageUrlOrBase64;
  const isUrl = /^https?:\/\//i.test(imageUrlOrBase64);
  let mimeType = 'image/jpeg';
  if (dataUrlMatch) mimeType = dataUrlMatch[1];
  else if (!isUrl) {
    const head = raw.slice(0, 16);
    if (head.startsWith('iVBORw0KGgo')) mimeType = 'image/png';
    else if (head.startsWith('/9j/')) mimeType = 'image/jpeg';
    else if (head.startsWith('R0lGOD')) mimeType = 'image/gif';
    else if (head.startsWith('UklGR')) mimeType = 'image/webp';
  }
  for (const model of FREE_AI_MODELS) {
    try {
      const contents = isUrl
        ? [{ role: 'user', parts: [{ text: 'Describe this image in one short sentence for a chat message.' }, { fileData: { fileUri: imageUrlOrBase64 } }] }]
        : [{ role: 'user', parts: [{ inlineData: { mimeType, data: raw } }, { text: 'Describe this image in one short sentence for a chat message.' }] }];
      const response = await ai.models.generateContent({ model, contents });
      return { text: (response.text ?? '').trim(), model };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}

export async function transcribeAudio(base64Data: string, mimeType: string): Promise<{ text: string; model: string }> {
  const ai = getAiClient();
  if (!ai) throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  const raw = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  let lastError: unknown = null;
  for (const model of FREE_AI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType: mimeType || 'audio/webm', data: raw } },
              { text: 'Transcribe this audio accurately. Return only the transcript text.' },
            ],
          },
        ],
      });
      return { text: (response.text ?? '').trim(), model };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All free AI models failed.');
}
