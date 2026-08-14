import { EXPORT_FORMATS } from "@/db/schema/export-artifact";
import type { TokenScope } from "@/db/schema/personal-token";
import { SAVE_STATUSES, SOURCE_TYPES } from "@/db/schema/save";
import { appRouter } from "@/routers";
import { call } from "@orpc/server";
import z from "zod";
import type { Context } from "../context";

const MAX_RESULTS = 25;

export type Tool = {
  description: string;
  scope: TokenScope;
  input: z.ZodType;
  run: (input: unknown, options: { context: Context }) => Promise<unknown>;
};

/**
 * Keeps each tool's own input type through the map, which a shared annotation
 * would flatten away. Validation moves inside `run` so a caller dispatching by
 * name never has to reconcile one tool's arguments with another's.
 */
function tool<TInput extends z.ZodType>(spec: {
  description: string;
  scope: TokenScope;
  input: TInput;
  run: (
    input: z.output<TInput>,
    options: { context: Context },
  ) => Promise<unknown>;
}): Tool {
  return {
    description: spec.description,
    scope: spec.scope,
    input: spec.input,
    run: (input, options) => spec.run(spec.input.parse(input), options),
  };
}

const saveIds = z
  .array(z.string())
  .min(1)
  .describe("Save ids, as returned by search_library.");

const filters = {
  sourceTypes: z.array(z.enum(SOURCE_TYPES)).optional(),
  status: z.enum(SAVE_STATUSES).optional(),
  favoritesOnly: z.boolean().optional(),
  tagIds: z.array(z.string()).optional(),
  collectionIds: z.array(z.string()).optional(),
  neverOpened: z.boolean().optional(),
};

// A library row is far larger than a model needs to decide what to act on, and
// a tool result is spent context. This is the identifying subset plus what a
// person would read off the card.
function digest(row: {
  id: string;
  title: string;
  canonicalUrl: string;
  sourceType: string;
  status: string;
  isFavorite: boolean;
  summary: string | null;
  savedAt: Date;
  tags: { name: string }[];
  collections: { name: string }[];
}) {
  return {
    id: row.id,
    title: row.title,
    url: row.canonicalUrl,
    source: row.sourceType,
    status: row.status,
    isFavorite: row.isFavorite,
    summary: row.summary,
    tags: row.tags.map((tag) => tag.name),
    collections: row.collections.map((entry) => entry.name),
    savedAt: row.savedAt,
  };
}

