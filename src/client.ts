import { randomUUID } from "node:crypto";
import {
  APIConnectionError,
  AuthenticationError,
  OmniSocialsError,
  createAPIError,
} from "./errors.js";
import type { HealthResponse } from "./types.js";
import { PostsResource } from "./resources/posts.js";
import { MediaResource } from "./resources/media.js";
import { FoldersResource } from "./resources/folders.js";
import { HashtagSetsResource } from "./resources/hashtag-sets.js";
import { SavedTextsResource } from "./resources/saved-texts.js";
import { CalendarNotesResource } from "./resources/calendar-notes.js";
import { TagsResource } from "./resources/tags.js";
import { LimitsResource } from "./resources/limits.js";
import { FeatureRequestsResource } from "./resources/feature-requests.js";
import { ApprovalWorkflowsResource } from "./resources/approval-workflows.js";
import { AccountsResource } from "./resources/accounts.js";
import { AnalyticsResource } from "./resources/analytics.js";
import { CreditsResource } from "./resources/credits.js";
import { LocationsResource } from "./resources/locations.js";
import { AudioResource } from "./resources/audio.js";
import { InstagramResource } from "./resources/instagram.js";
import { PinterestResource } from "./resources/pinterest.js";
import { AutomationsResource } from "./resources/automations.js";
import { AdsResource } from "./resources/ads.js";
import { WebhooksResource } from "./resources/webhooks.js";
import { InboxResource } from "./resources/inbox.js";

export const VERSION = "0.26.0";

const DEFAULT_BASE_URL = "https://api.omnisocials.com/v1";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
/** How long a call waits, in total, for the answer of its first attempt. */
const MAX_IN_PROGRESS_WAIT_MS = 120_000;
const USER_AGENT = `omnisocials-node/${VERSION}`;

export interface OmniSocialsOptions {
  /** API key (`omsk_live_*`). Defaults to `process.env.OMNISOCIALS_API_KEY`. */
  apiKey?: string;
  /** API base URL. Defaults to `https://api.omnisocials.com/v1`. */
  baseUrl?: string;
  /** Per-request timeout in milliseconds. Defaults to 30000 (30s). */
  timeout?: number;
  /** Automatic retries on 429 / 5xx / connection errors. Defaults to 2. */
  maxRetries?: number;
}

export type QueryValue = string | number | boolean | undefined;

