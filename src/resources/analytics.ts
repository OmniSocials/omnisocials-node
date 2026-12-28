import type { OmniSocials } from "../client.js";
import type {
  AccountAnalyticsParams,
  AnalyticsOverviewParams,
  AnalyticsOverviewResponse,
  BestTimesParams,
  BestTimesResponse,
  ItemResponse,
  PostAnalytics,
  PostRefreshResult,
  PostsAnalyticsResponse,
} from "../types.js";
import type { TagAnalytics, TagAnalyticsParams } from "../tag-types.js";

export class AnalyticsResource {
  constructor(private readonly client: OmniSocials) {}

  /** `GET /analytics/posts/:id` - latest per-platform metrics for one post. */
  post(postId: string): Promise<ItemResponse<PostAnalytics>> {
    return this.client.get(`/analytics/posts/${encodeURIComponent(postId)}`);
  }

  /**
   * `POST /analytics/posts/:id/refresh` - "Update now": read the X numbers
   * of one published post now, outside its check schedule. X bills every
   * read, so it costs half a credit per tweet (each part of a thread counts,
   * plus half a credit for a video or GIF), and nothing when the post was
   * already read today (UTC); `credits_used` says what it cost. OmniSocials
   * Connect accounts pay on the partner's own X app instead. At most 5 reads
   * of a post a UTC day. Needs `analytics:read`. Because it can cost credits,
   * it is retried only after a 429, never after a 5xx or a timeout. Errors:
   * `402 insufficient_credits`, `404 not_found`, `409 refresh_not_available`
   * (no published X tweet), `429 refresh_limit`, `502 refresh_failed`
   * (nothing charged).
   */
  refreshPost(postId: string | number): Promise<ItemResponse<PostRefreshResult>> {
    return this.client.post(
      `/analytics/posts/${encodeURIComponent(String(postId))}/refresh`,
      undefined,
      { retry: "rate_limit" }
    );
  }

  /**
   * `GET /analytics/posts?ids=a,b,c` - batch metrics for up to 100 posts in
   * one call instead of one request per post. The response also carries
   * `count` (a sibling of `data`), the number of entries returned.
   */
  posts(postIds: string[]): Promise<PostsAnalyticsResponse> {
    return this.client.get("/analytics/posts", { ids: postIds.join(",") });
  }

  /**
   * `GET /analytics/overview` - the numbers of the Analytics page in the app
   * for a period: the posts published in it, each with its latest statistics,
   * on the calendar days of `timezone`. `data` holds the totals, the same
   * totals for the period before (`previous_period`), the `followers`, one
   * `series` entry per day and the `top_posts`. The response also carries
   * the resolved `start_date` / `end_date` and `current_date` (siblings of
   * `data`). `tag` narrows the post numbers to the posts with that tag
   * (account numbers stay those of the whole account). Posts made outside
   * OmniSocials count unless `include_outside_posts: false`.
   * `exclude_channels` leaves channels out of every number.
   */
  overview(
    params: AnalyticsOverviewParams = {}
  ): Promise<AnalyticsOverviewResponse> {
    return this.client.get("/analytics/overview", {
      period: params.period,
      start_date: params.start_date,
      end_date: params.end_date,
      tag: Array.isArray(params.tag) ? params.tag.join(",") : params.tag,
      timezone: params.timezone,
      include_outside_posts: params.include_outside_posts,
      exclude_channels: Array.isArray(params.exclude_channels)
        ? params.exclude_channels.join(",") || undefined
        : params.exclude_channels,
    });
  }

  /** `GET /analytics/accounts` - account-level stats (followers etc), one entry per account. */
  accounts(
    params: AccountAnalyticsParams = {}
  ): Promise<ItemResponse<Array<Record<string, unknown>>>> {
    return this.client.get("/analytics/accounts", {
      platform: params.platform,
      date: params.date,
    });
  }

  /**
   * `GET /analytics/best-times` - recommended posting time slots for a
   * platform, based on when the account's audience engages. The response
   * fields (`platform`, `timezone`, `basis`, `grid`, `recommendations`) sit
   * at the top level, with no `data` wrapper.
   */
  bestTimes(params: BestTimesParams): Promise<BestTimesResponse> {
    return this.client.get("/analytics/best-times", {
      platform: params.platform,
      timezone: params.timezone,
    });
  }

  /**
   * `GET /analytics/tags` - how each tag did against your normal for the
   * published posts in a period (default: the last 90 days). `vs_normal` is
   * a fraction (0.38 = 38% above): each post is measured against the median
   * impressions of its own channel. `enough_posts` is false below
   * `min_posts` measured posts. `untagged` covers the posts without a tag.
   * Errors: `400 invalid_date`, `invalid_date_range`, `invalid_platform`.
   */
  tags(params: TagAnalyticsParams = {}): Promise<ItemResponse<TagAnalytics>> {
    return this.client.get("/analytics/tags", {
      start_date: params.start_date,
      end_date: params.end_date,
      platform: params.platform,
      min_posts: params.min_posts,
    });
  }
}
