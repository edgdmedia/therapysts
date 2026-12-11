/**
 * The API client core: one request function, and the shorthand helpers built
 * on it. Everything that differs by platform — where the API is, which
 * headers to add, how cookies are carried, how a session is refreshed — comes
 * in through `createApiClient(config)`, so the web app and a mobile app send
 * the same requests from the same code.
 *
 * SECURITY (httpOnly cookie auth): the access and refresh tokens live in
 * httpOnly cookies set by the API, so JS can never read them. State-changing
 * requests carry an X-CSRF-Token header the platform config supplies. On a 401
 * the client refreshes once and replays the original request; if the refresh
 * fails, the session is torn down through `onSessionExpired`.
 */

/** An error from the API, with its status and the body the API sent. Still an Error, so `.message` works as before. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get code(): string | undefined {
    return typeof this.body?.code === 'string' ? this.body.code : undefined;
  }

  /** Set on a 402 the plan doesn't cover: which plan would, and what for. */
  get entitlement(): EntitlementRequired | null {
    if (this.status !== 402 || this.code !== 'ENTITLEMENT_REQUIRED') return null;
    return {
      requiredTier: String(this.body?.requiredTier ?? ''),
      feature: String(this.body?.feature ?? ''),
      scope: this.body?.scope === 'profile' ? 'profile' : 'practice',
      message: this.message,
    };
  }
}

export type EntitlementRequired = { requiredTier: string; feature: string; scope: 'practice' | 'profile'; message: string };

export interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiClientConfig {
  /** Where requests go: '' for the same origin, or an absolute origin. */
  baseUrl: string;
  /**
   * Headers every request carries, given the method and path: the CSRF token
   * on state-changing requests, the practice's slug, and so on. The
   * Content-Type is added here, so a platform never has to.
   */
  headers?: (method: string, path: string) => Record<string, string>;
  /** How cookies travel: 'include' on the web, 'omit' where a token is sent instead. */
  credentials?: RequestCredentials;
  /** Renews the session. Resolves true when the next request may be replayed. */
  refresh?: () => Promise<boolean>;
  /** Called when a refresh fails: the session is over. */
  onSessionExpired?: () => void | Promise<void>;
  /** Called for every 402 ENTITLEMENT_REQUIRED, so one prompt can offer the upgrade wherever the call was made. */
  onEntitlementRequired?: (detail: EntitlementRequired) => void;
  /** Paths that never refresh-and-replay on a 401: a wrong password is not an expired session. */
  noRefreshPaths?: readonly string[];
  /** The message shown when the session has expired. */
  sessionExpiredMessage?: string;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const DEFAULT_SESSION_EXPIRED = 'Your session has expired. Please sign in again.';

export interface ApiClient {
  request<T = unknown>(path: string, options?: RequestOptions): Promise<T>;
  get<T = unknown>(path: string, headers?: Record<string, string>): Promise<T>;
  post<T = unknown>(path: string, body: unknown, headers?: Record<string, string>): Promise<T>;
  put<T = unknown>(path: string, body: unknown, headers?: Record<string, string>): Promise<T>;
  patch<T = unknown>(path: string, body: unknown, headers?: Record<string, string>): Promise<T>;
  delete<T = unknown>(path: string): Promise<T>;
  /** The base URL requests resolve against — for EventSource and plain links. */
  baseUrl: string;
}

export function createApiClient(config: ApiClientConfig): ApiClient {
  const noRefresh = new Set(config.noRefreshPaths ?? []);
  const credentials = config.credentials ?? 'include';
  const expiredMessage = config.sessionExpiredMessage ?? DEFAULT_SESSION_EXPIRED;

  function buildHeaders(extra: Record<string, string> | undefined, method: string, path: string): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      ...(config.headers?.(method.toUpperCase(), path) ?? {}),
      ...extra,
    };
  }

  async function request<T = unknown>(path: string, options: RequestOptions = {}, retried = false): Promise<T> {
    const method = options.method || 'GET';
    const headers = buildHeaders(options.headers, method, path);

    const response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers,
      credentials,
      ...(options.signal ? { signal: options.signal } : {}),
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    // Session expired mid-flight — try to refresh once, then replay.
    if (response.status === 401 && !noRefresh.has(path) && !retried && config.refresh) {
      if (await config.refresh()) return request<T>(path, options, true);
      await config.onSessionExpired?.();
      throw new Error(expiredMessage);
    }

    if (!response.ok) {
      let message = `API error ${response.status}`;
      let body: Record<string, unknown> | null = null;
      try {
        body = (await response.json()) as Record<string, unknown>;
        message = (body?.message as string) || message;
      } catch {
        // ignore JSON parse failure on error body
      }
      const error = new ApiError(message, response.status, body);
      const entitlement = error.entitlement;
      if (entitlement) config.onEntitlementRequired?.(entitlement);
      throw error;
    }

    // 204 No Content
    if (response.status === 204) return undefined as T;

    return (await response.json().catch(() => null)) as T;
  }

  return {
    request,
    get: <T>(path: string, headers?: Record<string, string>) => request<T>(path, { method: 'GET', headers }),
    post: <T>(path: string, body: unknown, headers?: Record<string, string>) => request<T>(path, { method: 'POST', body, headers }),
    put: <T>(path: string, body: unknown, headers?: Record<string, string>) => request<T>(path, { method: 'PUT', body, headers }),
    patch: <T>(path: string, body: unknown, headers?: Record<string, string>) => request<T>(path, { method: 'PATCH', body, headers }),
    delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
    baseUrl: config.baseUrl,
  };
}

/** Whether a method changes state, and so needs the CSRF token. */
export function isStateChanging(method: string): boolean {
  return !SAFE_METHODS.has(method.toUpperCase());
}