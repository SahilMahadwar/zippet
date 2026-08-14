import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { callLibrary, libraryContextSchema } from '../lib/library';

const SOURCE_TYPES = ['linkedin', 'x', 'youtube', 'reddit', 'github', 'article'] as const;
const STATUSES = ['inbox', 'to_read', 'archived'] as const;

/** Keeps a tool result small enough to reason over; the model asks for a
 * narrower filter rather than a bigger page. */
const MAX_RESULTS = 25;

const filterShape = {
  sourceTypes: z.array(z.enum(SOURCE_TYPES)).optional(),
  status: z.enum(STATUSES).optional(),
  favoritesOnly: z.boolean().optional(),
  tagIds: z.array(z.string()).optional(),
  collectionIds: z.array(z.string()).optional(),
  savedBefore: z
    .number()
    .int()
    .optional()
    .describe('Epoch milliseconds. Only saves stored before this moment.'),
  savedAfter: z.number().int().optional().describe('Epoch milliseconds.'),
  neverOpened: z
    .boolean()
    .optional()
    .describe('Only saves the user has never opened in the reader.'),
};

const saveSummary = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  sourceType: z.string(),
  status: z.string(),
  isFavorite: z.boolean(),
  summary: z.string().nullable(),
  tags: z.array(z.string()),
  collections: z.array(z.string()),
  savedAt: z.string(),
});

type SaveRow = {
  id: string;
  title: string;
  canonicalUrl: string;
  sourceType: string;
  status: string;
  isFavorite: boolean;
  summary: string | null;
  savedAt: string;
  tags: { name: string }[];
  collections: { name: string }[];
};

function toSummary(row: SaveRow) {
  return {
    id: row.id,
    title: row.title,
    url: row.canonicalUrl,
    sourceType: row.sourceType,
    status: row.status,
    isFavorite: row.isFavorite,
    summary: row.summary,
    tags: row.tags.map((tag) => tag.name),
    collections: row.collections.map((item) => item.name),
    savedAt: row.savedAt,
  };
}

export const searchLibraryTool = createTool({
  id: 'search_library',
  description:
    "Search the user's saved library by meaning, not just keywords. Use this before any action that needs to know which saves are involved. Filters can be combined; omit the query to browse by filters alone.",
  inputSchema: z.object({
    query: z
      .string()
      .optional()
      .describe('What the saves are about. Omit to list by filters only.'),
    limit: z.number().int().min(1).max(MAX_RESULTS).default(10),
    ...filterShape,
  }),
  outputSchema: z.object({
    saves: z.array(saveSummary),
    total: z.number(),
  }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ query, limit, ...filters }, context) => {
    const trimmed = query?.trim();

    if (trimmed) {
      const page = await callLibrary<{ items: SaveRow[]; total: number }>(
        context,
        'save.search',
        { ...filters, q: trimmed, limit },
      );
      return { saves: page.items.map(toSummary), total: page.total };
    }

    const page = await callLibrary<{ items: SaveRow[]; total: number }>(
      context,
      'save.list',
      { ...filters, limit },
    );
    return { saves: page.items.map(toSummary), total: page.total };
  },
});

export const getSaveTool = createTool({
  id: 'get_save',
  description:
    'Read one save in full, including its readable text when there is any. Use it when the summary in a search result is not enough to answer.',
  inputSchema: z.object({ saveId: z.string() }),
  outputSchema: z.object({
    save: saveSummary,
    text: z.string().nullable(),
  }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveId }, context) => {
    const [save, content] = await Promise.all([
      callLibrary<SaveRow>(context, 'save.get', { id: saveId }),
      callLibrary<{ text: string | null }>(context, 'save.content', {
        id: saveId,
      }).catch(() => ({ text: null })),
    ]);

    return { save: toSummary(save), text: content.text };
  },
});

export const tagSavesTool = createTool({
  id: 'tag_saves',
  description:
    'Add tags to saves. Tags that do not exist yet are created. Reuse an existing tag name where one fits rather than inventing a near-duplicate.',
  inputSchema: z.object({
    saveIds: z.array(z.string()).min(1),
    tags: z.array(z.string().min(1)).min(1),
  }),
  outputSchema: z.object({ updated: z.number() }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveIds, tags }, context) =>
    callLibrary(context, 'tag.assign', { saveIds, names: tags }),
});

export const untagSavesTool = createTool({
  id: 'untag_saves',
  description: 'Remove tags from saves. Takes tag ids, which search results carry.',
  inputSchema: z.object({
    saveIds: z.array(z.string()).min(1),
    tagIds: z.array(z.string()).min(1),
  }),
  outputSchema: z.object({ updated: z.number() }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveIds, tagIds }, context) =>
    callLibrary(context, 'tag.unassign', { saveIds, tagIds }),
});

export const listTagsTool = createTool({
  id: 'list_tags',
  description:
    "The user's existing tags with how many saves carry each. Check here before inventing a tag name.",
  inputSchema: z.object({ query: z.string().optional() }),
  outputSchema: z.object({
    tags: z.array(z.object({ id: z.string(), name: z.string(), count: z.number() })),
  }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ query }, context) => {
    const result = await callLibrary<{
      items: { id: string; name: string; count: number }[];
    }>(context, 'tag.list', { q: query });
    return {
      tags: result.items.map(({ id, name, count }) => ({ id, name, count })),
    };
  },
});

