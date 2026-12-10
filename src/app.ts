import Fastify, { type FastifyInstance } from "fastify";

export interface Database {
  /** Resolves when the Database answers; rejects otherwise. */
  ping(): Promise<void>;
}

export interface AppDeps {
  db: Database;
}

export function buildApp(deps: AppDeps, options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  // D-022: the response never carries the error's message.
  app.get("/health", async (request, reply) => {
    try {
      await deps.db.ping();
      return { status: "ok" };
    } catch (error) {
      request.log.error({ err: error }, "health check: database unreachable");
      return reply.code(503).send({ status: "error" });
    }
  });

  return app;
}