export const TOOLS: Record<string, Tool> = {
  search_library: tool({
    description:
      "Search the user's saved library by meaning. A query need not share words with the title. Returns save ids to act on.",
    scope: "read",
    input: z.object({
      query: z.string().optional(),
      limit: z.number().int().min(1).max(MAX_RESULTS).default(10),
      ...filters,
    }),
    run: async ({ query, limit, ...filter }, options) => {
      const page = query?.trim()
        ? await call(
            appRouter.save.search,
            { ...filter, q: query, limit },
            options,
          )
        : await call(appRouter.save.list, { ...filter, limit }, options);

      return { saves: page.items.map(digest), total: page.total };
    },
  }),

  get_save: tool({
    description:
      "Read one save in full, including its extracted text where Moss has it.",
    scope: "read",
    input: z.object({ saveId: z.string() }),
    run: async ({ saveId }, options) => {
      const [row, content] = await Promise.all([
        call(appRouter.save.get, { id: saveId }, options),
        call(appRouter.save.content, { id: saveId }, options).catch(() => ({
          text: null,
        })),
      ]);

      return { save: digest(row), text: content.text };
    },
  }),

  list_tags: tool({
    description: "List the user's tags with how many saves carry each.",
    scope: "read",
    input: z.object({ query: z.string().optional() }),
    run: async ({ query }, options) => {
      const { items } = await call(appRouter.tag.list, { q: query }, options);
      return {
        tags: items.map((tag) => ({
          id: tag.id,
          name: tag.name,
          count: tag.count,
        })),
      };
    },
  }),

  list_collections: tool({
    description: "List the user's collections with how many saves are in each.",
    scope: "read",
    input: z.object({ query: z.string().optional() }),
    run: async ({ query }, options) => {
      const { items } = await call(
        appRouter.collection.list,
        { q: query },
        options,
      );
      return {
        collections: items.map((entry) => ({
          id: entry.id,
          name: entry.name,
          count: entry.count,
        })),
      };
    },
  }),

  export_library: tool({
    description:
      "Export the library, or a filtered part of it, to a file. Returns a link to download it; the file is not returned inline.",
    scope: "read",
    input: z.object({
      format: z.enum(EXPORT_FORMATS),
      saveIds: z.array(z.string()).optional(),
      ...filters,
    }),
    run: async ({ format, saveIds: ids, ...filter }, options) => {
      const result = await call(
        appRouter.export.create,
        { ...filter, format, saveIds: ids },
        options,
      );

      return {
        url: result.url,
        filename: result.filename,
        saveCount: result.saveCount,
        byteSize: result.byteSize,
        truncated: result.truncated,
        expiresAt: result.expiresAt,
      };
    },
  }),

  tag_saves: tool({
    description: "Add tags to saves, creating any tag that does not exist yet.",
    scope: "write",
    input: z.object({ saveIds, tags: z.array(z.string()).min(1) }),
    run: async ({ saveIds: ids, tags }, options) => {
      const result = await call(
        appRouter.tag.assign,
        { saveIds: ids, names: tags },
        options,
      );
      return { updated: result.updated };
    },
  }),

  untag_saves: tool({
    description: "Remove tags from saves.",
    scope: "write",
    input: z.object({ saveIds, tagIds: z.array(z.string()).min(1) }),
    run: (input, options) =>
      call(
        appRouter.tag.unassign,
        { saveIds: input.saveIds, tagIds: input.tagIds },
        options,
      ),
  }),

  add_to_collection: tool({
    description:
      "Put saves into a collection, by id or by name. A name that does not exist is created.",
    scope: "write",
    input: z
      .object({
        saveIds,
        collectionId: z.string().optional(),
        collectionName: z.string().optional(),
      })
      .refine((value) => value.collectionId || value.collectionName, {
        message: "Provide collectionId or collectionName",
      }),
    run: async (input, options) => {
      const id =
        input.collectionId ??
        (
          await call(
            appRouter.collection.create,
            { name: input.collectionName as string },
            options,
          )
        ).id;

      const result = await call(
        appRouter.collection.assign,
        { saveIds: input.saveIds, collectionIds: [id] },
        options,
      );
      return { updated: result.updated, collectionId: id };
    },
  }),

  set_status: tool({
    description:
      "Move saves to inbox, the to-read queue, or the archive. Archiving is the reversible way to clear something away.",
    scope: "write",
    input: z.object({ saveIds, status: z.enum(SAVE_STATUSES) }),
    run: (input, options) =>
      call(
        appRouter.save.bulkUpdate,
        { ids: input.saveIds, status: input.status },
        options,
      ),
  }),

  set_favorite: tool({
    description: "Star or unstar saves.",
    scope: "write",
    input: z.object({ saveIds, isFavorite: z.boolean() }),
    run: (input, options) =>
      call(
        appRouter.save.bulkUpdate,
        { ids: input.saveIds, isFavorite: input.isFavorite },
        options,
      ),
  }),
};

export function toolFor(name: string, scope: TokenScope) {
  const tool = TOOLS[name];
  if (!tool) return null;
  return scope === "write" || tool.scope === "read" ? tool : null;
}

export function describeTools(scope: TokenScope) {
  return Object.entries(TOOLS)
    .filter(([, tool]) => scope === "write" || tool.scope === "read")
    .map(([name, tool]) => ({
      name,
      description: tool.description,
      inputSchema: z.toJSONSchema(tool.input, { io: "input" }),
    }));
}
