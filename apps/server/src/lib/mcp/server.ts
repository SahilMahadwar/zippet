import type { TokenScope } from "@/db/schema/personal-token";
import type { Context } from "../context";
import { describeTools, toolFor } from "./tools";

export const SERVER_NAME = "moss";
export const SERVER_VERSION = "1.0.0";

// What this server implements. A client asking for something else is answered
// with this rather than refused — the spec has the server name the version it
// will actually speak.
const PROTOCOL_VERSION = "2025-06-18";
const SUPPORTED_VERSIONS = new Set([
  PROTOCOL_VERSION,
  "2025-03-26",
  "2024-11-05",
]);

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

type Id = string | number | null;

type Request = {
  jsonrpc?: string;
  id?: Id;
  method?: string;
  params?: Record<string, unknown>;
};

function result(id: Id, value: unknown) {
  return { jsonrpc: "2.0", id, result: value };
}

function failure(id: Id, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

async function handleOne(
  request: Request,
  scope: TokenScope,
  context: Context,
) {
  const id = request.id ?? null;
  const method = request.method;

  if (request.jsonrpc !== "2.0" || !method) {
    return failure(id, INVALID_REQUEST, "Not a JSON-RPC 2.0 request");
  }

  switch (method) {
    case "initialize": {
      const asked = request.params?.protocolVersion;
      return result(id, {
        protocolVersion:
          typeof asked === "string" && SUPPORTED_VERSIONS.has(asked)
            ? asked
            : PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        instructions:
          "Moss is the user's save-later library. Search it before answering anything about what they saved, and act on the ids search returns rather than inventing them.",
      });
    }

    case "ping":
      return result(id, {});

    case "tools/list":
      return result(id, { tools: describeTools(scope) });

    case "tools/call": {
      const name = request.params?.name;
      if (typeof name !== "string") {
        return failure(id, INVALID_PARAMS, "Missing tool name");
      }

      const tool = toolFor(name, scope);
      if (!tool) {
        // A write tool under a read-only token is reported as unknown, the same
        // as a misspelling: it is not in the list this token was given, and
        // naming it would only tell a caller what to go looking for.
        return failure(id, METHOD_NOT_FOUND, `Unknown tool: ${name}`);
      }

      const parsed = tool.input.safeParse(request.params?.arguments ?? {});
      if (!parsed.success) {
        return failure(id, INVALID_PARAMS, parsed.error.message);
      }

      try {
        const value = await tool.run(parsed.data, { context });
        return result(id, {
          content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
          structuredContent: value,
        });
      } catch (error) {
        // A tool that fails is a result the model should see and can react to,
        // not a broken transport.
        console.error("[mcp]", name, error);
        return result(id, {
          content: [{ type: "text", text: message(error) }],
          isError: true,
        });
      }
    }

    default:
      return failure(id, METHOD_NOT_FOUND, `Unknown method: ${method}`);
  }
}

export type McpReply =
  | { status: 200 | 400 | 500; body: unknown }
  | { status: 202 };

export async function handleMcp(
  payload: unknown,
  scope: TokenScope,
  context: Context,
): Promise<McpReply> {
  if (payload === null || typeof payload !== "object") {
    return { status: 400, body: failure(null, PARSE_ERROR, "Malformed body") };
  }

  const batch = Array.isArray(payload) ? payload : [payload];

  // Notifications carry no id and get no reply — an "accepted, nothing to say"
  // response, which is what `notifications/initialized` expects.
  const answerable = (batch as Request[]).filter(
    (request) => request.id !== undefined && request.id !== null,
  );
  if (!answerable.length) return { status: 202 };

  try {
    const replies = await Promise.all(
      answerable.map((request) => handleOne(request, scope, context)),
    );
    return {
      status: 200,
      body: Array.isArray(payload) ? replies : replies[0],
    };
  } catch (error) {
    return {
      status: 500,
      body: failure(null, INTERNAL_ERROR, message(error)),
    };
  }
}
