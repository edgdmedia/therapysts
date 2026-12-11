/**
 * The few web-platform types this package uses, declared by hand.
 *
 * The package compiles with `lib: ["ES2022"]` and no DOM, so the compiler
 * refuses `window`, `document`, `localStorage` and the rest: code here must
 * run in a browser, React Native and Node alike. `fetch` and its friends are
 * the exception — every one of those runtimes has them — so they are declared
 * here rather than pulling in the whole DOM library.
 */

export {};

declare global {
  type RequestCredentials = 'omit' | 'same-origin' | 'include';

  /** The parts of URL this package reads. Every runtime it targets has the real one. */
  interface URL_ {
    readonly origin: string;
    readonly hostname: string;
    readonly pathname: string;
    readonly search: string;
    readonly hash: string;
    toString(): string;
  }

  const URL: {
    new (input: string, base?: string): URL_;
  };

  interface AbortSignal {
    readonly aborted: boolean;
  }

  interface HeadersInit_ {
    [key: string]: string;
  }

  interface RequestInit_ {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    credentials?: RequestCredentials;
    signal?: AbortSignal;
  }

  interface Response_ {
    readonly ok: boolean;
    readonly status: number;
    json(): Promise<unknown>;
    text(): Promise<string>;
  }

  function fetch(input: string, init?: RequestInit_): Promise<Response_>;
}