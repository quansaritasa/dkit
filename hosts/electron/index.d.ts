// TypeScript declarations for @quansaritasa/dkit-electron

export const CALL_CHANNEL: "dkit:call";
export const EVENT_CHANNEL: "dkit:event";

export type Handler<Args = unknown, Result = unknown> = (args: Args) => Result | Promise<Result>;

export class Router {
  routes: Map<string, Handler>;
  handle<Args = unknown, Result = unknown>(name: string, fn: Handler<Args, Result>): this;
  names(): string[];
  call(method: string, argsJSON?: string): Promise<string>;
}

export interface CustomScheme {
  scheme: string;
  privileges?: {
    standard?: boolean;
    secure?: boolean;
    supportFetchAPI?: boolean;
  };
}

export function attach(router: Router, ipcMain: { handle(channel: string, listener: (event: unknown, method: string, argsJSON: string) => Promise<string>): void; removeHandler(channel: string): void }): () => void;
export function emitter(webContents: { send(channel: string, ...args: unknown[]): void; isDestroyed?(): boolean; isCrashed?(): boolean }): (name: string, data?: unknown) => void;
export function registerScheme(protocol: { registerSchemesAsPrivileged(schemes: CustomScheme[]): void }): void;
export function resolve(urlPath: string, dirs: { appDir: string; dkitDir: string }): string | null;
export function serve(protocol: { handle(scheme: string, handler: (req: Request) => Promise<Response> | Response): void }, net: { fetch(url: string): Promise<Response> }, dirs: { appDir: string; dkitDir: string }): void;
export function url(page?: string): string;
export function dkitWebDir(): string;
