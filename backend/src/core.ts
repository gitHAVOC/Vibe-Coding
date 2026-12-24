import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Server } from "socket.io";
export type User = {
  id: string;
  alias: string;
  language: string;
  topics: number[];
  account: boolean;
  admin: boolean;
  avatar?: number;
  culture?: string | null;
  pace?: string | null;
};
export interface DB {
  query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[] }>;
  tx<T>(fn: (db: DB) => Promise<T>): Promise<T>;
}
export interface Ctx {
  app: FastifyInstance;
  io: Server;
  db: DB;
  user(req: FastifyRequest): Promise<User>;
  admin(req: FastifyRequest): Promise<User>;
  authenticate(token: string): Promise<User>;
  event(kind: string, userId: string, meta?: object): Promise<void>;
  kick(id: string): void;
  eligible(id: string): Promise<boolean>;
  stats(): { waiting: number; rooms: number };
}
export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { statusCode: status });
}
