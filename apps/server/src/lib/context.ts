import { auth } from "@/lib/auth";
import type { Context as HonoContext } from "hono";
import { userIdFromServiceToken } from "./service-token";

export type CreateContextOptions = {
  context: HonoContext;
};

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

async function serviceSession(request: Request): Promise<Session> {
  const userId = await userIdFromServiceToken(request);
  if (!userId) return null;

  return { user: { id: userId }, session: { userId } } as unknown as Session;
}

export async function createContext({ context }: CreateContextOptions) {
  const cookieSession = await auth.api.getSession({
    headers: context.req.raw.headers,
  });
  const session = cookieSession ?? (await serviceSession(context.req.raw));

  return {
    session,

    signedInPerson: cookieSession !== null,

    waitUntil: (promise: Promise<unknown>) => {
      context.executionCtx.waitUntil(promise);
    },
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