export interface RequestOptions {
  /** Query string parameters. `undefined` values are dropped; numbers/booleans serialized. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Multipart form body (mutually exclusive with `body`). */
  formData?: FormData;
  /**
   * `"rate_limit"`: retry only a 429. A call that can start ad spend uses it:
   * after a 5xx or a timeout the first attempt may have gone through.
   *
   * `"idempotent"`: send one `Idempotency-Key` on every attempt, so a retry
   * gets the answer of the first attempt and nothing is made twice. The calls
   * that create or publish a post use it. A 500 is not retried: the post may
   * be saved, and the API keeps no key for an error answer.
   */
  retry?: "rate_limit" | "idempotent";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Whether a request with this error status may be sent again. */
function isRetryable(status: number, retry: RequestOptions["retry"]): boolean {
  if (status === 429) return true;
  if (status < 500 || retry === "rate_limit") return false;
  return !(retry === "idempotent" && status === 500);
}

/** Parse a Retry-After header value (delta-seconds or HTTP-date) to seconds. */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const dateMs = Date.parse(value);
  if (!Number.isNaN(dateMs)) {
    const diff = Math.ceil((dateMs - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  }
  return undefined;
}

export class OmniSocials {
  readonly baseUrl: string;
  readonly timeout: number;
  readonly maxRetries: number;
  private readonly apiKey: string;

  readonly posts: PostsResource;
  readonly media: MediaResource;
  readonly folders: FoldersResource;
  readonly hashtagSets: HashtagSetsResource;
  /** Saved first comments and DMs, to copy into a post or an automation. */
  readonly savedTexts: SavedTextsResource;
  /** Calendar notes and manual posts (posts made by hand in a network's own app). */
  readonly calendarNotes: CalendarNotesResource;
  readonly tags: TagsResource;
  readonly approvalWorkflows: ApprovalWorkflowsResource;
  readonly accounts: AccountsResource;
  readonly analytics: AnalyticsResource;
  /** The organisation's credit balance and what X statistics cost (scope `credits:read`). */
  readonly credits: CreditsResource;
  readonly locations: LocationsResource;
  readonly audio: AudioResource;
  readonly instagram: InstagramResource;
  readonly pinterest: PinterestResource;
  readonly automations: AutomationsResource;
  readonly ads: AdsResource;
  readonly webhooks: WebhooksResource;
  readonly inbox: InboxResource;
  /** What OmniSocials cannot do, why, and what to do instead. */
  readonly limits: LimitsResource;
  /** Feature requests to the OmniSocials team, for the person who owns the key. */
  readonly featureRequests: FeatureRequestsResource;

  constructor(options: OmniSocialsOptions = {}) {
    const apiKey =
      options.apiKey ??
      (typeof process !== "undefined" ? process.env.OMNISOCIALS_API_KEY : undefined);

    if (!apiKey) {
      throw new AuthenticationError({
        status: 401,
        code: "missing_api_key",
        message:
          "No API key provided. Pass one with `new OmniSocials({ apiKey: 'omsk_live_...' })` " +
          "or set the OMNISOCIALS_API_KEY environment variable. Create a key in the " +
          "OmniSocials app under Settings -> API Keys.",
      });
    }

    this.apiKey = apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;

    this.posts = new PostsResource(this);
    this.media = new MediaResource(this);
    this.folders = new FoldersResource(this);
    this.hashtagSets = new HashtagSetsResource(this);
    this.savedTexts = new SavedTextsResource(this);
    this.calendarNotes = new CalendarNotesResource(this);
    this.tags = new TagsResource(this);
    this.approvalWorkflows = new ApprovalWorkflowsResource(this);
    this.accounts = new AccountsResource(this);
    this.analytics = new AnalyticsResource(this);
    this.credits = new CreditsResource(this);
    this.locations = new LocationsResource(this);
    this.audio = new AudioResource(this);
    this.instagram = new InstagramResource(this);
    this.pinterest = new PinterestResource(this);
    this.automations = new AutomationsResource(this);
    this.ads = new AdsResource(this);
    this.webhooks = new WebhooksResource(this);
    this.inbox = new InboxResource(this);
    this.limits = new LimitsResource(this);
    this.featureRequests = new FeatureRequestsResource(this);
  }

  /** `GET /health` (no scopes required). */
  health(): Promise<HealthResponse> {
    return this.get<HealthResponse>("/health");
  }

  // ─── HTTP verb helpers used by resources ───────────────────────────────────

  get<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    return this.request<T>("GET", path, { query });
  }

  post<T>(path: string, body?: unknown, options: Pick<RequestOptions, "retry"> = {}): Promise<T> {
    return this.request<T>("POST", path, body === undefined ? options : { ...options, body });
  }

  postForm<T>(path: string, formData: FormData): Promise<T> {
    return this.request<T>("POST", path, { formData });
  }

  patch<T>(path: string, body: unknown, options: Pick<RequestOptions, "retry"> = {}): Promise<T> {
    return this.request<T>("PATCH", path, { ...options, body });
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("PUT", path, { body });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>("DELETE", path);
  }

  /**
   * Core request loop: builds the URL, sends the request with a timeout via
   * AbortController, and retries 429 / 5xx / connection errors with
   * exponential backoff + jitter (honoring Retry-After when present).
   * `options.retry` narrows that for calls that must not run twice.
   * Returns the parsed response body as-is; 204 returns null.
   */
  async request<T>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    };

