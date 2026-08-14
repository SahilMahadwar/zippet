import { Mastra } from '@mastra/core/mastra';
import { LibSQLStore } from '@mastra/libsql';
import { DuckDBStore } from '@mastra/duckdb';
import { MastraCompositeStore } from '@mastra/core/storage';
import {
  MastraStorageExporter,
  MastraPlatformExporter,
  Observability,
  SensitiveDataFilter,
} from '@mastra/observability';
import { agent } from './agents/agent';
import { enrichmentAgent } from './agents/enrichment-agent';
import { proxyAuth, studioAuth } from './lib/auth';
import { env } from './lib/env';
import {
  collectSavesTool,
  deleteSavesTool,
  exportLibraryTool,
  getSaveTool,
  listCollectionsTool,
  listTagsTool,
  searchLibraryTool,
  setFavoriteTool,
  setStatusTool,
  tagSavesTool,
  untagSavesTool,
} from './tools/library-tools';
import { startScheduleTool, stopScheduleTool } from './tools/schedule-tools';
import { webFetchTool } from './tools/web-fetch-tool';
import { enrichSaveWorkflow } from './workflows/enrich-save';

export const mastra = new Mastra({
  agents: { agent, enrichmentAgent },
  workflows: { enrichSave: enrichSaveWorkflow },
  tools: {
    searchLibraryTool,
    getSaveTool,
    listTagsTool,
    listCollectionsTool,
    tagSavesTool,
    untagSavesTool,
    collectSavesTool,
    setStatusTool,
    setFavoriteTool,
    deleteSavesTool,
    exportLibraryTool,
    startScheduleTool,
    stopScheduleTool,
    webFetchTool,
  },
  server: {
    /**
     * This server sits behind the Cloudflare Worker (`/api/agent/*`), which is
     * what actually authenticates end users via Better Auth. All we verify here
     * is that a request really came from that Worker: it signs a short-lived
     * HS256 JWT carrying the user id as `sub`.
     *
     * `mapUserToResourceId` is the load-bearing part. It sets the memory
     * resource ID from the verified token, and Mastra gives that **precedence
     * over** any `memory.resource` in the request body — so a client cannot
     * read another user's threads by naming their resource ID. Mastra also
     * rejects cross-resource thread access with a 403 on top of that.
     *
     * No CORS config: the browser never talks to this server directly.
     */
    auth: proxyAuth,
  },
  /**
   * Studio (`:4111`) signs in on its own — it cannot obtain a Worker-minted
   * JWT. Mastra routes to this provider on `x-mastra-client-type: studio` and
   * never falls back to `server.auth`, so leaving it unset locks Studio out
   * rather than opening it. See `lib/auth.ts`.
   */
  studio: studioAuth ? { auth: studioAuth } : undefined,
  storage: new MastraCompositeStore({
    id: 'composite-storage',
    /**
     * Holds threads, messages and the snapshots a suspended tool approval
     * resumes from. The local file is a development convenience; `lib/env.ts`
     * refuses to boot in production without a real database behind it, because
     * a lost snapshot turns a delete confirmation into "snapshot not found".
     */
    default: new LibSQLStore({
      id: 'mastra-storage',
      url: env.TURSO_DATABASE_URL ?? 'file:./mastra.db',
      authToken: env.TURSO_AUTH_TOKEN,
    }),
    domains: {
      observability: await new DuckDBStore().getStore('observability'),
    },
  }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: 'mastra',
        exporters: [new MastraStorageExporter(), new MastraPlatformExporter()],
        spanOutputProcessors: [new SensitiveDataFilter()],
      },
    },
  }),
});
