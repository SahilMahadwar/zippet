import type { ExportData } from "./rows";

export function toJson(data: ExportData) {
  return JSON.stringify(
    {
      exportedAt: data.exportedAt.toISOString(),
      truncated: data.truncated,
      owner: data.owner,
      saves: data.rows.map((row) => ({
        id: row.id,
        url: row.url,
        canonicalUrl: row.canonicalUrl,
        sourceType: row.sourceType,
        title: row.title,
        author: row.author,
        previewText: row.previewText,
        previewImageUrl: row.previewImageUrl,
        sourceData: row.sourceData,
        summary: row.summary,
        content: row.content,
        enrichmentStatus: row.enrichmentStatus,
        enrichedAt: row.enrichedAt,
        status: row.status,
        isFavorite: row.isFavorite,
        folder: row.folderPath,
        tags: row.tags,
        collections: row.collections,
        savedAt: row.savedAt,
        updatedAt: row.updatedAt,
        lastOpenedAt: row.lastOpenedAt,
      })),
      tags: data.tags.map((row) => ({
        name: row.name,
        slug: row.slug,
        createdAt: row.createdAt,
      })),
      collections: data.collections.map((row) => ({
        name: row.name,
        slug: row.slug,
        description: row.description,
        origin: row.origin,
        createdAt: row.createdAt,
      })),
      folders: data.folders.map((row) => ({
        id: row.id,
        parentId: row.parentId,
        name: row.name,
        createdAt: row.createdAt,
      })),
    },
    null,
    2,
  );
}
