import type { RouterClient } from "@orpc/server";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { collectionRouter } from "./collection";
import { exportRouter } from "./export";
import { forYouRouter } from "./for-you";
import { folderRouter } from "./folder";
import { saveRouter } from "./save";
import { tagRouter } from "./tag";
import { todoRouter } from "./todo";
import { tokenRouter } from "./token";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  privateData: protectedProcedure.handler(({ context }) => {
    return {
      message: "This is private",
      user: context.session?.user,
    };
  }),

  save: saveRouter,
  tag: tagRouter,
  collection: collectionRouter,
  folder: folderRouter,
  export: exportRouter,
  forYou: forYouRouter,
  token: tokenRouter,
  todo: todoRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