export const listCollectionsTool = createTool({
  id: 'list_collections',
  description: "The user's collections with how many saves each holds.",
  inputSchema: z.object({ query: z.string().optional() }),
  outputSchema: z.object({
    collections: z.array(
      z.object({ id: z.string(), name: z.string(), count: z.number() }),
    ),
  }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ query }, context) => {
    const result = await callLibrary<{
      items: { id: string; name: string; count: number }[];
    }>(context, 'collection.list', { q: query });
    return {
      collections: result.items.map(({ id, name, count }) => ({ id, name, count })),
    };
  },
});

export const collectSavesTool = createTool({
  id: 'add_to_collection',
  description:
    'Put saves into a collection. Pass an existing collection id, or a name to create one.',
  inputSchema: z
    .object({
      saveIds: z.array(z.string()).min(1),
      collectionId: z.string().optional(),
      collectionName: z.string().min(1).optional(),
    })
    .refine((value) => value.collectionId || value.collectionName, {
      message: 'Provide either collectionId or collectionName',
    }),
  outputSchema: z.object({ updated: z.number(), collectionId: z.string() }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveIds, collectionId, collectionName }, context) => {
    let target = collectionId;

    if (!target) {
      const created = await callLibrary<{ id: string }>(
        context,
        'collection.create',
        { name: collectionName },
      );
      target = created.id;
    }

    const result = await callLibrary<{ updated: number }>(
      context,
      'collection.assign',
      { saveIds, collectionIds: [target] },
    );
    return { updated: result.updated, collectionId: target };
  },
});

export const setStatusTool = createTool({
  id: 'set_status',
  description:
    'Move saves between inbox, the to-read queue, and the archive. Archiving hides a save from the default views without deleting it — prefer it to deleting.',
  inputSchema: z.object({
    saveIds: z.array(z.string()).min(1),
    status: z.enum(STATUSES),
  }),
  outputSchema: z.object({ updated: z.number() }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveIds, status }, context) =>
    callLibrary(context, 'save.bulkUpdate', { ids: saveIds, status }),
});

export const setFavoriteTool = createTool({
  id: 'set_favorite',
  description: 'Star or unstar saves.',
  inputSchema: z.object({
    saveIds: z.array(z.string()).min(1),
    isFavorite: z.boolean(),
  }),
  outputSchema: z.object({ updated: z.number() }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveIds, isFavorite }, context) =>
    callLibrary(context, 'save.bulkUpdate', { ids: saveIds, isFavorite }),
});

const EXPORT_FORMATS = [
  'json',
  'csv',
  'markdown',
  'html',
  'obsidian',
  'notion',
  'readwise',
] as const;

export const exportLibraryTool = createTool({
  id: 'export_library',
  description:
    "Export the user's library, or a filtered part of it, to a file they can download. Use obsidian or notion when they name that app, and markdown, csv, json or html when they want a plain file. Returns a link — the file itself never comes back through this tool.",
  inputSchema: z.object({
    format: z.enum(EXPORT_FORMATS),
    saveIds: z
      .array(z.string())
      .optional()
      .describe('Export exactly these saves. Omit to use the filters instead.'),
    ...filterShape,
  }),
  outputSchema: z.object({
    url: z.string(),
    filename: z.string(),
    saveCount: z.number(),
    byteSize: z.number(),
    truncated: z.boolean(),
    expiresAt: z.string(),
  }),
  requestContextSchema: libraryContextSchema,
  execute: async ({ format, saveIds, ...filters }, context) => {
    const result = await callLibrary<{
      url: string;
      filename: string;
      saveCount: number;
      byteSize: number;
      truncated: boolean;
      expiresAt: string;
    }>(context, 'export.create', { ...filters, format, saveIds });

    return {
      url: result.url,
      filename: result.filename,
      saveCount: result.saveCount,
      byteSize: result.byteSize,
      truncated: result.truncated,
      expiresAt: result.expiresAt,
    };
  },
});

/**
 * The destructive one. `requireApproval` pauses the call before `execute` runs
 * and surfaces the arguments to the user, so a delete cannot happen without
 * someone seeing the exact set first.
 *
 * Deliberately not built on `suspend()`: the agent enables
 * `autoResumeSuspendedTools`, which resumes a suspended tool from the user's
 * next message — a confirmation that answers itself is not a confirmation.
 */
export const deleteSavesTool = createTool({
  id: 'delete_saves',
  description:
    'Permanently delete saves. This cannot be undone. Always search first and state exactly how many saves will go, and which, before calling this.',
  inputSchema: z.object({
    saveIds: z.array(z.string()).min(1),
    reason: z
      .string()
      .describe('What the user asked for, in their terms, for the confirmation.'),
  }),
  outputSchema: z.object({ deleted: z.number() }),
  requireApproval: true,
  requestContextSchema: libraryContextSchema,
  execute: async ({ saveIds }, context) =>
    callLibrary(context, 'save.bulkRemove', { ids: saveIds }),
});
