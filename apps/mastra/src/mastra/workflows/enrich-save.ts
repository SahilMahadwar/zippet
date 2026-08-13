import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

import { enrichmentAgent } from '../agents/enrichment-agent';

const inputSchema = z.object({
  title: z.string(),
  url: z.string(),
  sourceType: z.string(),
  author: z.string().optional(),
  /** Whatever could actually be read: page text, a README, a post body, or just metadata. */
  content: z.string(),
  existingTags: z.array(z.string()).default([]),
  existingCollections: z.array(z.string()).default([]),
  maxTags: z.number().int().default(5),
  maxCollections: z.number().int().default(2),
});

const outputSchema = z.object({
  summary: z.string(),
  keyInsight: z.string().optional(),
  bestFor: z.string().optional(),
  recommendation: z.string().optional(),
  tags: z.array(z.string()),
  collections: z.array(
    z.object({ name: z.string(), description: z.string().optional() }),
  ),
});

const describeSave = createStep({
  id: 'describe-save',
  inputSchema,
  outputSchema,
  execute: async ({ inputData }) => {
    const existingTags = inputData.existingTags.length
      ? inputData.existingTags.join(', ')
      : '(none yet)';
    const existingCollections = inputData.existingCollections.length
      ? inputData.existingCollections.join(', ')
      : '(none yet)';

    const prompt = `Source: ${inputData.sourceType}
Title: ${inputData.title}
${inputData.author ? `Author: ${inputData.author}\n` : ''}URL: ${inputData.url}

Tags already in this library: ${existingTags}
Collections already in this library: ${existingCollections}

Give at most ${inputData.maxTags} tags and at most ${inputData.maxCollections} collections.

--- CONTENT ---
${inputData.content}`;

    // Native structured output rather than asking for JSON in the prompt: the
    // prompt-injected form comes back wrapped in a markdown fence often enough
    // to need unwrapping. The enrichment agent is deliberately tool-less, which
    // keeps this path available on providers that refuse tools alongside a
    // response schema.
    const response = await enrichmentAgent.generate(prompt, {
      structuredOutput: { schema: outputSchema },
    });

    const result = await response.object;

    return {
      ...result,
      tags: result.tags.slice(0, inputData.maxTags),
      collections: result.collections.slice(0, inputData.maxCollections),
    };
  },
});

export const enrichSaveWorkflow = createWorkflow({
  id: 'enrich-save',
  description:
    'Summarizes one saved item and proposes topic tags and collections for it.',
  inputSchema,
  outputSchema,
})
  .then(describeSave)
  .commit();
