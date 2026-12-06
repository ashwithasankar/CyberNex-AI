
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';

import { analyzeWithGemini } from '../../services/ai/gemini.service.js';
import {
  textAnalysisPrompt,
  imageAnalysisPrompt,
} from '../../services/analysis/prompts.js';
import { analyzeUrl } from '../../services/analysis/url-analysis.js';
import { assessRisk } from '../../services/analysis/risk.js';
import { extractEntities } from '../../services/extraction/entities.js';

const router = Router();

const requestSchema = z.object({
  inputType: z.enum(['text', 'email', 'url']),
  content: z.string().trim().min(1).max(20000),
  language: z.enum(['en', 'ta']).default('en'),
});

const allowed = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = file.originalname.toLowerCase().split('.').pop();

    const valid =
      allowed.has(file.mimetype) &&
      (
        file.mimetype === 'image/jpeg'
          ? ['jpg', 'jpeg'].includes(ext)
          : file.mimetype === 'image/png'
            ? ext === 'png'
            : ext === 'webp'
      );

    cb(
      valid
        ? null
        : new Error(
          'Upload must be a matching JPG, JPEG, PNG, or WEBP image.'
        ),
      valid
    );
  },
});

function finalize({ inputType, ai, source, urlResult }) {
  const entities = extractEntities(source);

  const entityValues = new Set(
    Object.values(entities).flat()
  );

  const relationships = (ai.relationships ?? []).filter(
    (r) =>
      entityValues.has(r.source) &&
      entityValues.has(r.target) &&
      r.source !== r.target &&
      r.evidence &&
      source.includes(r.evidence)
  );

  const findings = ai.redFlags.map((item) => ({
    ...item,
    source: 'AI',
  }));

  const urlFlags = (urlResult?.indicators ?? []).map((item) => ({
    title: item.label,
    description: item.label,
    severity: item.severity,
    evidence: urlResult.hostname ?? '',
    source: 'HEURISTIC',
    code: item.code,
  }));

  const risk = assessRisk(
    findings,
    urlResult?.indicators ?? []
  );

  return {
    success: true,
    data: {
      investigationId: randomUUID(),
      inputType,
      analysisDate: new Date().toISOString(),
      ...risk,
      summary: ai.summary,
      entities,
      redFlags: [...findings, ...urlFlags],
      manipulationTechniques: ai.manipulationTechniques,
      evidence: findings
        .filter((f) => f.evidence)
        .map((f) => ({
          type: 'AI_EXCERPT',
          value: f.evidence,
        })),
      relationships,
      recommendations: ai.recommendations,
      language: ai.language,
      limitations: [
        ...(urlResult ? [urlResult.note] : []),
        'AI analysis may be incomplete. Verify important claims independently.',
      ],
    },
  };
}

// Text, email and URL analysis
router.post('/analyze', async (req, res, next) => {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message:
          'Provide inputType (text, email, or url), content (1–20000 characters), and optional language (en or ta).',
        details: parsed.error.issues.map(({ path, message }) => ({
          path: path.join('.'),
          message,
        })),
      },
    });
  }

  try {
    const { inputType, content, language } = parsed.data;

    const urlResult =
      inputType === 'url'
        ? analyzeUrl(content)
        : undefined;

    const ai = await analyzeWithGemini({
      prompt: textAnalysisPrompt(language),
      content:
        inputType === 'url'
          ? `Submitted URL: ${content}\nHeuristic URL analysis: ${JSON.stringify(urlResult)}`
          : content,
    });

    const result = finalize({
      inputType,
      ai,
      source: content,
      urlResult,
    });

    return res.json(result);
  } catch (error) {
    console.error('[GEMINI TEXT ANALYSIS ERROR]', error);
    return next(error);
  }
});

// Screenshot analysis
router.post(
  '/analyze-image',
  upload.single('image'),
  async (req, res, next) => {
    const language = req.body.language ?? 'en';

    if (!['en', 'ta'].includes(language)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'language must be en or ta.',
        },
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Upload an image using the image field.',
        },
      });
    }

    try {
      const ai = await analyzeWithGemini({
        prompt: imageAnalysisPrompt(language),
        content:
          'Extract visible text when legible, then analyze suspicious context.',
        image: {
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
        },
      });

      const source = ai.extractedText ?? '';

      const result = finalize({
        inputType: 'screenshot',
        ai,
        source,
      });

      result.data.extractedText = source;

      return res.json(result);
    } catch (error) {
      console.error('[GEMINI IMAGE ANALYSIS ERROR]', error);
      return next(error);
    } finally {
      req.file.buffer.fill(0);
    }
  }
);

// Upload error handling
export const uploadErrorHandler = (
  error,
  _req,
  res,
  next
) => {
  if (error instanceof multer.MulterError) {
    return res.status(
      error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    ).json({
      success: false,
      error: {
        code: error.code,
        message:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Image must be 5 MB or smaller.'
            : 'Invalid upload.',
      },
    });
  }

  if (error.message?.startsWith('Upload must')) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_FILE_TYPE',
        message: error.message,
      },
    });
  }

  return next(error);
};

export default router;