    let body: BodyInit | undefined;
    if (options.formData !== undefined) {
      // Let fetch set the multipart boundary Content-Type itself.
      body = options.formData;
    } else if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }

    const idempotent = options.retry === "idempotent";
    if (idempotent) headers["Idempotency-Key"] = randomUUID();

    let attempt = 0;
    let waitedMs = 0;
    for (;;) {
      let response: Response;
      try {
        response = await this.fetchWithTimeout(url, { method, headers, body });
      } catch (err) {
        // Network failure or timeout: retryable, unless the call may have
        // started ad spend.
        if (options.retry !== "rate_limit" && attempt < this.maxRetries) {
          await sleep(this.backoffMs(attempt));
          attempt += 1;
          continue;
        }
        const isAbort = err instanceof Error && err.name === "AbortError";
        throw new APIConnectionError(
          isAbort
            ? `Request timed out after ${this.timeout}ms (${method} ${url}).`
            : `Connection error (${method} ${url}): ${
                err instanceof Error ? err.message : String(err)
              }`,
          { cause: err }
        );
      }

      if (response.ok) {
        if (response.status === 204) return null as T;
        const text = await response.text();
        if (!text) return null as T;
        try {
          return JSON.parse(text) as T;
        } catch {
          return text as unknown as T;
        }
      }

      const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
      if (isRetryable(response.status, options.retry) && attempt < this.maxRetries) {
        await sleep(this.backoffMs(attempt, retryAfter));
        attempt += 1;
        continue;
      }

      const error = await this.responseToError(response, retryAfter);
      if (
        idempotent &&
        error.code === "idempotency_in_progress" &&
        waitedMs < MAX_IN_PROGRESS_WAIT_MS
      ) {
        // The first attempt still runs: ask for its answer until it is there.
        // Not a retry, so it does not count as one.
        const waitMs = Math.min(
          Math.min(Math.max(retryAfter ?? 5, 1), 30) * 1000,
          MAX_IN_PROGRESS_WAIT_MS - waitedMs
        );
        await sleep(waitMs);
        waitedMs += waitMs;
        continue;
      }
      throw error;
    }
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  private buildUrl(path: string, query?: Record<string, QueryValue>): string {
    // Every id in `path` was encoded with encodeURIComponent, which leaves "."
    // and ".." as they are: URL normalisation drops such a segment or climbs
    // one level, so an id of ".." would reach another endpoint of the same API
    // key, and an empty id the list route. Refused before anything is sent.
    const fullPath = path.startsWith("/") ? path : `/${path}`;
    const segments = fullPath.split("?")[0].split("/").slice(1);
    if (segments.some((s) => s === "" || s === "." || s === "..")) {
      throw new OmniSocialsError(
        `Invalid request path ${JSON.stringify(fullPath)}: an id cannot be empty, "." or "..".`
      );
    }
    let url = `${this.baseUrl}${fullPath}`;
    if (query) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        params.append(key, String(value));
      }
      const qs = params.toString();
      if (qs) url += `?${qs}`;
    }
    return url;
  }

  private async fetchWithTimeout(
    url: string,
    init: { method: string; headers: Record<string, string>; body?: BodyInit }
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  /** Exponential backoff (0.5s, 1s, 2s, ...) with jitter; Retry-After wins. */
  private backoffMs(attempt: number, retryAfterSeconds?: number): number {
    if (retryAfterSeconds !== undefined) {
      return Math.min(retryAfterSeconds, 60) * 1000;
    }
    const base = 500 * 2 ** attempt;
    const jitter = 0.75 + Math.random() * 0.5; // 75% - 125%
    return Math.min(base * jitter, 30_000);
  }

  private async responseToError(response: Response, retryAfter?: number) {
    let parsedBody: unknown;
    let code: string | undefined;
    let message = `Request failed with status ${response.status}.`;
    try {
      parsedBody = await response.json();
      const errorField = (parsedBody as { error?: unknown })?.error;
      if (errorField && typeof errorField === "object") {
        const err = errorField as { code?: unknown; message?: unknown };
        if (typeof err.code === "string") code = err.code;
        if (typeof err.message === "string") message = err.message;
      } else if (typeof errorField === "string") {
        message = errorField;
      }
    } catch {
      // Non-JSON error body (e.g. an HTML 413 page from the CDN).
    }
    return createAPIError({
      status: response.status,
      code,
      message,
      body: parsedBody,
      retryAfter,
    });
  }
}
