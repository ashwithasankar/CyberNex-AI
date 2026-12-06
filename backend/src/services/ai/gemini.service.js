import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../../config/env.js';

const findingSchema = z.object({
  title: z.string().max(160), description: z.string().max(1000),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  evidence: z.string().max(1000).default(''),
});
const responseSchema = z.object({
  summary: z.string().max(2000), redFlags: z.array(findingSchema).max(20).default([]),
  manipulationTechniques: z.array(z.string().max(160)).max(20).default([]),
  recommendations: z.array(z.string().max(500)).max(12).default([]),
  extractedText: z.string().max(15000).optional(), language: z.enum(['en', 'ta']).default('en'),
  relationships: z.array(z.object({ source: z.string().max(500), target: z.string().max(500), label: z.string().max(160), evidence: z.string().min(1).max(1000) })).max(30).default([]),
});

let client;
function getClient() {
  if (!env.GEMINI_API_KEY) throw Object.assign(new Error('Gemini is not configured.'), { code: 'AI_NOT_CONFIGURED' });
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { timeout: env.GEMINI_TIMEOUT_MS } });
  return client;
}

export async function analyzeWithGemini({ prompt, content, image }) {
  const parts = [{ text: prompt + content }];
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.buffer.toString('base64') } });
  const result = await getClient().models.generateContent({
    model: env.GEMINI_MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      responseMimeType: 'application/json', responseSchema: {
        type: 'OBJECT', properties: {
          summary: { type: 'STRING' }, extractedText: { type: 'STRING' }, language: { type: 'STRING', enum: ['en', 'ta'] },
          redFlags: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, description: { type: 'STRING' }, severity: { type: 'STRING', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] }, evidence: { type: 'STRING' } }, required: ['title', 'description', 'severity', 'evidence'] } },
          manipulationTechniques: { type: 'ARRAY', items: { type: 'STRING' } }, recommendations: { type: 'ARRAY', items: { type: 'STRING' } },
          relationships: { type: 'ARRAY', items: { type: 'OBJECT', properties: { source: { type: 'STRING' }, target: { type: 'STRING' }, label: { type: 'STRING' }, evidence: { type: 'STRING' } }, required: ['source', 'target', 'label', 'evidence'] } },
        }, required: ['summary', 'redFlags', 'manipulationTechniques', 'recommendations', 'language'],
      }
    },
  });
  const text = result.text;
  if (!text) throw Object.assign(new Error('AI returned an empty response.'), { code: 'AI_INVALID_RESPONSE' });
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw Object.assign(new Error('AI returned malformed JSON.'), { code: 'AI_INVALID_RESPONSE' }); }
  const validated = responseSchema.safeParse(parsed);
  if (!validated.success) throw Object.assign(new Error('AI response did not match the expected structure.'), { code: 'AI_INVALID_RESPONSE' });
  return validated.data;
}
