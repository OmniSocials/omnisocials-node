/**
 * Request and response types for the OmniSocials API.
 *
 * Request shapes are ported from the canonical MCP client
 * (mcp-server/src/client.ts); response shapes from mcp-server/src/types.ts and
 * the OpenAPI spec. Deep platform-specific blobs stay as
 * `Record<string, unknown>` passthrough on purpose.
 */

import type { Tag, TagRef, TrialReel } from "./tag-types.js";
import type {
  AdCapabilitiesParity,
  AdNetworkAdFields,
  AdNetworkSettings,
  AdNetworkTargeting,
  AdsWebhookEventType,
} from "./ads-parity-types.js";

// ─── Envelope ────────────────────────────────────────────────────────────────

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

/** Single-item envelope: `{ data: T }` (extra sibling keys may be present). */
export interface ItemResponse<T> {
  data: T;
  message?: string;
  [key: string]: unknown;
}

/** List envelope: `{ data: T[], pagination? }`. */
export interface ListResponse<T> {
  data: T[];
  pagination?: Pagination;
  [key: string]: unknown;
}

// ─── Media entries (alt text) ────────────────────────────────────────────────

/**
 * One `media_urls` entry: a plain public URL string, or an object pairing the
 * URL with `alt` text (accessibility description, max 1500 chars). Alt text is
 * delivered to Mastodon (media description), Bluesky (embed alt), X (photo/GIF
 * media metadata), Pinterest (pin alt_text fallback), Instagram (images), and
 * LinkedIn (images). Plain strings and objects can be mixed in the same array.
 */
export type MediaUrlInput = string | { url: string; alt?: string };

/**
 * One `media_ids` entry: a Media Library id string, or an object pairing the
 * id with `alt` text (accessibility description, max 1500 chars). See
 * {@link MediaUrlInput} for which platforms receive alt text.
 */
export type MediaIdInput = string | { id: string; alt?: string };

// ─── X (Twitter) options ─────────────────────────────────────────────────────

export interface XThreadPartInput {
  /** Tweet text, up to 280 chars standard, 25,000 for X Premium/Premium+ accounts. */
  text: string;
  /** Optional per-part media as Library ids from media upload (max 20 combined with media_urls). Entries accept `{ id, alt }` objects for per-media alt text. */
  media_ids?: MediaIdInput[];
  /** Optional per-part media as external URLs (max 20 combined with media_ids). Entries accept `{ url, alt }` objects for per-media alt text. */
  media_urls?: MediaUrlInput[];
}

/**
 * A poll on an X, Threads or Mastodon post (the post text is the question).
 * X: 2 to 4 options of up to 25 characters, `duration_minutes` 5 to 10080
 * (default 1440). Threads: 2 to 4 options of 1 to 25 characters, closed by
 * Threads after 24 hours. Mastodon: options and `expires_in` (seconds)
 * within the instance's limits, plus `multiple` and `hide_totals`. A poll
 * and media do not go together on these platforms; on a thread the poll
 * goes on the first part.
 */
export interface ChannelPoll {
  options: string[];
  duration_minutes?: number;
  expires_in?: number;
  multiple?: boolean;
  hide_totals?: boolean;
}

export interface XPostOptions {
  reply_settings?: "" | "following" | "mentionedUsers";
  paid_partnership?: boolean;
  made_with_ai?: boolean;
  /** A poll on the tweet; see ChannelPoll. `null` on update removes it. */
  poll?: ChannelPoll | null;
  /** Provide 2-25 parts to publish as a thread. Omit for a single tweet. */
  thread_parts?: XThreadPartInput[];
}

/**
 * Update-side variant: passing `thread_parts: null` explicitly clears the
 * thread shape on the post (reverting to single-tweet mode). Passing
 * `undefined` (omit it) leaves the existing thread untouched.
 */
export interface XPostOptionsUpdate extends Omit<XPostOptions, "thread_parts"> {
  thread_parts?: XThreadPartInput[] | null;
}

// ─── Bluesky options ─────────────────────────────────────────────────────────

export interface BlueskyThreadPartInput {
  /** Post text, up to 300 characters (counted as graphemes; one emoji = 1). */
  text: string;
  /** Optional per-part media as Library ids from media upload (up to 10 images, or 1 video; combined with media_urls). Entries accept `{ id, alt }` objects for per-media alt text. */
  media_ids?: MediaIdInput[];
  /** Optional per-part media as external URLs (up to 10 images, or 1 video; combined with media_ids). Entries accept `{ url, alt }` objects for per-media alt text. */
  media_urls?: MediaUrlInput[];
}

export interface BlueskyPostOptions {
  /** Provide 2-25 parts to publish as a thread. Omit for a single post. */
  thread_parts?: BlueskyThreadPartInput[];
}

/**
 * Update-side variant: `thread_parts: null` clears the thread (revert to a
 * single post); `undefined` leaves the existing thread untouched.
 */
export interface BlueskyPostOptionsUpdate {
  thread_parts?: BlueskyThreadPartInput[] | null;
}

// ─── Mastodon options ────────────────────────────────────────────────────────

export interface MastodonThreadPartInput {
  /** Status text, up to 500 characters by default (some instances allow more). */
  text: string;
  /** Optional per-part media as Library ids from media upload (max 4). Entries accept `{ id, alt }` objects for per-media alt text. */
  media_ids?: MediaIdInput[];
  /** Optional per-part media as external URLs (max 4). Entries accept `{ url, alt }` objects for per-media alt text. */
  media_urls?: MediaUrlInput[];
}

export interface MastodonPostOptions {
  /** A poll on the status; see ChannelPoll. `null` on update removes it. */
  poll?: ChannelPoll | null;
  /** Provide 2-25 parts to publish as a thread. Omit for a single status. */
  thread_parts?: MastodonThreadPartInput[];
}

/**
 * Update-side variant: `thread_parts: null` clears the thread (revert to a
 * single status); `undefined` leaves the existing thread untouched.
 */
export interface MastodonPostOptionsUpdate {
  poll?: ChannelPoll | null;
  thread_parts?: MastodonThreadPartInput[] | null;
}

// ─── Threads (Meta) options ──────────────────────────────────────────────────

export interface ThreadsThreadPartInput {
  /** Part text, 1 to 500 characters. */
  text: string;
  /** Optional per-part media as Library ids from media upload (max 20 combined with media_urls, images and/or videos). Entries accept `{ id, alt }` objects for per-media alt text. */
  media_ids?: MediaIdInput[];
  /** Optional per-part media as external URLs (max 20 combined with media_ids, images and/or videos). Entries accept `{ url, alt }` objects for per-media alt text. */
  media_urls?: MediaUrlInput[];
}

/**
 * Object form of a Threads location tag: the id plus optional display fields
 * to store along with it. `location_id` wins when both are given.
 */
export interface ThreadsLocationInput {
  /** A Threads location id from `locations.search({ platform: "threads" })`. */
  id: string;
  name?: string;
  address?: string;
  city?: string;
  country?: string;
}

export interface ThreadsPostOptions {
  /** A poll on the post (text-only post); see ChannelPoll. `null` on update removes it. */
  poll?: ChannelPoll | null;
  /**
   * Provide 2-25 parts to publish as a chained thread; parts after the first
   * publish as replies to the previous part. When set, the Threads caption is
   * taken from part 1. Omit for a single post.
   */
  thread_parts?: ThreadsThreadPartInput[];
  /**
   * Threads location tag: a Threads location id from
   * `locations.search({ platform: "threads" })` (a Facebook Place id is not
   * a Threads location id). On a multi-post thread the tag is applied to
   * part 1. Threads location tagging is currently rolling out; until Meta
   * approves the permissions it is disabled on production and calls return
   * a clear error.
   */
  location_id?: string;
  /**
   * Alternative to `location_id`: store display fields along with the id.
   * `location_id` wins when both are given.
   */
  location?: ThreadsLocationInput;
  /**
   * The topic of the post on Threads (one per post), e.g. `"Build in public"`.
   * Unlike a #tag in the text it can hold spaces. 1 to 50 characters, no
   * period and no ampersand; a leading `#` is dropped. On a multi-post
   * thread the topic goes on part 1.
   */
  topic_tag?: string;
}

/**
 * Update-side variant: `thread_parts: null` clears the thread (revert to a
 * single post); `undefined` leaves the existing thread untouched. The
 * location tag works the same way: `location_id: null` (or `location: null`)
 * clears it, `undefined` leaves it untouched. So does the topic:
 * `topic_tag: null` removes it.
 */
export interface ThreadsPostOptionsUpdate {
  poll?: ChannelPoll | null;
  thread_parts?: ThreadsThreadPartInput[] | null;
  location_id?: string | null;
  location?: ThreadsLocationInput | null;
  topic_tag?: string | null;
}

/**
 * Telegram options: the connected channel or group, posted by the OmniSocials
 * bot. Text up to 4,096 characters; with media, text over 1,024 characters is
 * sent as a reply under the media. Up to 10 photos and videos per album (a GIF
 * goes on its own), files up to 50 MB, no Stories. On update every key merges
 * into the stored options and `null` removes it.
 */
export interface TelegramButton {
  /** Button label, 1 to 64 characters. */
  text: string;
  /** Link the button opens: https://, http:// or tg://. */
  url: string;
}

/** A native Telegram poll; the post text is the question (max 300 characters). No media with a poll. */
export interface TelegramPoll {
  /** 2 to 12 answer options of up to 100 characters, all different. */
  options: string[];
  /** Seconds the poll stays open (5 to 2628000). Omit to keep it open. */
  open_period?: number;
  /** Allow several answers per person. */
  multiple?: boolean;
}

export interface TelegramPostOptions {
  /** Send without a notification sound. */
  silent?: boolean | null;
  /** `false` hides the link preview of a text-only post (shown by default). */
  link_preview?: boolean | null;
  /** Pin the post in the chat. Needs the bot's Edit messages right in a channel, Pin messages in a group. */
  pin?: boolean | null;
  /** Stop forwarding and saving of the post in Telegram apps. */
  protect_content?: boolean | null;
  /** Blur the photos and videos until someone taps them. */
  spoiler?: boolean | null;
  /** Show the text above the media instead of below. */
  caption_above_media?: boolean | null;
  /** Up to 3 link buttons, one per row. Not on an album (2+ media) or a poll. */
  buttons?: TelegramButton[] | null;
  poll?: TelegramPoll | null;
  /** A reply the bot sends under the post right after it is published (max 4,096 characters). */
  first_comment?: string;
}

/** Where a Telegram post landed, on `Post.telegram.result` once it is sent. */
export interface TelegramPostResult {
  chat_id: string | null;
  message_ids: string[];
  pinned: boolean;
  /** `no_right` when the bot may not pin, `failed` otherwise. */
  pin_error?: string;
  /** The reply that holds the text when it was over 1,024 characters with media. */
  text_message_id?: string;
  link_public: string | null;
  link_private: string | null;
  sent_at: string | null;
}

/**
 * Discord options: one Discord channel, posted through its incoming webhook
 * (the message shows the webhook's name and picture). Text up to 2,000
 * characters. Up to 10 images, GIFs and videos per message, mixed; a video or
 * GIF over Discord's 20 MB attachment limit is sent as a link in the text (an
 * image over it is re-encoded). No Stories; a Reel is one video message. On
 * update every key merges into the stored options and `null` removes it;
 * `discord: null` removes every option.
 */
export interface DiscordButton {
  /** Button label, 1 to 80 characters. */
  text: string;
  /** Link the button opens: https:// or http://. */
  url: string;
}

/** A native Discord poll; the post text is the question (max 300 characters). No media and no buttons with a poll. */
export interface DiscordPoll {
  /** 2 to 10 answer options of up to 55 characters, all different. */
  options: string[];
  /** Hours the poll stays open (1 to 768, default 24). */
  duration_hours?: number;
  /** Allow several answers per person. */
  multiple?: boolean;
}

export interface DiscordPostOptions {
  /** Send without a push or desktop notification (Discord's @silent). */
  silent?: boolean | null;
  /** `false` hides the previews (embeds) of links in the text (shown by default). */
  link_preview?: boolean | null;
  /** `true` lets @everyone, @here, role and user mentions in the text ping (default off: they show as text). */
  allow_mentions?: boolean | null;
  /** Blur every image and video until someone clicks it. */
  spoiler?: boolean | null;
  /** Post title in a forum or media channel, where Discord requires one (1 to 100 characters). On a text channel the post goes out without it. */
  thread_name?: string | null;
  /** Up to 5 link buttons in one row. Not with a poll. */
  buttons?: DiscordButton[] | null;
  poll?: DiscordPoll | null;
}

/** Where a Discord post landed, on `Post.discord.result` once it is sent. */
export interface DiscordPostResult {
  webhook_id: string | null;
  guild_id: string | null;
  channel_id: string | null;
  /** The forum post the message opened, or null in a text channel. */
  thread_id: string | null;
  message_id: string | null;
  /** `https://discord.com/channels/<guild>/<thread or channel>/<message>`. */
  url: string | null;
  sent_at: string | null;
  /** A second message that holds the media links when they did not fit in the 2,000-character text, or null. */
  link_message_id: string | null;
  /** Every media item sent as a link instead of a file (over the 20 MB attachment limit). */
  video_links: string[];
  /** Codes such as `media_sent_as_links`, `links_sent_as_follow_up`, `poll_media_dropped`, `poll_buttons_dropped`, `follow_up_failed`, `thread_name_ignored`. */
  warnings: string[];
}

/**
 * Non-sponsored LinkedIn poll (question + 2-4 options + duration). Mutually
 * exclusive with media and a link share on that channel's post — a poll
 * takes priority over both at publish time.
 */
export interface LinkedInPollFields {
  /** The poll question (max 140 characters). */
  question: string;
  /** 2-4 answer options (max 30 characters each). */
  options: string[];
  duration: "ONE_DAY" | "THREE_DAYS" | "SEVEN_DAYS" | "FOURTEEN_DAYS";
}

/**
 * LinkedIn poll(s), independent per channel — `linkedin` (personal profile)
 * and `linkedin_page` (company page) can each carry their own poll, or
 * none. On update_post, replaces wholesale: set a channel's key to `null`
 * to clear that channel's poll and revert it to a normal post; omit the
 * whole field to leave both channels' polls untouched.
 */
export interface LinkedInPollInput {
  linkedin?: LinkedInPollFields | null;
  linkedin_page?: LinkedInPollFields | null;
}

// ─── Posts ───────────────────────────────────────────────────────────────────

/**
 * One Instagram user tag. On a photo the tag sits at `x`/`y` (0 to 1 from the
 * top-left; the centre when both are left out). A Reel, a single video or a
 * carousel video slide takes the username only. `image_index` = the slide of
 * a carousel or Story (videos counted).
 */
export interface UserTag {
  username: string;
  x?: number;
  y?: number;
  image_index?: number;
}

/**
 * Read-only `user_tags_result` on a published Instagram post: the tags sent
 * per slide, and the tags Instagram refused on a video (that video published
 * without them).
 */
export interface UserTagsResult {
  at?: string;
  sent?: Array<{ slide: number; usernames: string[] }>;
  dropped?: Array<{ slide: number; usernames: string[]; reason?: string }>;
}

/** One video-cover choice: a frame offset or a custom image. */
export interface VideoCoverEntry {
  type: "frame" | "custom";
  /** Milliseconds into the video (type "frame"), e.g. 3000 = 0:03. */
  thumb_offset?: number;
  /** Public image URL, JPEG or PNG (type "custom"). */
  cover_url?: string;
}

/**
 * Video thumbnail for a post whose media is one video. Applied on Instagram
 * (feed videos and reels), Facebook (feed videos and reels), LinkedIn Profile
 * and Page, TikTok (frame only), Pinterest and YouTube Shorts (shown on
 * Shorts only on channels where YouTube has enabled custom Shorts
 * thumbnails). `overrides` wins over the base cover for that platform; on
 * update a `null` override entry drops it.
 */
export interface VideoCover extends VideoCoverEntry {
  overrides?: Record<string, VideoCoverEntry | null>;
}

/**
 * One channel's value in `media_fit`: `auto` takes the channel's rule,
 * `crop` crops the image to the channel's window, `keep` sends the original.
 */
export type MediaFitMode = "auto" | "crop" | "keep";

export interface CreatePostParams {
  /** Caption. Either a single string or a per-platform map with a `default` key. */
  content: string | Record<string, string>;
  /** Platform identifiers, e.g. ["instagram", "linkedin", "x"]. */
  channels?: string[];
  /** ISO 8601 datetime. Omit to create a draft. */
  scheduled_at?: string;
  /** Media Library ids, either shared or a per-platform map. Entries accept `{ id, alt }` objects for per-media alt text. */
  media_ids?: MediaIdInput[] | Record<string, MediaIdInput[]>;
  /** Public media URLs, either shared or a per-platform map. Entries accept `{ url, alt }` objects for per-media alt text. */
  media_urls?: MediaUrlInput[] | Record<string, MediaUrlInput[]>;
  type?: string;
  source?: string;
  link_url?: string;
  link_title?: string;
  link_description?: string;
  link_thumbnail_url?: string;
  /** Instagram location tag (a Facebook Place id, see locations.search). */
  location_id?: string;
  collaborators?: string[];
  user_tags?: UserTag[];
  /** Video thumbnail (frame offset or custom image, optional per-platform overrides). */
  video_cover?: VideoCover;
  /**
   * Name of a saved hashtag set (case-insensitive). Applies the set once at
   * create time; tags already in a caption are skipped; Instagram's
   * 30-hashtag cap returns error code `hashtag_limit_exceeded`.
   */
  hashtag_set?: string;
  /** Id of a saved hashtag set to apply at create time (see `hashtag_set`). */
  hashtag_set_id?: string;
  /** Where the hashtags go: appended to the caption (default) or posted as the first comment. */
  hashtag_placement?: "caption_append" | "first_comment";
  /** Restrict the hashtags to a subset of the post's channels. Omit for all. */
  hashtag_platforms?: string[];
  /**
   * Post tags: tag ids or names (a name matches case-insensitively; a name
   * that does not exist yet becomes a new tag of the workspace). The
   * workspace's own labels to filter and compare posts; nothing goes to a
   * platform. At most 20. Errors: `404 tag_not_found` (an unknown id),
   * `400 invalid_tags` / `too_many_tags`.
   */
  tags?: TagRef[];
  /**
   * Route the post through a saved approval workflow (id from
   * `approvalWorkflows.list()`). The post is created as `in_approval`
   * (`approval_status: "pending"`) instead of `scheduled`; its approvers are
   * notified and it publishes at `scheduled_at` once the last step approves
   * (dashboard, or `posts.approve`). Requires `scheduled_at`; not allowed
   * with `publish_now`. Errors: `404 workflow_not_found`, `400 validation_error`.
   */
  approval_workflow_id?: string;
  /**
   * Planned draft. With `scheduled_at`, the post is stored as `draft` and
   * keeps that time: it shows on the dashboard calendar at that slot with a
   * dashed outline, the scheduler never publishes it, and a person schedules
   * it from the composer (or you do with `update` and `draft: false`). Use it
   * when an agent proposes a slot that a human should confirm. Not allowed
   * with `publish_now` or `approval_workflow_id` (`400 validation_error`).
   * Without `scheduled_at` it changes nothing: that post is a draft already.
   */
  draft?: boolean;
  /**
   * Image fit per channel for feed images whose ratio is outside what a
   * channel shows uncropped, keyed by platform id (`instagram`,
   * `pinterest`, ...). `auto` (default): Instagram crops a tall or wide
   * image to 4:5 / 1.91:1 around the subject (Instagram cuts it to that
   * window anyway and Meta cannot boost a feed post outside it); Pinterest
   * keeps a Pin taller than 2:3 and reports it. `crop` / `keep` force it per
   * channel. Decisions come back in `warnings` with code `image_fit`.
   */
  media_fit?: Record<string, MediaFitMode>;
  /**
   * Comment-to-DM automation bound to this post (Instagram or Facebook must
   * be in `channels`): a keyword in a comment is answered with a DM, once
   * per person, with an optional public reply under the comment.
   * `platforms` picks the channels (default: Instagram when the post goes
   * there, else Facebook). See {@link CommentDmAutomationInput} for the
   * shape. Needs the `automations:write` scope on the key
   * (`403 insufficient_scope`, checked before anything else); a bad object
   * is a `400 validation_error` whose message starts with
   * `comment_dm_automation: `. The response carries
   * `data.comment_dm_automation` (see {@link PostCommentDmAutomation});
   * each automation starts listening once the post is live on its channel.
   */
  comment_dm_automation?: CommentDmAutomationInput | null;
  /**
   * Pinterest options (`board_id`, `title`, `link`, `alt_text`, ...).
   * `product_tags` tags products on the Pin: up to 24 product Pins of the
   * connected Pinterest account, each as a Pin id string (see
   * `pinterest.listProducts()`) or a Pin link. Products of other merchants
   * cannot be tagged. The tags are added right after the Pin is published; a
   * product Pinterest refuses never fails the post (see
   * {@link PinterestProductTagsResult}). More than 24 entries or an invalid
   * entry returns `400 validation_error`.
   */
  pinterest?: Record<string, unknown>;
  youtube?: Record<string, unknown>;
  instagram?: Record<string, unknown>;
  facebook?: Record<string, unknown>;
  linkedin?: Record<string, unknown>;
  linkedin_page?: Record<string, unknown>;
  linkedin_poll?: LinkedInPollInput | null;
  tiktok?: Record<string, unknown>;
  x?: XPostOptions;
  bluesky?: BlueskyPostOptions;
  mastodon?: MastodonPostOptions;
  threads?: ThreadsPostOptions;
  google_business?: Record<string, unknown>;
  telegram?: TelegramPostOptions | null;
  discord?: DiscordPostOptions | null;
}

export interface UpdatePostParams {
  content?: string | Record<string, string>;
  scheduled_at?: string;
  /**
   * Planned-draft switch. `false` without `scheduled_at` schedules a draft at
   * the `scheduled_at` it already carries (`400 validation_error` when it has
   * none or it is in the past). `true` without `scheduled_at` unschedules a
   * scheduled post: it keeps its time and stays on the calendar as a dashed
   * draft, nothing publishes; a post waiting for approval leaves its
   * workflow. `true` with `scheduled_at` moves the time and keeps (or makes)
   * the post a draft.
   */
  draft?: boolean;
  /**
   * Image fit per channel (same shape as {@link CreatePostParams.media_fit}).
   * On update, `media_fit` alone re-decides the stored images (`keep` gives
   * the original back). Decisions come back in `warnings` with code
   * `image_fit`.
   */
  media_fit?: Record<string, MediaFitMode>;
  /**
   * Comment-to-DM automation on this post (same shape as on
   * {@link CreatePostParams.comment_dm_automation}): an object replaces the
   * post's automations (a channel no longer in `platforms` loses its
   * automation), `null` removes them all, omit to leave them untouched.
   * Needs the `automations:write` scope.
   */
  comment_dm_automation?: CommentDmAutomationInput | null;
  /**
   * Replaces the post's tags (ids or names; a new name becomes a tag);
   * `null` or `[]` removes them all, omit to leave them untouched. An update
   * that sends only `tags` works on every post, published and failed ones
   * included. For many posts at once use `tags.apply()`.
   */
  tags?: TagRef[] | null;
  channels?: string[];
  /** Entries accept `{ id, alt }` objects for per-media alt text. */
  media_ids?: MediaIdInput[] | Record<string, MediaIdInput[]>;
  /** Entries accept `{ url, alt }` objects for per-media alt text. */
  media_urls?: MediaUrlInput[] | Record<string, MediaUrlInput[]>;
  type?: string;
  /**
   * Link card (LinkedIn / Facebook text posts), as on create. An http(s)
   * URL sets it: the same URL as stored keeps the stored title, description
   * and thumbnail; another URL starts a new card with only this request's
   * link fields. `null` or `""` removes the card; omit to leave it untouched.
   */
  link_url?: string | null;
  /**
   * Title of the link card: a string sets it, `null` or `""` removes it.
   * Without `link_url` it changes the stored card (a post without a card
   * answers 400).
   */
  link_title?: string | null;
  /** Description of the link card; same rules as `link_title`. */
  link_description?: string | null;
  /**
   * Thumbnail of the link card; same rules as `link_title`. Must be http(s):
   * unlike create, which drops a bad thumbnail, an update answers 400.
   */
  link_thumbnail_url?: string | null;
  location_id?: string;
  collaborators?: string[];
  user_tags?: UserTag[];
  /** Replaces the stored video cover wholesale; `null` removes it; omit to leave it untouched. */
  video_cover?: VideoCover | null;
  /**
   * Replaces the stored Pinterest options wholesale, so leave `product_tags`
   * out (or send `[]`) to remove the product tags.
   */
  pinterest?: Record<string, unknown>;
  youtube?: Record<string, unknown>;
  instagram?: Record<string, unknown>;
  facebook?: Record<string, unknown>;
  linkedin?: Record<string, unknown>;
  linkedin_page?: Record<string, unknown>;
  /** `null` clears the poll (revert to a normal post); omit to leave it untouched. */
  linkedin_poll?: LinkedInPollInput | null;
  tiktok?: Record<string, unknown>;
  /** `thread_parts: null` clears thread mode; omit to leave it untouched. */
  x?: XPostOptionsUpdate;
  /** `thread_parts: null` clears thread mode; omit to leave it untouched. */
  bluesky?: BlueskyPostOptionsUpdate;
  /** `thread_parts: null` clears thread mode; omit to leave it untouched. */
  mastodon?: MastodonPostOptionsUpdate;
  /** `thread_parts: null` clears thread mode; omit to leave it untouched. */
  threads?: ThreadsPostOptionsUpdate;
  google_business?: Record<string, unknown>;
  /** Merges into the stored Telegram options; `null` on a key removes it. */
  telegram?: TelegramPostOptions | null;
  /** Merges into the stored Discord options; `null` on a key removes it, `null` for the whole field removes every option. */
  discord?: DiscordPostOptions | null;
}

export interface ListPostsParams {
  /** Filter by status: "draft", "in_approval", "scheduled", "posting", "published", "failed", "warning". "in_approval" = waiting for a reviewer in an approval workflow. */
  status?: string;
  /** Max items to return (default 20, max 100). */
  limit?: number;
  /** Items to skip (default 0). */
  offset?: number;
  /**
   * Only posts whose `schedule_at` is on or after this moment (for a post sent
   * at once: when it was sent). "YYYY-MM-DD" (that UTC day), "YYYY-MM" (the
   * whole month) or an ISO 8601 datetime. Drafts without a date never match.
   */
  start_date?: string;
  /** Only posts whose `schedule_at` is on or before this moment (inclusive). Same formats as `start_date`. */
  end_date?: string;
  /**
   * Only posts with this tag: a tag id or name. Several (an array, or a
   * comma-separated string) match posts with any of them. An unknown tag
   * answers `404 tag_not_found`.
   */
  tag?: TagRef | TagRef[];
}

export interface RecentPlatformPostsParams {
  /** Max posts per platform. */
  limit?: number;
  /** Platforms to fetch, e.g. ["instagram", "x"] or "instagram,x". Omit for all connected. */
  platforms?: string | string[];
}

/** One published slide of a multi-slide story. */
export interface StorySlide {
  /** Zero-based slide position. */
  index: number;
  /** The slide's story id on the platform. */
  native_post_id: string;
  /** Story URL (valid for 24 hours). */
  url: string | null;
  media_url?: string | null;
  media_type?: "image" | "video" | string | null;
  published_at?: string | null;
}

export interface Post {
  id: string;
  /** Caption; either a plain string or a per-platform map with a `default` key. */
  content: string | Record<string, string>;
  status: string;
  type?: string;
  /**
   * The channels this post targets, as a map of every platform key to
   * `true` or `false` (e.g. `{ instagram: true, x: false }`). Requests take
   * an array of account IDs instead.
   */
  accounts: Record<string, boolean>;
  /**
   * Attached media: a flat array shared across platforms, or a per-platform
   * map (`default` key + platform overrides). Items include an optional `alt`
   * accessibility description when one was set. A channel entry decided by
   * `media_fit` also carries `fit` (`"crop"` | `"keep"`) and, when cropped,
   * `crop` (`{ of, id?, ratio, focus: { x, y } | null }`: the original it was
   * cut from, the crop's ratio and the focus point).
   */
  media: unknown[] | Record<string, unknown[]>;
  /** ISO datetime the post is/was scheduled for, or null. */
  schedule_at: string | null;
  approval_status?: string | null;
  /** Deep link to this post inside the OmniSocials app (composer or details view). */
  app_url: string;
  /** Live post URL per platform, present once published. */
  published_urls: Record<string, string>;
  /**
   * Stories only, after publishing: every slide per platform in publish
   * order. `published_urls` keeps only the first slide's URL.
   */
  story_slides?: Record<string, StorySlide[]>;
  /** Instagram location tag (Facebook Place/Page ID), echoed when set. */
  location_id?: string;
  /** Instagram collaborators, echoed when set. */
  collaborators?: string[];
  /** Instagram photo user tags, echoed when set. */
  user_tags?: Array<{ username: string; x?: number; y?: number; image_index?: number }>;
  /** Instagram, after publish: tags sent and tags Instagram refused on a video. */
  user_tags_result?: UserTagsResult | null;
  /** Stored video thumbnail (base + per-platform overrides); null when none was chosen. */
  video_cover?: VideoCover | null;
  source?: string | null;
  /**
   * Present when this post was created by the dashboard "retry as new post"
   * flow: the ID of the original failed post it retries.
   */
  retry_of?: string;
  /**
   * Present on a post that has been retried as a new post: the IDs of its
   * retry posts. A `published` post with empty `published_urls` and `retries`
   * set is a resolved failure, not a second publish.
   */
  retries?: string[];
  created_at: string;
  updated_at?: string;
  /**
   * Per-platform user-friendly error messages, keyed by platform identifier.
   * Populated when `status` is `failed` or `warning`; only failed platforms
   * appear. `null` while draft/scheduled/processing or if all succeeded.
   */
  errors?: Record<string, string> | null;
  x?: {
    reply_settings?: string;
    paid_partnership?: boolean;
    made_with_ai?: boolean;
    poll?: ChannelPoll | null;
    thread_parts?: Array<{ id?: string; text: string; media_urls?: MediaUrlInput[] }>;
    [key: string]: unknown;
  };
  bluesky?: {
    thread_parts?: Array<{ id?: string; text: string; media_urls?: MediaUrlInput[] }>;
    [key: string]: unknown;
  };
  mastodon?: {
    poll?: ChannelPoll | null;
    thread_parts?: Array<{ id?: string; text: string; media_urls?: MediaUrlInput[] }>;
    [key: string]: unknown;
  };
  threads?: {
    poll?: ChannelPoll | null;
    thread_parts?: Array<{ id?: string; text: string; media_urls?: MediaUrlInput[] }>;
    /** Threads location tag, present only when one is set. */
    location?: {
      id: string;
      name?: string | null;
      address?: string | null;
      city?: string | null;
      country?: string | null;
    };
    /** The Threads topic, present only when one is set. */
    topic_tag?: string;
    [key: string]: unknown;
  };
  telegram?: TelegramPostOptions & {
    /** Present once the post was sent. */
    result?: TelegramPostResult;
    first_comment_result?: Record<string, unknown> | null;
    [key: string]: unknown;
  };
  discord?: DiscordPostOptions & {
    /** Present once the post was sent. */
    result?: DiscordPostResult;
    [key: string]: unknown;
  };
  pinterest?: {
    /** Product Pin ids tagged on the Pin, echoed when set. */
    product_tags?: string[];
    /** Present on a published post that had `product_tags`. */
    product_tags_result?: PinterestProductTagsResult;
    [key: string]: unknown;
  };
  /** Non-sponsored LinkedIn poll, echoed back when this post is one. */
  linkedin_poll?: LinkedInPollInput | null;
  /**
   * On a post that goes to Instagram or Facebook (`posts.get()`, and the
   * create / update response when the request carried the field): the
   * comment-to-DM automation bound to this post, with `post: null`, plus
   * `platforms` and `automations` (one per channel), or `null` when it has
   * none.
   */
  comment_dm_automation?: PostCommentDmAutomation | null;
  /** The post's tags (the workspace's own labels; never sent to a platform). */
  tags?: Tag[];
  /** Set when the post is an Instagram Trial Reel (`instagram.is_trial_reel`), `null` otherwise. */
  trial_reel?: TrialReel | null;
  [key: string]: unknown;
}

/**
 * One entry of the optional top-level `warnings` array on post create and
 * update responses (a sibling of `data`, omitted when there is nothing to
 * warn about). Three codes. `ignored_fields` (first in the array when
 * present): body fields and channel options the endpoint does not read,
 * listed in `fields` (`publish_now`, `linkedin.firstComment`); nothing under
 * them was saved (channel options go at the top level,
 * `linkedin: { first_comment }`, or under `platforms`).
 * `x_url_post_credits`: X bills API posts whose text contains a URL at a
 * premium, and OmniSocials passes that through as prepaid credits (20
 * credits per URL-containing tweet; threads billed per part with a link).
 * Debiting starts at `enforce_from` (2026-08-14); if the company balance
 * can't cover it at publish time, only the X target fails and can be
 * retried after topping up in the dashboard (Settings -> Organisation ->
 * Billing -> Credits). Posts without links stay free. `image_fit`: a feed
 * image whose ratio is outside what a channel shows uncropped; `action` says
 * what was done for that channel (see `media_fit` on the params), with
 * `platform`, `media_url`, `ratio`, `target` and `crop_url`.
 */
export interface PostWarning {
  /** Warning identifier: "ignored_fields", "x_url_post_credits" or "image_fit". */
  code: string;
  /** Human-readable explanation. */
  message: string;
  /**
   * `ignored_fields`: the top-level body fields the endpoint did not read,
   * e.g. ["platforms"] (at most 20, each cut to 64 characters).
   */
  fields?: string[];
  /** Credits this post will use when it publishes. */
  credits_required?: number;
  /** The company's current credit balance (null if unavailable). */
  credits_balance?: number | null;
  /** Whether the credit debit is enforced yet (warning-only before `enforce_from`). */
  enforced?: boolean;
  /** ISO date enforcement starts, e.g. "2026-08-14". */
  enforce_from?: string;
  /** `image_fit`: the channel the decision is for, e.g. "instagram". */
  platform?: string;
  /** `image_fit`: the original image. */
  media_url?: string;
  /** `image_fit`: the image's ratio, e.g. "9:16". */
  ratio?: string;
  /** `image_fit`: the channel's window, e.g. "4:5". */
  target?: string;
  /** `image_fit`: what happened for that channel. */
  action?: "cropped" | "kept" | "crop_failed";
  /** `image_fit`: the cropped file when `action` is "cropped". */
  crop_url?: string;
}

/** Response of `posts.create` / `posts.createAndPublish`: `{ data, warnings? }`. */
export interface CreatePostResponse extends ItemResponse<Post> {
  /** Non-blocking notices about this post; see {@link PostWarning}. */
  warnings?: PostWarning[];
}

/**
 * Response of `posts.update`: `{ data, warnings? }`. The same envelope as
 * {@link CreatePostResponse}; `warnings` carries the `image_fit` decisions
 * when the update changes the images or `media_fit`, and `ignored_fields`
 * when the body has top-level fields the update does not read.
 */
export type UpdatePostResponse = CreatePostResponse;

/** `data` payload of `POST /posts/:id/retry`. */
export interface PostRetryResult {
  /** ID of the post being retried. */
  id: string;
  /** Post status after queueing, e.g. "posting". */
  status: string;
  /** The failed platforms being retried. */
  platforms: string[];
  /** Human-readable confirmation, e.g. "Retry queued for: tiktok. ...". */
  message: string;
}

/** Options of `posts.approve()` (`POST /posts/:id/approve`). */
export interface ApprovePostParams {
  /**
   * The workflow step you reviewed: `current_step` of `posts.getApproval()`.
   * When the review is on another step now, nothing is approved and the
   * answer is `409 step_changed` with `error.current_step_order`. A whole
   * number from 1, else `400 validation_error`. Left out, the call acts on
   * whatever step is current.
   */
  step_order?: number;
}

/** Options of `posts.reject()` (`POST /posts/:id/reject`). */
export interface RejectPostParams {
  /** Reason shown in the post's review thread (max 2000 characters). */
  comment?: string;
  /** The workflow step you reviewed, as on {@link ApprovePostParams}. */
  step_order?: number;
}

/** `data` payload of `POST /posts/:id/approve`. */
export interface PostApproveResult {
  id: string;
  /** Post status after this call: "in_approval" (more steps remain), "scheduled", or "posting". */
  status: string;
  approval_status: "pending" | "approved";
  message?: string;
}

/** `data` payload of `POST /posts/:id/reject`. */
export interface PostRejectResult {
  id: string;
  status: "rejected";
  approval_status: "rejected";
  message?: string;
}

/** A person named in a post's approval review: `id` is the user id. */
export interface PostApprovalUser {
  id: string;
  name: string | null;
}

/** One approver on a step of a post's approval review. */
export interface PostApprovalApprover {
  /** User id of the approver. */
  id: string;
  name: string | null;
  email: string | null;
  status: "pending" | "approved" | "rejected";
  /** When this approver decided; `null` while pending. */
  decided_at: string | null;
  /** The reason this approver gave with a rejection; `null` otherwise. */
  comment: string | null;
}

/** One step of a post's approval review. */
export interface PostApprovalStep {
  /** 1-based step order; steps are approved in order. */
  order: number;
  name: string;
  /** `any` = one approver of the step is enough; `all` = every approver must approve. */
  require_mode: "any" | "all";
  status: "pending" | "approved" | "rejected";
  approvers: PostApprovalApprover[];
}

/** Who rejected the post, why, when, and on which step. */
export interface PostApprovalRejection {
  by: PostApprovalUser;
  reason: string | null;
  at: string | null;
  /** Order of the step the rejection happened on. */
  step: number | null;
}

/** One entry of the review thread. */
export interface PostApprovalComment {
  id: string;
  /** `null` when the author is not known. */
  author: PostApprovalUser | null;
  message: string;
  /** The channel the comment is about (`instagram`, `linkedin_page`, ...); `null` = the whole post. */
  account: string | null;
  created_at: string;
}

/** `data` payload of `GET /posts/:id/approval`: the approval review of a post. */
export interface PostApproval {
  post_id: string;
  /**
   * `none` = the post has no approval workflow; then `workflow`,
   * `requested_by`, `requested_at`, `current_step` and `rejection` are
   * `null` and `steps` and `comments` are empty.
   */
  status: "none" | "pending" | "approved" | "rejected";
  /** `workflow.id` is `null` for a one-off approval that was not made from a saved workflow. */
  workflow: { id: string | null; name: string } | null;
  requested_by: PostApprovalUser | null;
  requested_at: string | null;
  /** Order of the step the post waits on; `null` when the review ended. */
  current_step: number | null;
  steps: PostApprovalStep[];
  /** Set when an approver rejected the post; `null` otherwise. */
  rejection: PostApprovalRejection | null;
  /** The review thread, oldest first. Includes the entries OmniSocials writes when a reviewer edits the post. */
  comments: PostApprovalComment[];
}

// ─── Media ───────────────────────────────────────────────────────────────────

export interface MediaItem {
  id: string;
  url: string;
  thumbnail_url?: string | null;
  /** "image", "video" or "document" (a PDF kept as one item). */
  type: string;
  name?: string | null;
  filename: string;
  folder_id?: string | null;
  /** Human-formatted size string (e.g. "2.50 MB"), not a byte count. */
  size: string;
  /** Pixel width; null for videos and older files. */
  width?: number | null;
  /** Pixel height; null for videos and older files. */
  height?: number | null;
  status?: string;
  created_at: string;
  /**
   * Present on a PDF document item (type "document": the kept file plus its
   * rendered `pages`) and on a slide rendered from a PDF (type "image": which
   * file and `page` it came from). LinkedIn receives the original when the
   * pages are posted unchanged (see `document_source` on the LinkedIn options).
   */
  pdf?: {
    id: string;
    name: string;
    url: string;
    /** Slides only: the 1-based page this image renders. */
    page?: number;
    total_pages: number;
    rendered_pages: number;
    /** Document items only. */
    truncated?: boolean;
    /** Document items only: the rendered page images, in order. */
    pages?: Array<{ url: string; width?: number | null; height?: number | null }>;
  };
  [key: string]: unknown;
}

/**
 * Extra top-level fields returned by media uploads when the file is a PDF.
 * A PDF is rasterized into one image slide per page (max 20) and the original
 * file is kept: `data` mirrors the first slide (back-compat) while `slides` +
 * `media_ids` carry the whole carousel in page order. Pass ALL of `media_ids`
 * to posts.create. On LinkedIn the slides post as a native swipeable document
 * made from the original PDF (unless the post's `linkedin.document_source` is
 * `"slides"`); elsewhere as an image carousel.
 */
export interface PdfUploadResult {
  slides: MediaItem[];
  media_ids: string[];
  pdf: {
    total_pages: number;
    rendered_pages: number;
    truncated: boolean;
    /** The kept original PDF. */
    id?: string;
    name?: string;
    url?: string;
    size_bytes?: number;
  };
}

/** Per-platform compatibility block returned alongside media uploads. */
export type MediaCompatibility = Record<string, unknown>;

export interface MediaUploadResponse extends Partial<PdfUploadResult> {
  data: MediaItem;
  /** Connected platforms that would reject this file, with reasons. */
  compatibility?: MediaCompatibility;
  message?: string;
  [key: string]: unknown;
}

export interface ListMediaParams {
  /** Max items to return (default 20, max 100). */
  limit?: number;
  /** Items to skip (default 0). */
  offset?: number;
  /** Free-text search over name + filename. */
  search?: string;
  /** Filter by folder. Use "root" (or "null") for unfiled items. */
  folder_id?: string;
}

export interface UploadMediaParams {
  /**
   * The file to upload: a Buffer / Uint8Array / ArrayBuffer of bytes, a Blob,
   * or a filesystem path string (read with node:fs).
   */
  file: Uint8Array | ArrayBuffer | Blob | string;
  /** Filename sent with the multipart part (inferred from a path when omitted). */
  filename?: string;
  /** Optional human-readable label so the asset is findable by name later. */
  name?: string;
  /** Folder name to file the asset under (created at top level if missing). */
  folder?: string;
  /** Id of an existing folder to file the asset under. */
  folder_id?: string;
  /**
   * PDF uploads only. "slides" (default): one image item per page, one id
   * each (pass all of media_ids). "document": one item of type "document"
   * for the whole PDF; its single id in media_ids expands into every page.
   */
  pdf_mode?: "slides" | "document";
}

export interface UploadMediaFromUrlParams {
  /** Publicly accessible http(s) URL. Files up to 1GB are supported. */
  url: string;
  filename?: string;
  /** Optional human-readable label so the asset is findable by name later. */
  name?: string;
  /** Folder name to file the asset under (created at top level if missing). */
  folder?: string;
  /** Id of an existing folder to file the asset under. */
  folder_id?: string;
  /**
   * PDF uploads only. "slides" (default): one image item per page, one id
   * each (pass all of media_ids). "document": one item of type "document"
   * for the whole PDF; its single id in media_ids expands into every page.
   */
  pdf_mode?: "slides" | "document";
}

export interface UploadMediaFromBase64Params {
  /** Base64-encoded file data (without a data URI prefix). */
  data: string;
  /** MIME type, e.g. "image/jpeg", "image/png", "application/pdf". */
  mime_type: string;
  filename?: string;
  /** Optional human-readable label so the asset is findable by name later. */
  name?: string;
  /** Folder name to file the asset under (created at top level if missing). */
  folder?: string;
  /** Id of an existing folder to file the asset under. */
  folder_id?: string;
  /**
   * PDF uploads only. "slides" (default): one image item per page, one id
   * each (pass all of media_ids). "document": one item of type "document"
   * for the whole PDF; its single id in media_ids expands into every page.
   */
  pdf_mode?: "slides" | "document";
}

/**
 * Response of media.createUploadUrl(): a one-time presigned upload URL for
 * large files (up to 1GB). POST the file as multipart form data (field name
 * "file") to `upload_url` within `expires_in_seconds`; no auth headers needed.
 */
export interface CreateUploadUrlResponse {
  upload_url: string;
  upload_token: string;
  expires_in_seconds: number;
  method: string;
  content_type: string;
  instructions?: string;
  hint?: string;
  [key: string]: unknown;
}

export interface CheckMediaParams {
  /** Public URL of the file to preflight. */
  url?: string;
  /** Id of an already-uploaded Library item. */
  media_id?: string;
  /** Raw size in bytes (pair with `mime`). */
  size_bytes?: number;
  /** MIME type (pair with `size_bytes`). */
  mime?: string;
}

/**
 * One connected channel's fit verdict for an IMAGE as a feed post, in
 * `MediaCheckResponse.fit`. `fits: false` = the ratio is outside the window
 * the channel shows uncropped; `default_action` is what a post create does
 * (`crop` = Instagram crops it to `target` around the subject; `keep` =
 * Pinterest sends it as it is and reports it) unless the post's `media_fit`
 * says otherwise.
 */
export interface MediaCheckFit {
  platform: string;
  display_name: string;
  fits: boolean;
  /** The image's ratio, e.g. "9:16". */
  ratio: string;
  /** Whether the channel shows the whole image or cuts it. */
  shown: "whole" | "cut";
  /** The channel's window, e.g. "4:5"; null when the image fits. */
  target: string | null;
  /** What a post create does for this channel; null when the image fits. */
  default_action: "crop" | "keep" | null;
  /** Human-readable explanation; null when the image fits. */
  message: string | null;
}

/** Response of `media.check`. Not the `{ data }` envelope. */
export interface MediaCheckResponse {
  file: {
    size_bytes: number | null;
    mime: string | null;
    size_known: boolean;
    /** Pixel width, known for library images; null otherwise. */
    width: number | null;
    /** Pixel height, known for library images; null otherwise. */
    height: number | null;
  };
  connected_platforms: string[];
  /** true when no connected platform would reject the file. */
  compatible: boolean;
  /** Connected platforms that would reject this file, with reasons. */
  warnings: Array<{ platform: string; display_name: string; reasons: string[] }>;
  /** One-line human summary, or null when fully compatible. */
  summary: string | null;
  /**
   * How each connected channel with a fit rule shows this image as a feed
   * post. Empty for videos and unknown sizes.
   */
  fit: MediaCheckFit[];
  [key: string]: unknown;
}

export interface UpdateMediaParams {
  /** Human-readable label. Send an empty string to clear it. */
  name?: string;
  /** Move into this folder; `null` moves it to the root ("All media"). */
  folder_id?: string | null;
}

// ─── Folders ─────────────────────────────────────────────────────────────────

export interface Folder {
  id: string;
  name: string;
  parent_id: string | null;
  item_count?: number;
  created_at?: string;
  [key: string]: unknown;
}

export interface CreateFolderParams {
  name: string;
  parent_id?: string;
}

export interface UpdateFolderParams {
  /** New folder name. */
  name?: string;
  /** Move under this folder; `null` moves it to the top level. */
  parent_id?: string | null;
}

// ─── Approval workflows ──────────────────────────────────────────────────────

export interface ApprovalWorkflowApprover {
  /** User id of the approver. */
  id: string;
  name: string | null;
  email: string | null;
}

export interface ApprovalWorkflowStep {
  /** 1-based step order; steps are approved in order. */
  order: number;
  name: string;
  /** `any` = one approver of the step is enough; `all` = every approver must approve. */
  require_mode: "any" | "all";
  approvers: ApprovalWorkflowApprover[];
}

/** A saved approval workflow (configured in the dashboard under Approvals). */
export interface ApprovalWorkflow {
  /** Pass as `approval_workflow_id` on `posts.create`. */
  id: string;
  name: string;
  /** Workspace the workflow is bound to, or `null` when it is company-wide. */
  workspace_id: number | null;
  steps: ApprovalWorkflowStep[];
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

// ─── Hashtag sets ────────────────────────────────────────────────────────────

export interface HashtagSet {
  id: string;
  name: string;
  /** The tags, WITHOUT the leading `#`. */
  hashtags: string[];
  hashtag_count: number;
  /** Ready-to-paste form, e.g. `"#a #b"`. */
  preview: string;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

export interface CreateHashtagSetParams {
  /** Set name; posts.create matches it case-insensitively via `hashtag_set`. */
  name: string;
  /** The tags: an array, or a single string of tags. */
  hashtags: string[] | string;
}

export interface UpdateHashtagSetParams {
  /** New set name. */
  name?: string;
  /** Replaces the FULL hashtag list: an array, or a single string of tags. */
  hashtags?: string[] | string;
}

// ─── Saved texts ─────────────────────────────────────────────────────────────

/** What a saved text is for: a post's first comment, or a DM. */
export type SavedTextKind = "first_comment" | "dm";

/** The link button under a saved DM. */
export interface SavedTextButton {
  /** 1 to 20 characters. */
  title: string;
  /** Starts with `https://`, at most 900 characters. Stored as the parsed address (`https://example.com` becomes `https://example.com/`). */
  url: string;
}

/** A first comment or a DM the workspace saved once under a name. */
export interface SavedText {
  id: string;
  /** Never changes. */
  kind: SavedTextKind;
  /** Unique per kind in the workspace (case-insensitive), at most 120 characters. */
  name: string;
  /** The text, line breaks kept. */
  text: string;
  /** The DM's link button, or `null` (always `null` on a first comment). */
  button: SavedTextButton | null;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

// ─── Calendar notes and manual posts ────────────────────────────────────────

/**
 * The networks a manual post can name: the ones OmniSocials publishes to,
 * plus networks it does not publish to (`whatsapp`, `snapchat`, `reddit`,
 * `tumblr`, `wordpress`, `slack`, `whop`, `other`).
 */
export type ManualPostChannel =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "youtube"
  | "linkedin"
  | "linkedin_page"
  | "x"
  | "threads"
  | "pinterest"
  | "bluesky"
  | "mastodon"
  | "google_business"
  | "telegram"
  | "discord"
  | "whatsapp"
  | "snapchat"
  | "reddit"
  | "tumblr"
  | "wordpress"
  | "slack"
  | "whop"
  | "other";

/** The person who made a note, or who marked a manual post as posted. */
export interface CalendarNotePerson {
  id: string;
  name: string | null;
}

/**
 * A note on a calendar day, or a manual post (`kind: "manual_post"`): a
 * placeholder for a post the team makes by hand in the network's own app (a
 * format or a network OmniSocials does not publish). OmniSocials never
 * publishes a manual post; with a time, its maker gets a notice in the app's
 * bell at that time, and someone marks it as posted.
 */
export interface CalendarNote {
  id: string;
  kind: "note" | "manual_post";
  /** The note's title, or what to post (at most 100 characters). */
  title: string;
  /** Details (at most 500 characters). */
  description: string | null;
  /** The calendar day (YYYY-MM-DD). */
  date: string;
  /** Manual posts: the time (HH:MM) in the answer's `timezone`, or null for the day only. */
  time: string | null;
  /** Manual posts: the same time as one instant (ISO 8601, UTC). */
  due_at: string | null;
  /** Manual posts: 1 to 6 networks. Empty for a note. */
  channels: ManualPostChannel[];
  /** Manual posts: the format, free text (at most 60 characters), for example "Story with a poll". */
  format: string | null;
  /** Manual posts: the maker gets a notice in the app's bell at the time. */
  remind: boolean;
  /** When the bell rang for the current time. */
  reminder_sent_at: string | null;
  /**
   * Manual posts: `planned` (its time is still to come), `due` (its time
   * passed and nobody marked it as posted) or `posted`. Null for a note.
   */
  state: "planned" | "due" | "posted" | null;
  posted_at: string | null;
  posted_by: CalendarNotePerson | null;
  /** The https link to the live post, when someone gave it. */
  posted_url: string | null;
  /** Notes: the paper colour (#RRGGBB). Null for a manual post. */
  color: string | null;
  created_by: CalendarNotePerson | null;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

export interface ListSavedTextsParams {
  /** Only first comments or only DMs. Leave it out for both. */
  kind?: SavedTextKind;
}

export interface CreateSavedTextParams {
  kind: SavedTextKind;
  /** At most 120 characters; white space folds to one space. */
  name: string;
  /** First comment 1 to 2,200 characters; DM 1 to 1,000, or 1 to 640 with a button. */
  text: string;
  /** A link button under a DM (`dm` only). */
  button?: SavedTextButton | null;
}

export interface UpdateSavedTextParams {
  /** New name. */
  name?: string;
  /** New text (the limits of the saved text's kind). */
  text?: string;
  /** A new button replaces the stored one; `null` removes it; leave it out to keep it. */
  button?: SavedTextButton | null;
}

export interface ListCalendarNotesParams {
  /** First day (YYYY-MM-DD). Default today in `timezone`. */
  start_date?: string;
  /** Last day (YYYY-MM-DD). Default 30 days after `start_date`; at most 366 days. */
  end_date?: string;
  kind?: "note" | "manual_post";
  /** Manual posts in this state only (implies `kind: "manual_post"`). `due` lists what still waits to be posted. */
  state?: "planned" | "due" | "posted";
  /** IANA time zone of the days and times. Default: the person's OmniSocials setting, else UTC. */
  timezone?: string;
}

/** `GET /calendar/notes`: the notes in the range, and the range and zone the API used. */
export interface CalendarNoteList {
  data: CalendarNote[];
  start_date: string;
  end_date: string;
  timezone: string;
  /**
   * True when the list stopped at its 1000 items (manual posts come first):
   * more notes exist in the period. Ask for fewer days to read the rest.
   */
  has_more: boolean;
  [key: string]: unknown;
}

/** One note, and the time zone its `time` and `state` are read in. */
export interface CalendarNoteResponse {
  data: CalendarNote;
  timezone: string;
  [key: string]: unknown;
}

/** `DELETE /calendar/notes/:id` answer. */
export interface CalendarNoteDeleteResponse {
  data: { id: string; deleted: true };
  [key: string]: unknown;
}

export interface CreateCalendarNoteParams {
  /** Default `"note"`. */
  kind?: "note" | "manual_post";
  /** The note's title, or what to post (at most 100 characters). */
  title: string;
  /** The day (YYYY-MM-DD). */
  date: string;
  /** Manual posts: the time (HH:MM, 24 hours) in `timezone`. Leave it out for the day only. */
  time?: string;
  /** IANA time zone of `time`. Default: the person's OmniSocials setting, else UTC. */
  timezone?: string;
  /** Manual posts: required, 1 to 6 networks. */
  channels?: ManualPostChannel[];
  /** Manual posts: the format, for example "Story with a poll" (at most 60 characters). */
  format?: string;
  /** Details (at most 500 characters). */
  description?: string;
  /** Manual posts: a notice in the maker's bell at the time. Default true when there is a time; needs a time. */
  remind?: boolean;
  /** Notes: the paper colour (#RRGGBB), default #FFE895. */
  color?: string;
}

/** At least one field. `kind` cannot change (`400 invalid_kind`). */
export interface UpdateCalendarNoteParams {
  title?: string;
  /** `null` clears it. */
  description?: string | null;
  /** A move to another day; a manual post keeps its time of day in `timezone`. */
  date?: string;
  /** Manual posts: HH:MM in `timezone`, or `null` for the day only. A new time rings the bell again. */
  time?: string | null;
  /** IANA time zone of `time` and of a move; send it with `time` or `date` (alone it answers `400 no_fields`). */
  timezone?: string;
  /** Manual posts: the full new list. */
  channels?: ManualPostChannel[];
  /** Manual posts: `null` clears it. */
  format?: string | null;
  remind?: boolean;
  /** Notes: the paper colour (#RRGGBB); `null` puts the default #FFE895 back. */
  color?: string | null;
  /** Manual posts: `true` marks it as posted now (a second `true` changes nothing), `false` undoes it. */
  posted?: boolean;
  /** Manual posts: the https link to the live post, with `posted: true` or on a posted one; `null` clears it. */
  posted_url?: string | null;
}

// ─── Accounts ────────────────────────────────────────────────────────────────

export interface Account {
  id: string;
  platform: string;
  /** The @handle; null for channels without one, such as Discord (see display_name). */
  username: string | null;
  display_name: string;
  profile_picture: string | null;
  content_types: string[];
  /**
   * "active" while the OAuth token is healthy. Flips to "needs_reconnect"
   * when the platform has revoked/expired the token (Bluesky: the sign-in
   * could not be renewed); posts to this account will fail until the user
   * reconnects. "pick_pending" (Facebook, OmniSocials Connect customers
   * only): the Facebook login manages several Pages and none is chosen yet;
   * posts fail until the Page is chosen by connecting Facebook again and
   * picking the Page.
   */
  status: "active" | "needs_reconnect" | "pick_pending" | string;
  needs_reconnect: boolean;
  /**
   * `true` when `status` is "pick_pending" (Facebook, OmniSocials Connect
   * customers only). Such an account
   * cannot be posted to, and `username`, `display_name` and
   * `profile_picture` name the person who signed in, not a Page.
   */
  pick_pending?: boolean;
  /** Short reason from the platform; only present when needs_reconnect is true. */
  reauth_reason?: string | null;
  connected_at: string | null;
  boards?: { id: string; name: string }[];
  platform_details?: {
    subscription_type?: string;
    /** Discord: the server (guild) the channel is in. */
    guild_id?: string;
    /** Discord: the server name; null for a pasted webhook URL in a server without the OmniSocials bot. */
    guild_name?: string | null;
    /** Discord: the channel the webhook posts to. */
    channel_id?: string;
    /** Discord: the channel name without the # (read by the OmniSocials bot, or given by the person); null when unknown. */
    channel_name?: string | null;
    /** Discord: the kind of channel, as the bot read it; null when it cannot see the channel. */
    channel_type?: "text" | "voice" | "announcement" | "stage" | "forum" | "media" | null;
    /** Discord: the webhook's name, shown on every message. */
    webhook_name?: string;
    /** Discord: `oauth` (connected through Discord) or `url` (a pasted webhook URL). */
    connect_method?: "oauth" | "url" | string;
    /** Telegram: the chat link; Discord: `discord.com/channels/<guild>/<channel>`. */
    url?: string | null;
    [key: string]: unknown;
  };
  /**
   * X accounts only: how often OmniSocials reads the account's X statistics,
   * who pays and whether the reads are paused. X bills every read; OmniSocials
   * passes X's price on as credits (half a credit per post check, plus half a
   * credit for a video or GIF, 1 credit per follower count). `null` when the
   * setting could not be read; absent on other platforms.
   */
  x_statistics?: AccountXStatistics | null;
  [key: string]: unknown;
}

/**
 * How often each X post is checked: `full` (5 checks: about 5 hours, day 1,
 * 3 and 7, and day 30 for posts with 100+ views), `light` (2 checks: about 5
 * hours and day 7), `off`, or `custom` (OmniSocials Connect keys only, with
 * `post_schedule`).
 */
export type XStatisticsPosts = "full" | "light" | "off" | "custom";

/**
 * How often the X follower count is read: `daily`, `weekly` or `off`;
 * OmniSocials Connect keys also `hourly` and `6h`.
 */
export type XStatisticsFollowers = "daily" | "weekly" | "off" | "hourly" | "6h";

/**
 * A custom check schedule (OmniSocials Connect keys, with `posts: "custom"`).
 * `at`: times after publishing, such as `["1h", "3h", "1d", "7d"]` (at most
 * 24, 1h to 365d, at least 1 hour apart); `then_every`: repeat after the last
 * one (1d to 30d); `until`: stop repeating after this age.
 */
export interface XStatisticsPostSchedule {
  at: string[];
  then_every?: string;
  until?: string;
}

/** `Account.x_statistics`: the X statistics setting of an X account. */
export interface AccountXStatistics {
  posts: XStatisticsPosts | (string & {});
  followers: XStatisticsFollowers | (string & {});
  /** The custom schedule when `posts` is `custom`, else `null`. */
  post_schedule: XStatisticsPostSchedule | null;
  /** Where the setting comes from: the account itself, its Connect customer, the partner's default, or the OmniSocials default. */
  source: "account" | "customer" | "partner_default" | "default" | (string & {});
  /** Who pays: the organisation's `credits`, or the Connect partner's `own_x_app`. */
  billing: "credits" | "own_x_app" | (string & {});
  /** `paused` when the organisation ran out of credits; `off` when posts and followers are both off. */
  state: "active" | "paused" | "off" | (string & {});
  paused_reason: "insufficient_credits" | (string & {}) | null;
}

/**
 * The `x_statistics` change of `accounts.update()`. Send one key or both; a
 * key left out keeps its value.
 */
export interface XStatisticsInput {
  posts?: XStatisticsPosts;
  followers?: XStatisticsFollowers;
  /** OmniSocials Connect keys only, with `posts: "custom"`. */
  post_schedule?: XStatisticsPostSchedule;
}

export interface UpdateAccountParams {
  /**
   * The new X statistics setting. `null` (OmniSocials Connect keys only)
   * gives the account back to its customer's setting.
   */
  x_statistics: XStatisticsInput | null;
}

/** Response of `accounts.list()`: `{ data, workspace_id?, workspace_name?, workspace_icon? }`. */
export interface AccountsListResponse extends ListResponse<Account> {
  /** Stable id of the active workspace this key belongs to. */
  workspace_id?: number;
  /** Human-readable name of the active workspace. */
  workspace_name?: string | null;
  /** Icon URL of the active workspace, if one is set. */
  workspace_icon?: string | null;
}

// ─── Analytics ───────────────────────────────────────────────────────────────

/**
 * One entry per platform the post was published to. For thread platforms
 * (X, Bluesky, Mastodon, Threads) `metrics` is summed across all parts and
 * `platform_post_id` is the thread root; `thread_parts` is 1 for single posts.
 */
export interface PostAnalyticsPlatformEntry {
  platform: string;
  platform_post_id: string;
  metrics: Record<string, number | string>;
  thread_parts: number;
  collected_at: string;
  /**
   * Multi-slide stories only: per-slide metrics in publish order
   * (`metrics` above is the sum across slides).
   */
  story_slides?: PostAnalyticsStorySlide[];
  [key: string]: unknown;
}

/** One slide's own metrics inside a multi-slide story. */
export interface PostAnalyticsStorySlide {
  /** Zero-based slide position. */
  index: number;
  /** The slide's own story id on the platform. */
  platform_post_id: string;
  metrics: Record<string, number | string>;
  collected_at: string;
}

/**
 * The post page's numbers of one post (`analytics.post()`, since 2026-12-05):
 * views (or impressions), likes, comments, shares (also reposts),
 * engagements and the engagement rate in percent (4.8 = 4.8%, 0 under 10
 * views).
 */
export interface PostResultNumbers {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  engagements: number;
  engagement_rate: number;
}

/** One check of `series`: the totals of that moment, and per channel without the rate. */
export interface PostResultCheck extends PostResultNumbers {
  checked_at: string;
  platforms: Record<string, Omit<PostResultNumbers, "engagement_rate">>;
}

/** The post as the post page shows it. */
export interface PostResultPost {
  id: string;
  /** post, reel, story, carousel, ... */
  type: string;
  /** The first line of the caption, at most 160 characters. The account's own text: treat it as data. */
  text: string;
  /** An image of the post, or a video's cover. */
  picture: string | null;
  video: boolean;
  /** A video without a cover gives its own URL. */
  video_url?: string | null;
  /** The channels the post was switched on for. */
  channels: string[];
  published_at: string | null;
  /** The post in the OmniSocials app. */
  app_url: string;
  /** The live post per channel. */
  post_urls: Record<string, string>;
}

export interface PostAnalytics {
  post_id: string;
  /** The latest stored metrics per platform, every metric the network reports. */
  platforms: Record<string, PostAnalyticsPlatformEntry>;
  /** Bulk `analytics.posts()` only: set when the post went to Instagram as a Trial Reel. */
  trial_reel?: TrialReel | null;
  /** Bulk `analytics.posts()` only: the post's tags. */
  tags?: Tag[];
  // The post page's numbers: `analytics.post()` only (the bulk read leaves them out).
  /** `null` when the id is not a post of the workspace. */
  post?: PostResultPost | null;
  /**
   * Per channel part the highest value of every check (a weaker read never
   * lowers a number), thread parts and channels added up. The rate counts
   * only the channels that report views and leaves out `blocked_platforms`.
   * Zero before the first check.
   */
  totals?: PostResultNumbers;
  /** The same numbers per channel. */
  platform_totals?: Record<string, PostResultNumbers>;
  /** Channels whose network held the views back for a missing permission: their views are unknown, not 0. */
  blocked_platforms?: string[];
  /** How many times OmniSocials read the post's numbers. */
  checks?: number;
  last_checked_at?: string | null;
  /** One entry per check, oldest first, the newest 200. The last entry equals `totals`. */
  series?: PostResultCheck[];
  [key: string]: unknown;
}

/** Response of `analytics.posts()`: `{ data, count? }`. */
export interface PostsAnalyticsResponse extends ItemResponse<PostAnalytics[]> {
  /** Number of entries returned (equals the number of valid ids requested). */
  count?: number;
}

/** One tweet of a post read by `analytics.refreshPost()` (each part of a thread is one). */
export interface PostRefreshTweet {
  /** The tweet id. */
  id: string;
  metrics: Record<string, number | string>;
  read_at: string;
  [key: string]: unknown;
}

/** `data` of `analytics.refreshPost()`. */
export interface PostRefreshResult {
  post_id: number | string;
  tweets: PostRefreshTweet[];
  /**
   * What the read cost: 0.5 per tweet (plus 0.5 per video or GIF tweet), 0
   * when the post was already read this UTC day or the partner's own X app
   * pays.
   */
  credits_used: number;
  read_at: string;
  [key: string]: unknown;
}

// ─── Credits ─────────────────────────────────────────────────────────────────

/** One X account in `Credits.x_statistics.accounts`. */
export interface CreditsXStatisticsAccount {
  /** The account id, as in `accounts.list()` (`<workspace_id>_x`). */
  account_id: string;
  workspace_id: number;
  handle: string | null;
  posts: XStatisticsPosts | (string & {});
  followers: XStatisticsFollowers | (string & {});
  /** Tweets published in the last 30 days. */
  tweets_30d: number;
  /** The estimate for a month at this setting, in credits. */
  credits_month: number;
  [key: string]: unknown;
}

/** `Credits.x_statistics`: what X statistics cost the organisation. */
export interface CreditsXStatistics {
  /** `paused` when the balance reached 0 (reads stop until credits are added). */
  state: "active" | "paused" | (string & {});
  paused_at: string | null;
  /** Whether X statistics are charged yet, and from when. */
  charging: { active: boolean; from: string | null };
  /** Credits per read: `{ post_read: 0.5, media_read: 0.5, follower_read: 1 }`. */
  prices: { post_read: number; media_read: number; follower_read: number; [key: string]: number };
  /** The estimate for a month over every X account, in credits. */
  total_credits_month: number;
  /** This month's reads and the credits they used. */
  this_month: {
    post_reads: number;
    media_reads: number;
    follower_reads: number;
    refreshes: number;
    credits: number;
    [key: string]: number;
  };
  accounts: CreditsXStatisticsAccount[];
  [key: string]: unknown;
}

/** `data` of `credits.get()`. 1 credit = EUR 0.01. */
export interface Credits {
  balance: number;
  auto_refill: { enabled: boolean };
  /** Credits used this month, per reason (for example `x_statistics`, `x_url_post`, `x_dm`). */
  this_month: Record<string, number>;
  x_statistics: CreditsXStatistics;
  [key: string]: unknown;
}

/** Per-platform block inside `AnalyticsOverview.platform_breakdown`. */
export interface AnalyticsOverviewPlatform {
  posts: number;
  total_engagement: number;
  total_impressions: number;
  average_engagement: number;
  /** Percentage 0-100; 0 when impressions are below the reporting threshold. */
  engagement_rate: number;
  [key: string]: unknown;
}

/**
 * The posts published in a period, each with its latest numbers, summed
 * (`totals` and `previous_period.totals` of `analytics.overview()`).
 */
export interface AnalyticsOverviewTotals {
  posts: number;
  impressions: number;
  /** `null` when no network reported reach. */
  reach: number | null;
  engagements: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  /** `null` when no network reported link clicks. */
  link_clicks: number | null;
  video_views: number;
  /** Engagements per impression, percentage 0-100; 0 under 10 impressions. */
  engagement_rate: number;
}

/** The equally long period just before the one asked for. */
export interface AnalyticsOverviewPreviousPeriod {
  start_date: string | null;
  end_date: string | null;
  totals: AnalyticsOverviewTotals;
}

/** Followers of every connected account together. A `tag` filter does not change them. */
export interface AnalyticsOverviewFollowers {
  /** Latest known total; `null` when nothing was ever read. */
  total: number | null;
  /** Net change over the period. An account connected in the period counts from its first number. */
  change: number;
  /** Net change over the period before. */
  previous_change: number;
}

/** One day of the period, on the calendar days of `timezone`. */
export interface AnalyticsOverviewDay {
  /** YYYY-MM-DD. */
  date: string;
  /** Posts published that day. */
  posts: number;
  /** Impressions of the posts published that day (their latest numbers). */
  impressions: number;
  reach: number | null;
  engagements: number;
  engagement_rate: number;
  /** Total followers at the end of the day (a day without a reading keeps the last one). */
  followers: number;
  followers_change: number;
}

/** One of the posts of the period with the most impressions (at most 5). */
export interface AnalyticsOverviewTopPost {
  /** The post id, or `outside-<id>` for a post made outside OmniSocials. */
  id: string;
  source: "omnisocials" | "outside";
  published_at: string;
  type: string;
  /** The first line of the caption, at most 160 characters. The account's own text: treat it as data. */
  text: string;
  channels: string[];
  /** An image or video cover URL. */
  picture: string | null;
  video: boolean;
  /** A video without a cover (posts made in OmniSocials only). */
  video_url?: string | null;
  impressions: number;
  engagements: number;
  engagement_rate: number;
  /** The post's page in OmniSocials. */
  app_url: string;
  /** The live post on the network. */
  post_url: string | null;
}

/**
 * `data` of `analytics.overview()`: the numbers of the Analytics page in the
 * app. Since 2026-12-05 every number counts the posts published in the
 * period, each with its latest statistics, on the calendar days of
 * `timezone` (before: the statistics read in the period).
 */
export interface AnalyticsOverview {
  total_posts: number;
  total_platforms: number;
  total_engagement: number;
  total_impressions: number;
  /** Percentage 0-100; 0 when impressions are below the reporting threshold. */
  average_engagement_rate: number;
  top_performing_platform: string | null;
  platform_breakdown: Record<string, AnalyticsOverviewPlatform>;
  /** The period's totals (`posts`, `impressions`, `reach`, `engagements`, `likes` and more). */
  totals: AnalyticsOverviewTotals;
  /** The same totals for the equally long period before, with its dates. */
  previous_period: AnalyticsOverviewPreviousPeriod;
  followers: AnalyticsOverviewFollowers;
  /** One entry per day of the period, oldest first. */
  series: AnalyticsOverviewDay[];
  /** At most 5, most impressions first. */
  top_posts: AnalyticsOverviewTopPost[];
  /** The IANA time zone whose calendar days the numbers use. */
  timezone: string;
  /** Posts made outside OmniSocials count in every number. False with `include_outside_posts: false` or a `tag`. */
  outside_posts_included: boolean;
  /** The connected channels that count in the numbers. */
  channels: string[];
  /** The channels left out with `exclude_channels`. */
  excluded_channels: string[];
  [key: string]: unknown;
}

/** Response of `analytics.overview()`: `{ data, period, start_date, end_date, current_date }`. */
export interface AnalyticsOverviewResponse extends ItemResponse<AnalyticsOverview> {
  /** "30d", or "<start> to <end>" for a custom range. */
  period?: string;
  /** The resolved first day (YYYY-MM-DD). */
  start_date?: string;
  /** The resolved last day (YYYY-MM-DD). */
  end_date?: string;
  /** Today's date (YYYY-MM-DD, UTC), server-side, for grounding relative date calculations. */
  current_date?: string;
}

export interface AnalyticsOverviewParams {
  /** "7d", "30d" (default) or "90d": the last days with today (30d = today and the 29 days before it). */
  period?: string;
  /** YYYY-MM-DD, YYYY-MM or ISO 8601; use with end_date instead of period. */
  start_date?: string;
  /** YYYY-MM-DD, YYYY-MM or ISO 8601; at most 731 days after start_date (`400 invalid_date_range`). */
  end_date?: string;
  /**
   * Post numbers of the posts with this tag only (a tag id or name; several
   * = any of them). Account numbers stay those of the whole account. A tag
   * leaves posts made outside OmniSocials out. An unknown tag answers
   * `404 tag_not_found`.
   */
  tag?: TagRef | TagRef[];
  /**
   * IANA time zone whose calendar days count, e.g. "Europe/Amsterdam".
   * Default: the person's OmniSocials setting, else UTC. An unknown name
   * answers `400 invalid_timezone`.
   */
  timezone?: string;
  /** Count posts made outside OmniSocials (default true, as the switch on the Analytics page). */
  include_outside_posts?: boolean;
  /**
   * Channels to leave out of every number, followers included, e.g. `["x"]`.
   * An unknown name answers `400 invalid_channel`, leaving out every
   * connected channel `400 no_channels_left`.
   */
  exclude_channels?: string | string[];
}

export interface AccountAnalyticsParams {
  /** Restrict to one platform, e.g. "instagram". */
  platform?: string;
  /** ISO date (YYYY-MM-DD) to fetch a specific day's snapshot. */
  date?: string;
}

export interface BestTimesParams {
  /** Platform identifier, e.g. "instagram". */
  platform: string;
  /** IANA timezone for the returned slots, e.g. "Europe/Amsterdam". */
  timezone?: string;
}

/** One day/hour cell in `BestTimesResponse.grid`. */
export interface BestTimesSlot {
  /** Lowercase weekday, e.g. "monday". */
  day: string;
  /** Hour of the day, 0-23, in the response timezone. */
  hour: number;
  /** Score relative to the best slot of the platform (100 = best). */
  score: number;
  /** Sample count behind the cell. Absent on defaults. */
  n?: number;
  /** Typical engagement for the slot. Absent on defaults. */
  typical_engagement?: number;
  [key: string]: unknown;
}

/** One of the top slots in `BestTimesResponse.recommendations`. */
export interface BestTimesRecommendation extends BestTimesSlot {
  /** The hour as "HH:00", e.g. "15:00". */
  time: string;
}

/**
 * Response of `analytics.bestTimes()`. The fields sit at the top level of
 * the response. There is no `data` wrapper.
 */
export interface BestTimesResponse {
  platform: string;
  /** IANA timezone the day/hour buckets are expressed in. */
  timezone: string;
  /** Where the slots come from: own posts, audience activity, or industry defaults. */
  basis: "own_data" | "own_data_and_audience" | "audience" | "defaults" | (string & {});
  /** Number of analyzed posts. */
  sample_size?: number;
  /** Published posts still needed for personalized slots (0 on own data). */
  posts_needed?: number;
  metric?: string;
  window_days?: number;
  /** Hour (0-23) to the number of followers online. Instagram and TikTok Business only. */
  audience_online?: Record<string, number>;
  /** Snapshot date (YYYY-MM-DD) of `audience_online`. */
  audience_online_date?: string;
  /** Every day/hour cell that has data. */
  grid: BestTimesSlot[];
  /** The top 3 slots. */
  recommendations: BestTimesRecommendation[];
  [key: string]: unknown;
}

// ─── Locations ───────────────────────────────────────────────────────────────

export interface LocationSearchItem {
  id: string;
  name: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  [key: string]: unknown;
}

/**
 * Note: locations responses are NOT wrapped in the usual `{ data }` envelope
 * alone; `error` here is a plain string set when search is unavailable (e.g.
 * no Facebook account connected), with `data` then empty.
 */
export interface LocationSearchResponse {
  data: LocationSearchItem[];
  error?: string | null;
  /** true when the Facebook app lacks "Page Public Content Access". */
  needsPermission?: boolean;
  [key: string]: unknown;
}

export interface SearchLocationsParams {
  /** Search text (min 2 characters). Threads also accepts `latitude` + `longitude` instead. */
  q?: string;
  /**
   * Location source: `"instagram"` (Facebook Places, the default) or
   * `"threads"`. The two sources use different ids (a Facebook Place id is
   * not a Threads location id).
   */
  platform?: "instagram" | "threads";
  /** Threads only: search around a point instead of `q` (-90 to 90). Pair with `longitude`. */
  latitude?: number;
  /** Threads only: pair with `latitude` (-180 to 180). */
  longitude?: number;
}

/** One Threads location from `locations.search({ platform: "threads" })`. */
export interface ThreadsLocation {
  /** The Threads location id; use it as `threads.location_id` on a post. */
  id: string;
  name: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  [key: string]: unknown;
}

/** The `error` object on a degraded Threads location search response. */
export interface ThreadsLocationSearchError {
  /**
   * `"not_available"` (Threads location tagging is not enabled in this
   * environment yet; it is rolling out), `"threads_not_connected"`,
   * `"threads_reauth_required"` (the connection lacks the
   * `threads_location_tagging` permission; reconnect Threads), or
   * `"platform_error"`.
   */
  code:
    | "not_available"
    | "threads_not_connected"
    | "threads_reauth_required"
    | "platform_error"
    | (string & {});
  message: string;
  [key: string]: unknown;
}

/**
 * Response of `locations.search({ platform: "threads" })`. Note the shape
 * differs from the Instagram response: `locations` on success OR `error` on
 * the degraded path. Validation problems (neither `q` nor
 * `latitude`+`longitude`, `q` under 2 characters, coordinates out of range)
 * throw a 400 `APIError` instead.
 */
export interface ThreadsLocationSearchResponse {
  locations?: ThreadsLocation[];
  error?: ThreadsLocationSearchError;
  [key: string]: unknown;
}

export interface LocationValidateResponse {
  valid: boolean;
  id?: string | null;
  name?: string | null;
  address?: string | null;
  /** Couldn't be checked now; the publish step will validate. */
  unverified?: boolean;
  /** Why it isn't valid / couldn't be verified. */
  reason?: string | null;
  [key: string]: unknown;
}

// ─── Audio ───────────────────────────────────────────────────────────────────

export interface AudioTrack {
  /** Meta audio id; use it as `instagram.audio_id` on a reel post. */
  audio_id: string;
  title: string | null;
  artist: string | null;
  duration_ms: number | null;
  audio_type: "music" | "original_sound";
  cover_url: string | null;
  /** Temporary URL (~1.5 days); never persist it. */
  preview_url: string | null;
  ig_username: string | null;
  [key: string]: unknown;
}

/**
 * Note: audio responses are NOT wrapped in the usual `{ data }` envelope
 * alone; `error` here is a plain string set when search is unavailable (e.g.
 * no Facebook account connected), with `data` then empty.
 */
export interface AudioSearchResponse {
  data: AudioTrack[];
  error?: string | null;
  /**
   * true when the workspace needs a Facebook connection linked to the
   * Instagram account.
   */
  needsFacebook?: boolean;
  [key: string]: unknown;
}

// ─── Instagram ───────────────────────────────────────────────────────────────

export interface InstagramAccount {
  id: string | null;
  username: string;
  name: string | null;
  /** Temporary link of Instagram; copy the picture when you want to keep it. */
  profile_picture_url: string | null;
  [key: string]: unknown;
}

export interface InstagramLookupResponse {
  data: {
    /** The username that was looked up, in small letters and without `@`. */
    username: string;
    /** `true` when a public business or creator account has this username. */
    found: boolean;
    account: InstagramAccount | null;
    /** Why nothing was found; `null` when `found` is `true`. */
    reason: string | null;
    [key: string]: unknown;
  };
}

// ─── Pinterest ───────────────────────────────────────────────────────────────

/** One product Pin from `pinterest.listProducts()`. */
export interface PinterestProduct {
  /** The Pin id; use it in `pinterest.product_tags` on a post. */
  pin_id: string;
  title: string | null;
  description: string | null;
  /** The product page the Pin links to. */
  link: string | null;
  /** A small image of the product Pin. */
  image_url: string | null;
  /** Catalog source only. */
  price: number | null;
  /** Catalog source only. ISO 4217 code, e.g. "EUR". */
  currency: string | null;
  /** Catalog source only, as Pinterest reports it (e.g. "IN_STOCK", "OUT_OF_STOCK"). */
  availability: string | null;
  /** Catalog source only. The merchant's own product id. */
  item_id: string | null;
  [key: string]: unknown;
}

/** One catalog product group on a `pinterest.listProducts()` response. */
export interface PinterestProductGroup {
  id: string;
  name: string | null;
  [key: string]: unknown;
}

export interface ListPinterestProductsParams {
  /**
   * Where to read product Pins from: `"catalog"` (the Pinterest catalog,
   * needs catalog access) or `"pins"` (the account's own Pins). Default:
   * `"catalog"` when the connection has catalog access, else `"pins"`.
   */
  source?: "catalog" | "pins";
  /**
   * Catalog source only: a product group `id` from `product_groups`.
   * Default: the group named "All Products", else the first group.
   */
  product_group_id?: string;
  /** Cursor from the previous response, to get the next page. */
  bookmark?: string;
  /** Catalog source only: products per page (1 to 100, default 25). */
  page_size?: number;
}

/** The `error` object on a `pinterest.listProducts()` response that has no `products`. */
export interface PinterestProductsError {
  /**
   * `"pinterest_not_connected"` (no Pinterest account on the workspace),
   * `"pinterest_catalog_access_required"` (`source: "catalog"` was asked but
   * the connection has no catalog access; connect the catalog in the
   * composer or use `source: "pins"`), or `"platform_error"` (Pinterest did
   * not answer or refused; the message carries Pinterest's text).
   */
  code:
    | "pinterest_not_connected"
    | "pinterest_catalog_access_required"
    | "platform_error"
    | (string & {});
  message: string;
  [key: string]: unknown;
}

/**
 * Response of `pinterest.listProducts()`. Note the shape is NOT the usual
 * `{ data }` envelope: `products` on success OR `error` when the list could
 * not be read (no Pinterest account, no catalog access, Pinterest did not
 * answer), both with HTTP 200. Validation problems (a `source` that is not
 * `"catalog"` or `"pins"`, an unknown `product_group_id`) throw a 400
 * `APIError` instead.
 */
export interface PinterestProductsResponse {
  products?: PinterestProduct[];
  /** Pass as `bookmark` to get the next page. `null` on the last page. */
  bookmark?: string | null;
  /** The source that was read. */
  source?: "catalog" | "pins";
  /** true when the Pinterest connection can read the catalog. */
  catalog_access?: boolean;
  /** The connection has catalog access but the Pinterest account has no
   * catalog yet; `products` and `product_groups` are empty. */
  no_catalog?: boolean;
  /** Catalog source only: the product groups of the account. */
  product_groups?: PinterestProductGroup[];
  /** Catalog source only: the group these products come from. */
  product_group_id?: string | null;
  error?: PinterestProductsError;
  [key: string]: unknown;
}

export interface PinterestProductValidateResponse {
  valid: boolean;
  /** The Pin id read from `id` (`null` when `id` is not a Pin id or link). */
  pin_id: string | null;
  title?: string | null;
  link?: string | null;
  image_url?: string | null;
  /** Couldn't be checked now; the publish step is the final check. */
  unverified?: boolean;
  /** Why the Pin isn't valid / couldn't be checked. */
  reason?: string | null;
  [key: string]: unknown;
}

/**
 * Read-only `pinterest.product_tags_result` on a published post that had
 * `product_tags`: what Pinterest did with them. A product Pinterest refuses
 * never fails the post.
 */
export interface PinterestProductTagsResult {
  /** Number of products that were sent. */
  requested: number;
  /** Pin ids that are tagged on the Pin. */
  tagged: string[];
  /**
   * Products that were not tagged. `reason` is Pinterest's code:
   * `PIN_MISSING`, `PIN_IS_PRIVATE`, `PRODUCT_METADATA_MISSING` (not a
   * product Pin), `PIN_NOT_FROM_VERIFIED_DOMAIN` (the product link is not on
   * a claimed website), `PIN_NOT_FROM_SAME_USER_AS_HERO_PIN` (Pin of another
   * account).
   */
  skipped: Array<{ pin_id: string; reason: string }>;
  /** Set when the tag request itself failed; `tagged` is then empty. */
  error: string | null;
}

// ─── Automations (comment-to-DM) ─────────────────────────────────────────────

/** What an automation answers: a comment on the post, a DM, or a reply to a story. */
export type AutomationTriggerKind = "comment" | "dm" | "story_reply";

/**
 * How the keywords are matched. `word` (default): the keyword as a whole
 * word, in the forms people write it (capitals, accents, fancy letters,
 * longer letter runs like "guideee", a plural or common ending like
 * "guides"), never part of another word ("linkedin" does not match "link"),
 * no typos. `contains`: the keyword anywhere in the text. `any`: every
 * message, no keywords needed.
 */
export type AutomationMatch = "word" | "contains" | "any";

export type AutomationStatus = "active" | "paused" | "completed";

/**
 * `queued` = the answer waits for a free slot under the send cap (X 15 per 15
 * minutes and 450 a day, Instagram and Facebook 700 an hour) and goes out
 * as soon as there is room. One that waited too long (about a day on
 * Instagram and Facebook, an hour on X) becomes `skipped` with
 * `rate_limited`.
 * `opted_out` = the person replied STOP on X. `waiting` = Follow first
 * (Instagram): the person got the follow ask and the link goes out after the
 * follow (see {@link AutomationEventFollowGate}); or the tap step of a
 * follow-up on an Instagram comment: the person got a short DM with one
 * button and the link goes out after the tap (`follow_gate.mode` `"tap"`).
 * A `waiting` event counts against the DM limit.
 */
export type AutomationEventOutcome =
  | "sent"
  | "skipped"
  | "failed"
  | "pending"
  | "queued"
  | "opted_out"
  | "waiting";

/** The `trigger` block of an {@link Automation}. */
export interface AutomationTrigger {
  /**
   * One or more of `comment`, `dm`, `story_reply`. A Facebook Page has
   * `comment` and `dm` only (`dm` = a keyword in a Messenger message to the
   * Page); it has no story replies. An X automation has `dm` only (a
   * keyword in a DM to the X account).
   */
  kinds: AutomationTriggerKind[];
  /**
   * For the `comment` kind: `post` (one post), `next_post` (the next post
   * the workspace publishes on the automation's channel) or `any` (every
   * post). `null` when `kinds` has no `comment`.
   */
  scope: "post" | "next_post" | "any" | null;
  keywords: string[];
  match: AutomationMatch;
  [key: string]: unknown;
}

/** One message of Follow first: its text and the title of its one button. */
export interface FollowGateMessage {
  /** Max 640 characters. */
  text: string;
  /** Max 20 characters. */
  button: string;
}

/**
 * Follow first (Instagram only): the link DM goes out only to people who
 * follow the account. A comment gets `first_message` as the private reply,
 * with one button; a tap makes OmniSocials ask Instagram whether the person
 * follows. A follower gets `actions.dm.text`; anyone else gets
 * `not_following` with its button, and every later tap checks again. A DM
 * or a story reply is checked at once. When Instagram gives no answer the
 * link goes out anyway, marked not checked. The texts read as the defaults
 * when none were given.
 */
export interface FollowGate {
  enabled: boolean;
  /** Default "Tap the button and I'll send you the link 👇" / "Send me the link". */
  first_message: FollowGateMessage;
  /** Default "Almost there! Follow us first, then tap the button again." / "I follow now". */
  not_following: FollowGateMessage;
}

/**
 * The optional link button under a follow-up. With an `https://` address a
 * tap opens a short link on OmniSocials that counts it
 * (`stats.follow_up_clicks`, the event's `follow_up.clicked_at`) and
 * forwards to `url`; an `http://` address goes out as it is and is not
 * counted.
 */
export interface FollowUpButton {
  /** 1 to 20 characters. */
  title: string;
  /** A web address that starts with `https://` or `http://`, max 2000 characters. */
  url: string;
}

/**
 * The link button under the DM (`actions.dm.button`, Instagram and
 * Facebook). With a button the DM text holds 640 characters (else 1000).
 * Instagram shows it as a button on every answer (the private reply to a
 * comment, a DM answer, the link after Follow first or after the tap
 * step). Facebook shows it on a DM answer in Messenger; a Facebook comment
 * answer (the private reply) has no button, so the address goes on its own
 * line under the text, and that one is not counted. The button opens a
 * short link on OmniSocials (`https://backend.omnisocials.com/l/...`) that
 * counts the tap and forwards to `url`. The short link works for 60 days
 * after the DM and only while the organisation has a plan (after that it
 * answers 404); a link checker or a HEAD request never counts. A link you
 * write in the DM text itself is never rewritten or counted. X has no
 * buttons in DMs.
 */
export interface AutomationDmButton {
  /** 1 to 20 characters. */
  title: string;
  /**
   * A web address that starts with `https://`, max 900 characters (an
   * `http://` address is a `400 validation_error`). Stored and returned as
   * the parsed address (a space becomes `%20`).
   */
  url: string;
}

/**
 * The tap step of a follow-up (Instagram only): the first DM of a comment
 * answer when Follow first is off, a short text with one button. The tap
 * sends `actions.dm.text` and opens Meta's 24-hour window.
 */
export interface FollowUpTap {
  /** Max 640 characters. Default "Tap the button and I'll send you the link 👇". */
  text: string;
  /** Max 20 characters. Default "Send me the link". */
  button: string;
}

/**
 * The follow-up (Instagram and Facebook): one more automatic DM
 * `delay_hours` after the answer (`actions.dm.text`) went out. Meta allows
 * an automatic message only within 24 hours after the person's last DM,
 * button tap or quick reply; the comment and the private reply do not open
 * that window. So on an Instagram comment with Follow first off the first
 * DM becomes a tap step (`tap`): the tap sends the link and opens the
 * window, and people who never tap get no link and no follow-up. With
 * Follow first on, its own tap is the tap. A DM or a story reply opened the
 * window itself (no tap step). A Facebook comment answer has no button:
 * only people who answer the DM in Messenger can get the follow-up. An
 * automation finished by its DM limit or stop date still sends its
 * follow-ups.
 */
export interface FollowUp {
  enabled: boolean;
  /** The follow-up message: max 1000 characters, 640 with a button. `""` when none was written. */
  text: string;
  /** Hours after the answer, 1 to 23 (default 23). */
  delay_hours: number;
  /** The optional link button under the follow-up, or `null`. */
  button: FollowUpButton | null;
  /** The tap step's texts with the defaults filled in on Instagram; `null` on Facebook. */
  tap: FollowUpTap | null;
}

/** The `actions` block of an {@link Automation}: the DM, and the optional public reply under the comment. */
export interface AutomationActions {
  /** The DM, and its link button (`null` when none; always `null` on X). */
  dm: { text: string; button: AutomationDmButton | null };
  /** Comment kind only: one of `variations` is posted under the comment. */
  public_reply?: { enabled: boolean; variations: string[] };
  /** Follow first with its texts; `null` on Facebook and X automations (no follow status there). */
  follow_gate?: FollowGate | null;
  /** The follow-up; `null` on X automations (X allows an automatic DM only as the answer to a DM). */
  follow_up?: FollowUp | null;
  [key: string]: unknown;
}

/** The `limits` block of an {@link Automation}; both are `null` when unset. */
export interface AutomationLimits {
  /** Stop after this many DMs. */
  max_sends: number | null;
  /** ISO 8601 datetime after which the automation stops. */
  stop_at: string | null;
}

export interface AutomationStats {
  matched: number;
  sent: number;
  skipped: number;
  failed: number;
  /** Follow first: people who followed after the follow ask, then got the link. */
  followed: number;
  /** Follow-ups that went out. */
  follow_ups_sent: number;
  /** Follow-ups kept back (see {@link AutomationEventFollowUp} `reason`). */
  follow_ups_skipped: number;
  /** Answers sent with a link button that counts taps (`actions.dm.button`). */
  linked: number;
  /** Those link buttons tapped (the first tap per answer). */
  clicked: number;
  /** Follow-up link buttons tapped (the first tap per follow-up). */
  follow_up_clicks: number;
  /** People who wrote back within 7 days of the answer. */
  answered: number;
  last_event_at: string | null;
}

/** The post an automation listens on, as a snapshot; `null` for scope `next_post` or `any`. */
export interface AutomationPost {
  /**
   * `omnisocials` (a post made here), `instagram` or `facebook` (a post
   * published outside OmniSocials, read from that platform).
   */
  source: "omnisocials" | "instagram" | "facebook";
  id: string;
  caption: string | null;
  thumbnail_url: string | null;
  permalink: string | null;
  /** `POST`, `REEL`, `IMAGE`, `VIDEO` or `CAROUSEL_ALBUM`. */
  media_type: string | null;
  /** `omnisocials` source only: the post's status. */
  status?: string;
  /** `omnisocials` source only. */
  post_date_time?: string | null;
  /** `omnisocials` source only: true once the post is live on the automation's channel. */
  live?: boolean;
  [key: string]: unknown;
}

/** The channel a comment-to-DM automation runs on. */
export type AutomationPlatform = "instagram" | "facebook" | "x";

/** The channels of `comment_dm_automation` on a post: X has no comment trigger. */
export type CommentDmPlatform = "instagram" | "facebook";

/**
 * A comment-to-DM automation: a keyword in an Instagram comment (or a DM, or
 * a story reply) is answered with a DM, once per person, with an optional
 * public reply under the comment. On a Facebook Page a keyword in a comment
 * (or a Messenger message to the Page) is answered with a DM in Messenger;
 * a Page has no story replies. Meta rules, the same on both: one private
 * reply per comment, within 7 days; OmniSocials caps sends at 700 DMs an
 * hour per account and platform. On X a keyword in a DM to the X account is
 * answered with a DM (no post, no public reply), every answer ends with
 * "Reply STOP to stop automatic messages." and a person who replies STOP
 * gets no automatic DM from the account again; X caps sends at 15 per 15
 * minutes and 450 a day. An answer over a cap waits in a queue (`queued`)
 * for up to about a day on Instagram and Facebook (an hour on X).
 */
export interface Automation {
  id: string;
  type: "comment_to_dm" | (string & {});
  /** `instagram`, `facebook` (a Facebook Page) or `x` (the X account). Set at create; it never changes. */
  platform: AutomationPlatform | (string & {});
  status: AutomationStatus;
  name: string | null;
  /** The OmniSocials post it listens on, or `null`. */
  post_id: string | null;
  /**
   * The Instagram media id it listens on; set once the post is live. `null`
   * for a Facebook automation.
   */
  instagram_media_id: string | null;
  /**
   * The Facebook Page post id it listens on (`{page-id}_{post-id}`); set
   * once the post is live. `null` for an Instagram automation.
   */
  facebook_post_id: string | null;
  post: AutomationPost | null;
  trigger: AutomationTrigger;
  actions: AutomationActions;
  limits: AutomationLimits;
  stats: AutomationStats;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

/**
 * One entry of `automations.listEvents()`: what happened for one person. On
 * Facebook `person.id` is the person's id as the Page sees it and
 * `person.username` is their name (Facebook has no @handle); on Instagram
 * and X `person.username` is the handle.
 */
export interface AutomationEvent {
  id: string;
  automation_id: string;
  /** What the person did: `comment`, `dm` or `story_reply`. */
  kind: AutomationTriggerKind;
  outcome: AutomationEventOutcome;
  /**
   * `skipped`: `already_sent`, `limit_reached`, `stopped`, `window_passed`,
   * `rate_limited` (the send cap stayed full: for a day on Instagram and
   * Facebook, for an hour on X), `cannot_message`
   * (a Page made the comment, or the person's settings block messages),
   * `already_replied`, `dm_window_passed`, `dms_closed` (X: the person does
   * not accept DMs from the account), `no_credits` (X DMs had no credits for
   * the answer), `opted_out` (the person replied STOP before),
   * `automation_off` (paused or finished while the answer waited) or
   * `plan_inactive` (the organisation had no active plan or trial, so
   * nothing was sent); `failed`: the platform's error text.
   */
  reason: string | null;
  /** `reason` in plain words. */
  reason_label: string | null;
  person: { id: string; username: string | null } | null;
  /** The comment id or message id that triggered the event. */
  trigger_id: string | null;
  /** The comment text; for `dm` and `story_reply` only with the `inbox:read` scope, else `null`. */
  trigger_text: string | null;
  /** The DM that was sent. */
  message: string | null;
  public_reply: string | null;
  platform_message_id: string | null;
  /**
   * Follow first, or the tap step of a follow-up (`mode` `"tap"`): where this
   * person is; `null` when the automation had no follow ask or tap step for them.
   */
  follow_gate: AutomationEventFollowGate | null;
  /** The follow-up of this answer; `null` when it has none. */
  follow_up: AutomationEventFollowUp | null;
  /** The answer carried a link button that counts taps (`actions.dm.button`). */
  linked: boolean;
  /** The first tap on the DM's link button (ISO 8601), or `null`. */
  clicked_at: string | null;
  /** When the person wrote back, within 7 days of the answer (first time only; ISO 8601), or `null`. */
  replied_at: string | null;
  /**
   * The comment or message matched a keyword as another form of it (for
   * example the keyword "link" written as "LINKS"); `null` when it matched
   * as written.
   */
  match: AutomationEventMatch | null;
  created_at: string;
  sent_at: string | null;
  [key: string]: unknown;
}

/** `follow_gate` of an {@link AutomationEvent}. */
export interface AutomationEventFollowGate {
  /**
   * `follow` = Follow first; `tap` = the tap step of a follow-up (no follow
   * check, so `checked` is `false` and `followed` `null` after the tap).
   */
  mode: "follow" | "tap" | (string & {});
  /** `waiting` = asked to follow (or to tap), no link yet; `done` = the link went out. */
  state: "waiting" | "done" | (string & {}) | null;
  /** When the follow ask went out (ISO 8601). */
  asked_at: string | null;
  /** How often the person tapped the button. After 10 "not yet" answers their taps get no answer. */
  taps: number;
  /** `true` = a confirmed follower got the link; `null` = the link went out unchecked (Instagram gave no answer). */
  followed: boolean | null;
  /** Whether Instagram answered the follow check. */
  checked: boolean;
  /** `true` = the person followed after the ask; `false` with `followed: true` = they already followed. */
  after_ask: boolean;
}

/** `follow_up` of an {@link AutomationEvent}: where the follow-up of this answer is. */
export interface AutomationEventFollowUp {
  /**
   * `scheduled` (waits for `due_at`), `sending`, `sent`, `skipped` (kept
   * back, see `reason`) or `failed`.
   */
  state: "scheduled" | "sending" | "sent" | "skipped" | "failed" | (string & {});
  /** When it is due (ISO 8601). */
  due_at: string | null;
  /** When it went out (ISO 8601). */
  sent_at: string | null;
  /**
   * Only on `skipped` and `failed`. `skipped`: `automation_off` (paused or
   * deleted), `follow_up_off` (switched off since), `plan_inactive`,
   * `opted_out` (the person's latest message is "stop"), `team_answered` (a
   * team member wrote to the person by hand after the answer),
   * `window_closed` (the person's last tap or message is older than 24
   * hours minus 15 minutes) or `cannot_message` (Meta refused on the
   * person's side). `failed`: the platform's error text, or `interrupted`
   * (a send that died midway; it is never sent again).
   */
  reason: string | null;
  /** `skipped`: `reason` in plain words; `failed`: the error text. */
  reason_label: string | null;
  platform_message_id: string | null;
  /** The first tap on the follow-up's link button (ISO 8601), or `null`. */
  clicked_at: string | null;
}

/** `match` of an {@link AutomationEvent}: the keyword, and the form the person wrote. */
export interface AutomationEventMatch {
  keyword: string;
  /**
   * The word as the person wrote it, e.g. "LINKS" for the keyword "link".
   * `null` on a `dm` or `story_reply` event when the key lacks the
   * `inbox:read` scope (the same rule as `trigger_text`).
   */
  word: string | null;
}

/**
 * Response of `automations.listEvents()`. NOT the plain list envelope: next
 * to `data` it carries `counts` (events per outcome, e.g. `{ sent: 12,
 * skipped: 3 }`; an outcome with no events is left out, plus `clicked` and
 * `answered`) and `pagination`.
 */
export interface AutomationEventsResponse {
  data: AutomationEvent[];
  /**
   * Events per outcome, plus `clicked` (people who tapped the DM's link
   * button) and `answered` (people who wrote back within 7 days of the
   * answer). All are counted over every event of the automation; `clicked`
   * and `answered` overlap the outcome counts, so do not add them up.
   */
  counts: Partial<Record<AutomationEventOutcome, number>> & { clicked: number; answered: number };
  pagination: Pagination;
  [key: string]: unknown;
}

/** `trigger` on `automations.create()` / `automations.update()`. */
export interface AutomationTriggerInput {
  /** Default `["comment"]`. On X pass `["dm"]`, the only kind there. */
  kinds?: AutomationTriggerKind[];
  /**
   * Default `post`. `next_post` = the next post the workspace publishes on
   * the automation's channel, `any` = every post.
   */
  scope?: "post" | "next_post" | "any";
  /** Up to 20, 60 characters each. Required unless `match` is `any`. */
  keywords?: string[];
  /** Default `word` (the keyword as a whole word, in the forms people write it; see {@link AutomationMatch}). */
  match?: AutomationMatch;
}

/**
 * `follow_gate` on `automations.create()` / `automations.update()` and in
 * `comment_dm_automation`. Every key is optional; an empty or missing text
 * or button is the default. `enabled: true` on a Facebook or X automation is
 * a `400 follow_gate_instagram_only`; a text over 640 characters or a button
 * over 20 is a `400 validation_error`.
 */
export interface FollowGateInput {
  enabled?: boolean;
  first_message?: { text?: string; button?: string };
  not_following?: { text?: string; button?: string };
}

/**
 * `follow_up` on `automations.create()` / `automations.update()` and in
 * `comment_dm_automation` (see {@link FollowUp}). `text` is required when
 * `enabled` is `true` (here or stored). `enabled: true` on an X automation
 * is a `400 follow_up_not_supported`; other bad input is a
 * `400 validation_error` (e.g. "Write the follow-up",
 * "follow_up.delay_hours must be a whole number from 1 to 23: ...",
 * "follow_up.button.title needs 1 to 20 characters",
 * "follow_up.button.url must be a web address that starts with https:// or http://",
 * "With a button the follow-up can hold 640 characters").
 */
export interface FollowUpInput {
  enabled?: boolean;
  /** Max 1000 characters, 640 when a button is set. */
  text?: string;
  /** Whole hours after the answer, 1 to 23 (default 23). */
  delay_hours?: number;
  /** A link button under the follow-up; `null` removes it on update. */
  button?: FollowUpButton | null;
  /**
   * Instagram only (ignored on Facebook): the tap step's texts, `text` max
   * 640 and `button` max 20 characters; left out = the defaults. On update
   * it merges key by key.
   */
  tap?: { text?: string; button?: string };
}

/**
 * `actions` on `automations.create()` / `automations.update()`, and in a
 * post's `comment_dm_automation` (see {@link CommentDmActionsInput}).
 */
export interface AutomationActionsInput {
  /**
   * The DM to send (`text` max 1000 characters, 640 with a `button`). With
   * Follow first on, or the tap step of a follow-up, this is the link
   * message sent after the tap. `button` (Instagram and Facebook, see
   * {@link AutomationDmButton}) puts a link button under it that counts
   * taps: `title` 1 to 20 characters, `url` an `https://` address of up to
   * 900 (stored and returned as the parsed address, a space becomes `%20`).
   * On update, leaving `button` out keeps the stored
   * button, `null` removes it and a new one replaces it (send `title` and
   * `url` together). A button on an X automation is a
   * `400 dm_button_not_supported` (`null` is fine there); other bad input
   * is a `400 validation_error` ("dm.button.title needs 1 to 20 characters",
   * "dm.button.url must be a web address that starts with https:// (at
   * most 900 characters)", "A DM with a link button can hold 640
   * characters").
   */
  dm: { text: string; button?: AutomationDmButton | null };
  /** Comment kind only: up to 10 variations of 300 characters; one is posted under the comment. */
  public_reply?: { enabled?: boolean; variations?: string[] };
  /**
   * Follow first (Instagram only): the link goes out only after the person
   * follows the account. `null` or `false` turns it off and keeps the texts.
   * In `comment_dm_automation` with `platforms: ["instagram", "facebook"]`
   * it applies to the Instagram automation; the Facebook one sends at once.
   */
  follow_gate?: FollowGateInput | false | null;
  /**
   * The follow-up (Instagram and Facebook): one more DM `delay_hours` after
   * the answer. `null`, `false` or `{ enabled: false }` turns it off and
   * keeps the stored texts. In `comment_dm_automation` with
   * `platforms: ["instagram", "facebook"]` it applies to both automations
   * (`tap` to the Instagram one only).
   */
  follow_up?: FollowUpInput | false | null;
}

/**
 * `actions` in a post's `comment_dm_automation`: the same as on
 * `automations.create()`. On `posts.update()`, leaving `dm.button` out keeps
 * each automation's stored button and `null` removes it.
 */
export type CommentDmActionsInput = AutomationActionsInput;

/** `limits` on `automations.create()` / `automations.update()` and in `comment_dm_automation`. */
export interface AutomationLimitsInput {
  /** Stop after this many DMs. */
  max_sends?: number | null;
  /** ISO 8601 datetime after which the automation stops. */
  stop_at?: string | null;
}

export interface CreateAutomationParams {
  /**
   * `instagram` (default), `facebook` (a Facebook Page; the DM lands in
   * Messenger) or `x` (the X account: `trigger.kinds` `["dm"]` only, no
   * post fields). `facebook_post_id` implies `facebook`. Facebook has no
   * story replies: `story_reply` in `trigger.kinds` is a
   * `400 validation_error`. An active X automation needs X DMs on for the
   * workspace (`409 x_dms_off`; `status: "paused"` always saves).
   */
  platform?: AutomationPlatform;
  /** Max 120 characters. */
  name?: string;
  /**
   * For scope `post`: an OmniSocials post that goes to the automation's
   * channel (scheduled or live). One automation per post and platform: a
   * post that goes to Instagram and Facebook can have one of each. Pass at
   * most one of `post_id`, `instagram_media_id` and `facebook_post_id`.
   */
  post_id?: string;
  /** For scope `post`: an Instagram post published outside OmniSocials (numeric Instagram media id). */
  instagram_media_id?: string;
  /**
   * For scope `post`: a post published on the Facebook Page outside
   * OmniSocials, as `{page-id}_{post-id}` or the post id alone (the Page id
   * is put in front). Implies `platform: "facebook"`. A post of another
   * Page is a `404 facebook_post_not_found`.
   */
  facebook_post_id?: string;
  trigger?: AutomationTriggerInput;
  actions: AutomationActionsInput;
  limits?: AutomationLimitsInput;
  /** `active` (default) or `paused` (create as paused). */
  status?: "active" | "paused";
}

/** Every field is optional; a body with nothing is a `400 no_fields`. */
export interface UpdateAutomationParams {
  /**
   * The platform cannot change: another platform (or `instagram_media_id`
   * on a Facebook automation, `facebook_post_id` on an Instagram one) is a
   * `400 platform_immutable`.
   */
  platform?: AutomationPlatform;
  name?: string;
  /** Moves the automation to that post. */
  post_id?: string;
  /** Moves an Instagram automation to that Instagram post. */
  instagram_media_id?: string;
  /** Moves a Facebook automation to that Facebook Page post. */
  facebook_post_id?: string;
  /**
   * Merged into the stored trigger: keys you omit keep their value, so new
   * `keywords` keep the kinds, the scope and the match.
   */
  trigger?: AutomationTriggerInput;
  /**
   * Merged into the stored actions: a new `dm.text` keeps the public reply;
   * `public_reply: { enabled: false }` or `{ variations: [] }` turns it off.
   * `follow_gate` merges too: `{ enabled: false }` keeps the texts, new texts
   * keep the switch, `null` turns it off; leaving it out keeps the stored one.
   * `follow_up` merges the same way: keys left out keep their value, `tap`
   * merges key by key, `button: null` removes the button, and `null`,
   * `false` or `{ enabled: false }` turns it off and keeps the texts.
   */
  actions?: AutomationActionsInput;
  /**
   * Merged into the stored limits: `{ stop_at }` keeps `max_sends`;
   * `{ max_sends: null }` removes that limit.
   */
  limits?: AutomationLimitsInput;
  /** `paused` pauses, `active` resumes (an X automation only while X DMs are on, else `409 x_dms_off`). */
  status?: "active" | "paused";
}

export interface ListAutomationsParams {
  status?: AutomationStatus;
  /** Only the automations of this channel. */
  platform?: AutomationPlatform;
  /** Only the automation bound to this OmniSocials post. */
  post_id?: string;
}

/**
 * `filter` on `automations.listEvents()`: `clicked` = people who tapped the
 * DM's link button, `answered` = people who wrote back within 7 days of the
 * answer.
 */
export type AutomationEventFilter = "clicked" | "answered";

/**
 * `outcome` on `automations.listEvents()`: one {@link AutomationEventOutcome},
 * or `not_sent` = `skipped` and `failed` together (the people who got no DM).
 */
export type AutomationEventOutcomeFilter = AutomationEventOutcome | "not_sent";

export interface ListAutomationEventsParams {
  /** Only the events with this outcome; `not_sent` = `skipped` and `failed` together. */
  outcome?: AutomationEventOutcomeFilter;
  /** Only the people who tapped the link button (`clicked`) or wrote back (`answered`). Combines with `outcome`. */
  filter?: AutomationEventFilter;
  /** 1 to 100, default 25. */
  limit?: number;
  offset?: number;
}

/** `period` of `automations.results()`: the last 7 or 30 days, or since the automation was made. */
export type AutomationResultsPeriod = "7d" | "30d" | "all";

export interface AutomationResultsParams {
  /** Default `30d`. Another value is a `400 validation_error`. */
  period?: AutomationResultsPeriod;
  /**
   * An IANA time zone name, e.g. `Europe/Amsterdam` (default `UTC`). The
   * days of `series` are counted in it. An unknown zone falls back to UTC;
   * the answer's `time_zone` says which one was used.
   */
  time_zone?: string;
}

/** `steps` of {@link AutomationResults}: counts over the events made in the period. */
export interface AutomationResultSteps {
  /** Every matched comment or message (not a STOP message). */
  commented: number;
  /** The first answer went out (sent, or waiting for a tap). */
  got_dm: number;
  /** The person tapped the Follow first or tap step button. */
  tapped: number;
  /** The link went out after that tap. */
  got_link: number;
  /** Followed after the follow ask (Follow first). */
  followed: number;
  /** Answers with a link button that counts taps. */
  linked: number;
  /** Those link buttons tapped (the first tap per answer). */
  clicked: number;
  /** Follow-ups that went out. */
  follow_ups: number;
  /** Follow-up link buttons tapped. */
  follow_up_clicked: number;
  /** People who wrote back within 7 days of the answer. */
  answered: number;
  /** Matched as another form of a keyword (see the event's `match.word`). */
  variants: number;
  /** Public replies posted under comments. */
  public_replies: number;
}

/** One reason people got no DM, in `not_sent` of {@link AutomationResults}. */
export interface AutomationNotSent {
  /** The reason in plain words. */
  label: string;
  outcome: "skipped" | "failed" | (string & {});
  count: number;
}

/** One day (one week from Monday for period `all`) of `series` in {@link AutomationResults}. */
export interface AutomationSeriesPoint {
  /** `YYYY-MM-DD`, in the answer's `time_zone`. */
  day: string;
  /** Answers that went out. */
  sent: number;
  /** First taps on the link button. */
  clicked: number;
  /** Matched comments and messages, by the time of the comment or message. */
  commented: number;
  /** People who wrote back within 7 days of the answer, by the time of their first message back. */
  answered: number;
  /** People who got no DM (skipped or failed), by the time of the comment or message. */
  not_sent: number;
  /** Taps of the Follow first or tap step button, by the time of the comment or message. */
  tapped: number;
  /** Links sent after that tap, by the time of the comment or message. */
  got_link: number;
  /** Follow-ups that went out, by the time of the comment or message. */
  follow_ups: number;
}

/**
 * One post of `posts` in {@link AutomationResults}: a post that went live
 * through OmniSocials on the automation's channel in the period (the
 * numbered pins on the dashboard's chart).
 */
export interface AutomationResultPost {
  /** The OmniSocials post id. */
  post_id: string;
  /** The day it went live, `YYYY-MM-DD` in the answer's `time_zone`. */
  day: string;
  platform: "instagram" | "facebook" | (string & {});
  /** The post type: `post`, `reel`, `story`, `carousel` and so on. */
  kind: string;
  /** The first line of the caption (80 characters); empty when there is none. */
  title: string;
  /** The first picture of the post, or the still of its first video; `null` when there is none. */
  thumbnail: string | null;
}

/** Answer of `automations.results()`: how one automation did over a period. */
export interface AutomationResults {
  period: AutomationResultsPeriod;
  /** ISO 8601: now minus 7 or 30 days; for `all` the automation's creation. */
  from: string;
  /** ISO 8601: now. */
  to: string;
  /** `week` for period `all` (each bucket starts on a Monday), else `day`. */
  unit: "day" | "week";
  /** The time zone the days are counted in. */
  time_zone: string;
  steps: AutomationResultSteps;
  /**
   * Comments on the automation's posts in the period (from the inbox; for
   * scope `any` every comment on the account); `null` without a comment
   * trigger.
   */
  comments: number | null;
  /** Why people got no DM, most first. */
  not_sent: AutomationNotSent[];
  /**
   * One count per step per day (per week for `all`): `sent`, `clicked`,
   * `commented`, `answered`, `not_sent`, `tapped`, `got_link` and
   * `follow_ups`. Every day of the period is there, 0 when none.
   */
  series: AutomationSeriesPoint[];
  /**
   * The posts that went live through OmniSocials on the automation's
   * channel in the period, oldest first, at most 9 (an automation on one
   * post lists that post only). Empty on X and without a comment trigger.
   * Compare a post's `day` with `series` to see which post brought the
   * comments.
   */
  posts: AutomationResultPost[];
}

/** One message of `messages` in {@link AutomationStory}. */
export interface AutomationStoryMessage {
  /** The inbox message id. */
  id: string;
  /** `incoming` = the person wrote it; `outgoing` = the account sent it. */
  direction: "incoming" | "outgoing" | (string & {});
  /** The message (1000 characters). */
  text: string | null;
  /** ISO 8601. */
  at: string;
  /** `true` when an automation sent it (the answer, the link or the follow-up), `false` for a reply a person typed. */
  automation: boolean;
}

/**
 * Answer of `automations.eventStory()`: one person's story with an
 * automation (the dashboard's person panel).
 */
export interface AutomationStory {
  event_id: string;
  /** The event, the same object as one row of `automations.listEvents()`. */
  event: AutomationEvent;
  /** What the person did: `comment`, `dm` or `story_reply`. */
  kind: AutomationTriggerKind;
  /**
   * The comment or message (1000 characters). For `dm` and `story_reply`
   * only with the `inbox:read` scope; otherwise `null`.
   */
  said: string | null;
  /** The post the comment is on, as the inbox stored it; `null` for a DM or story reply, or when the inbox has no copy. */
  post: { caption: string | null; thumbnail: string | null } | null;
  /**
   * What the automation sends now: its current DM text and the label of
   * its link button (`null` when none). What was really sent is in `messages`.
   */
  dm: { text: string | null; button: string | null };
  /**
   * The DM conversation with the person from 5 minutes before the comment
   * to 8 days after it, oldest first, at most 60 messages. `null` without
   * the `inbox:read` scope: DMs are private.
   */
  messages: AutomationStoryMessage[] | null;
}

/**
 * `comment_dm_automation` on `posts.create()` / `posts.update()`: the
 * automation bound to that post. The create body of `automations.create()`
 * without `post_id`, `instagram_media_id`, `facebook_post_id`, `platform`,
 * `scope`, `kinds`, `name` and `status`, plus `platforms`; Instagram or
 * Facebook must be one of the post's channels. Needs the
 * `automations:write` scope on the key. On `posts.update()` an
 * `actions` without `follow_up` keeps the stored follow-up.
 */
export interface CommentDmAutomationInput {
  trigger?: { keywords?: string[]; match?: AutomationMatch };
  /**
   * As on `automations.create()`, the link button (`actions.dm.button`)
   * included; on `posts.update()` a DM without `button` keeps each
   * automation's stored button and `null` removes it.
   */
  actions: CommentDmActionsInput;
  limits?: AutomationLimitsInput;
  /**
   * The channels that get the automation: one automation per listed
   * channel, each with the same keywords, DM, public reply and limits. Each
   * one must be a channel of the post (else `400 validation_error`); an
   * empty list is a `400`. Omit it for Instagram when the post goes there,
   * else Facebook. On update a channel left out loses its automation.
   */
  platforms?: CommentDmPlatform[];
}

/**
 * `comment_dm_automation` in a post response: the first automation of the
 * post (Instagram first) with `post: null`, plus every channel's.
 */
export interface PostCommentDmAutomation extends Automation {
  /** The channels with an automation on this post, e.g. `["instagram", "facebook"]`. */
  platforms: CommentDmPlatform[];
  /** One entry per channel. */
  automations: { id: string; platform: CommentDmPlatform; status: AutomationStatus }[];
}

// ─── Ads ─────────────────────────────────────────────────────────────────────
//
// Ads spend real money once a campaign starts. Boosts and drafts are created
// as drafts (no spend). Starting or raising spend needs a key with the opt-in
// `ads:spend` scope ("Start ads", a second switch under "Ads"; its creator
// needs `manage_ads`): `ads.activate()`, `ads.activateMulti()`,
// `ads.resume()`, `ads.drafts.launch()`, a budget raise or any change of a
// campaign that reached the network through `ads.update()`, and the parity
// calls that switch something on or raise a budget. Each repeats the amount.
// Without `ads:spend` these calls answer `403 start_in_app` with the page in
// the app where a person does it; on Google (`api_draft_only`) they always
// do, also with `ads:spend`. Pause and delete stay open, except on the
// networks in `api_stop_in_app` (Google). Budgets are in MAJOR
// currency units (10 = €10) in the ad account's currency. Ad accounts are
// connected and picked in the OmniSocials dashboard. The scopes `ads:read` /
// `ads:write` are opt-in on the API key (the "Ads" switch).
// Ad account and campaign ids are 64-bit and arrive as JSON strings; every
// method and body takes them as a string or a number.

/** A 64-bit ad id: a string in responses, a string or a number in requests. */
export type AdId = string;

/** An ads network. */
export type AdPlatform = "meta" | "pinterest" | "tiktok" | "linkedin" | "x" | "google" | "reddit" | "snapchat" | "openai" | "microsoft";

/** A connected ad account (`ads.listAccounts()`). */
export interface AdAccount {
  /** OmniSocials ad account ID (use as `ad_account_id`). */
  id: AdId;
  platform: AdPlatform;
  /** The network's own ad account ID (e.g. Meta `act_...`). */
  external_account_id: string;
  account_info?: {
    name?: string;
    /** Billing currency; campaign budgets must use it. */
    currency?: string;
    timezone?: string;
    /**
     * `false` when no payment method is set on the network; the ads do not
     * run until the person adds one in the network's Ads Manager. `null` or
     * absent when the network does not say.
     */
    billing_ok?: boolean | null;
    /** ChatGPT (openai): a pasted API key (`api_key`) or an OpenAI sign-in (`oauth`). */
    connected_with?: "api_key" | "oauth";
    /**
     * Google and LinkedIn: when the person turned on conversions for this ad
     * account (Turn on conversions in Channels, one more sign-in with the
     * network). Customer list members and conversion events on Google, and
     * conversion events on LinkedIn, need it. Absent = off.
     */
    conversions_enabled_at?: string;
  };
  /** Whether a person picked this account for spending in the dashboard. */
  is_selected: boolean;
  status: string;
  needs_reauth?: boolean;
  created_at: string;
  [key: string]: unknown;
}

/** Response of `ads.listAccounts()`. */
export interface AdAccountsResponse {
  data: AdAccount[];
  /** The ads networks this server supports. */
  platforms_available?: AdPlatform[];
  [key: string]: unknown;
}

export interface AdBudget {
  /** `daily` (default) or `lifetime` (the whole schedule). */
  type?: "daily" | "lifetime";
  /** MAJOR currency units (10 = €10). Network minimums apply (e.g. TikTok 20 a day). */
  amount: number;
  /** 3-letter ISO code; must match the ad account's currency. */
  currency: string;
}

export interface AdSchedule {
  start_at?: string;
  end_at?: string;
}

export type AdObjective =
  | "engagement"
  | "traffic"
  | "awareness"
  | "video_views"
  | "lead_generation"
  | "conversions"
  /** API only (Meta): a chat in Messenger, Instagram Direct or WhatsApp (`settings.messaging`). */
  | "messages"
  /** API only (Meta): the button calls `settings.calls.phone_number`. */
  | "calls";

export type AdCampaignStatus =
  | "draft"
  | "pending_review"
  | "active"
  | "rejected"
  | "paused"
  | "completed"
  | "error";

export interface AdCampaign {
  id: AdId;
  name: string;
  platform: AdPlatform;
  campaign_type: "campaign" | "boost";
  objective?: AdObjective | string;
  /** Created as `draft`; spends only once a person starts it in the app. `pending_review` = in the network's ad review. */
  status: AdCampaignStatus;
  budget: AdBudget;
  /**
   * Unified targeting (`countries`, ages, genders...) plus `network`, the
   * network's own targeting. `raw_targeting` passes a native spec through.
   */
  targeting?: AdCampaignTargeting;
  /** The network settings (bidding, conversion goal, lead form, messaging). */
  settings?: AdNetworkSettings;
  schedule?: AdSchedule;
  /** Latest synced numbers: spend (major units), impressions, clicks, ctr. */
  metrics?: Record<string, number | string>;
  /** The network's campaign ID; `null` while a draft. */
  external_campaign_id?: string | null;
  /** Readable reason when the status is `error` or `rejected`. */
  errors?: string | null;
  /** Set on a campaign of a "Create an ad" draft: start it with `ads.drafts.launch()`. */
  group_id?: string | null;
  /**
   * The ad set of its draft (`ad_sets[].key` of `ads.drafts.get()`); the
   * campaigns of one ad set on other networks share it. `null` for a boost
   * and for a campaign saved before ad sets (2026-12-10): then the ad set's
   * key is the `group_id`. An older API leaves it out.
   */
  set_key?: string | null;
  /** The name of that ad set. */
  set_name?: string | null;
  /** The order of that ad set in its draft (0 = first). */
  set_position?: number | null;
  ad_account_id?: AdId | null;
  /**
   * Set on a campaign made by `ads.secondChance()`: the campaign its ads come
   * from. `null` on every other campaign. An older API leaves it out.
   */
  second_chance?: AdCampaignSecondChance | null;
  /**
   * `ads.get()` only: the ads of a running campaign that got under 5% of its
   * spend in the last 4 days (pass `ad_ids` to `ads.secondChance()`). `null`
   * when no ad stands out, the campaign does not run, it is a second chance
   * itself, or it has less than 4 days of history.
   */
  second_chance_hint?: AdSecondChanceHint | null;
  /** `ads.get()` only: the second chances made from this campaign's ads. */
  second_chances?: AdSecondChanceCopy[];
  /** Campaign rows use camelCase timestamps (`createdAt`), unlike ad accounts. */
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
}

/** `second_chance` of a campaign made by `ads.secondChance()`. */
export interface AdCampaignSecondChance {
  from_campaign_id: AdId | number;
  from_group_id: string | null;
  from_name: string | null;
  /** The original ads. */
  ad_ids: number[];
  /** Meta: the copies show the original posts, so their likes and comments stay. */
  keep_engagement: boolean;
  made_at: string;
  /** When the originals paused (a copy ran); absent or `null` before that. */
  done_at?: string | null;
  [key: string]: unknown;
}

/** `second_chance_hint` of `ads.get()`: the ads that got little of the spend. */
export interface AdSecondChanceHint {
  /** The window in days (4). */
  days: number;
  /** The share under which an ad counts as low (0.05). */
  share: number;
  /** The campaign's spend in the window, in major units. */
  total_spend: number;
  currency: string | null;
  /** Every ad id of the low ads (text A and text B of one ad both): pass them to `ads.secondChance()`. */
  ad_ids: number[];
  /** The low ads, lowest share first. */
  ads: {
    pair_key: string;
    ad_ids: number[];
    name: string | null;
    spend: number;
    share: number;
    [key: string]: unknown;
  }[];
  [key: string]: unknown;
}

/** One second chance made from a campaign's ads (`second_chances` of `ads.get()`). */
export interface AdSecondChanceCopy {
  campaign_id: AdId | number;
  group_id: string | null;
  name: string;
  status: AdCampaignStatus;
  /** The copies reached the network. */
  started: boolean;
  /** The original ads. */
  ad_ids: number[];
  /** When the originals paused; `null` while the copies do not run yet. */
  paused_at: string | null;
  [key: string]: unknown;
}

/** `ads.secondChance()`: copy ads of a campaign that ran into a new draft with one ad set. */
export interface SecondChanceAdCampaignParams {
  /**
   * Ids of the ads to copy (`ads.campaignAds.list()`, or `second_chance_hint.ad_ids`
   * of `ads.get()`). Text A and text B of one ad go together. At most 6 ads.
   */
  ad_ids: (number | string)[];
  /** The new ad set's amount a day in MAJOR units of the account's currency (10 = 10 EUR). The network minimum applies. */
  daily_amount: number;
  /** ISO 8601. When the copies start; left out or `null` = as soon as the draft starts. */
  start_at?: string | null;
  /** How many days the copies run. Left out = the source campaign's. */
  duration_days?: number;
  /** Meta only: each copy shows the original's post, so its likes and comments stay. Default `false`. */
  keep_engagement?: boolean;
}

/** The targeting of a campaign: the shared fields plus `network` (this network's own). */
export interface AdCampaignTargeting {
  countries?: string[];
  age_min?: number;
  age_max?: number;
  genders?: ("male" | "female")[];
  /** Ids from `ads.targeting.search()` of this network; `include.location` replaces `countries`. */
  network?: AdNetworkTargeting;
  [key: string]: unknown;
}

export interface ListAdCampaignsParams {
  status?: AdCampaignStatus;
  platform?: AdPlatform;
  campaign_type?: "campaign" | "boost";
  /** 1 to 100, default 25. */
  limit?: number;
  offset?: number;
}

/**
 * Network-specific creative fields of a boost.
 * - TikTok (Spark Ads): `spark_auth_code` is required. The post owner makes it
 *   in the TikTok app (video, "...", Ad settings, Ad authorization).
 * - Google (Demand Gen, YouTube videos): `headlines`, `descriptions` and
 *   `logo_url` are required.
 * - Meta, Pinterest, X and LinkedIn boosts need none.
 */
export interface AdCreative {
  spark_auth_code?: string;
  /** Google: 1 to 5 headlines of up to 40 characters. */
  headlines?: string[];
  /** Google: 1 to 5 descriptions of up to 90 characters. */
  descriptions?: string[];
  /** Google: a square logo picture. */
  logo_url?: string;
  long_headlines?: string[];
  business_name?: string;
  /** TikTok traffic boosts: the website the button opens (required there). */
  link?: string;
  landing_page_url?: string;
  [key: string]: unknown;
}

export interface BoostPostParams {
  /** OmniSocials post ID of a published post. */
  post_id: number | string;
  /** OmniSocials ad account ID (from `ads.listAccounts()`, picked in the dashboard). */
  ad_account_id: number | string;
  budget: AdBudget;
  objective?: AdObjective;
  /**
   * `countries` and the audience fields, plus `boost_platform`: the channel of
   * the post when the network boosts two (Meta: `instagram` | `facebook`;
   * LinkedIn: `linkedin_page` | `linkedin`). A LinkedIn profile post
   * (`linkedin`, where `boost_channels` of `ads.capabilities()` lists it)
   * takes no countries, needs `schedule.end_at`, and cannot be paused or
   * changed after it starts: `ads.deleteCampaign()` ends it.
   */
  targeting?: Record<string, unknown>;
  schedule?: AdSchedule;
  creative?: AdCreative;
  name?: string;
}

export interface BoostPostMultiParams extends Omit<BoostPostParams, "ad_account_id"> {
  /** Up to 10 ad accounts: one draft boost per account, each with the SAME budget. */
  ad_account_ids: (number | string)[];
}

/** One target of `ads.boostMulti()`. One failed target never stops the others. */
export interface AdMultiBoostResult {
  ad_account_id: AdId;
  platform?: AdPlatform | null;
  ok: boolean;
  campaign?: AdCampaign;
  error?: string;
  code?: string;
}

/** One campaign of `ads.activateMulti()`. */
export interface AdMultiActivateResult {
  campaign_id: AdId;
  ok: boolean;
  campaign?: AdCampaign;
  error?: string;
  code?: string;
}

/** `{ results }` of `ads.boostMulti()` and `ads.activateMulti()` (no `data` envelope). */
export interface AdMultiResponse<T> {
  results: T[];
  [key: string]: unknown;
}

/**
 * Body of `ads.update()`. A draft changes with `ads:write`. A campaign that
 * reached the network changes only with a key that has `ads:spend` (never on
 * Google); without it the call answers `403 start_in_app`.
 */
export interface UpdateAdCampaignParams {
  name?: string;
  objective?: AdObjective;
  budget?: AdBudget;
  /** Required to RAISE the budget of a running campaign (a key with `ads:spend`, outside `api_draft_only`): the new amount again. */
  confirm_budget_amount?: number;
  /** `network` (this network's own targeting) may change after the start too. */
  targeting?: AdCampaignTargeting;
  /** Only while the campaign is a draft (`400 settings_locked` after the start: duplicate it). */
  settings?: AdNetworkSettings;
  schedule?: AdSchedule;
}

/** An organic post that does better than the workspace median: a boost candidate. */
export interface BoostSuggestion {
  /** The OmniSocials post ID, as a string. */
  post_id: string;
  platform: string;
  published_at: string;
  metric_value: number;
  workspace_median: number;
  /** How many times the median. */
  multiplier: number;
  reason: string;
  description_snippet?: string;
  thumbnail_url?: string;
  [key: string]: unknown;
}

/** One currency's totals in `ads.overview()`. */
export interface AdsCurrencyTotals {
  /** 3-letter ISO code, or `null` for campaigns without a currency. */
  currency: string | null;
  spend: number;
  impressions: number;
  clicks: number;
}

export interface AdsOverview {
  connected_accounts: number;
  campaigns_total: number;
  campaigns_by_status: Record<string, number>;
  totals: {
    /** `null` when the campaigns use more than one currency: read `totals_by_currency`. */
    spend: number | null;
    /** The one currency of `spend`, or `null` when there are several (or none). */
    currency: string | null;
    impressions: number;
    clicks: number;
  };
  /** Spend, impressions and clicks per currency, as the networks report it (these rows are never added together). */
  totals_by_currency: AdsCurrencyTotals[];
  /**
   * The workspace's one display currency: its only currency, else the one a
   * person picked in the OmniSocials app, else the currency of most of the
   * spend. `null` when no currency is known.
   */
  display_currency?: string | null;
  /** Every currency's spend in `display_currency`, at the ECB rate of each day. `null` when no currency is known. */
  totals_converted?: AdsConvertedTotals | null;
  [key: string]: unknown;
}

/**
 * The lifetime spend of every currency in one currency, the workspace's
 * display currency. Each day's spend converts at that day's euro reference
 * rate of the European Central Bank (ECB); spend the daily snapshots do not
 * cover converts at the newest rate. Budgets are never converted.
 */
export interface AdsConvertedTotals {
  /** The display currency (the same as `display_currency`). */
  currency: string;
  /** The converted lifetime spend. With one currency it equals the plain total. Spend in `unconverted` is not in it. */
  spend: number;
  /** Spend in a currency the ECB publishes no rate for (for example ARS), in its own units. Never guessed. */
  unconverted: AdsUnconvertedSpend[];
}

/** Spend in a currency without an ECB rate, in that currency's own units. */
export interface AdsUnconvertedSpend {
  currency: string;
  spend: number;
}

// Keyword research (Google Ads; read-only, never spends)

export interface KeywordIdea {
  keyword: string;
  /** Average monthly Google searches over the last 12 months. */
  avg_monthly_searches: number;
  competition: "low" | "medium" | "high" | "unspecified";
  /** 0 to 100. */
  competition_index: number | null;
  /** Top-of-page bid range in the ad account's currency (major units). */
  low_top_of_page_bid: number | null;
  high_top_of_page_bid: number | null;
  monthly_searches: { year: number | null; month: number | null; searches: number }[];
  /** Only on `ads.keywordMetrics()`. */
  close_variants?: string[];
}

export interface KeywordResearchParams {
  /** Seed keywords, up to 20. Give `keywords`, `url` or both. */
  keywords?: string[];
  /** A landing page or homepage to take ideas from. */
  url?: string;
  /** ISO 3166-1 alpha-2, default `US`. */
  country?: string;
  /** ISO 639-1, default `en`. */
  language?: string;
  /** 1 to 500, default 100. */
  limit?: number;
  /** Only needed when the workspace has more than one Google Ads account. */
  ad_account_id?: string;
}

export interface KeywordResearchResult {
  ad_account_id: string;
  country: string;
  language: string;
  seed: { keywords: string[]; url: string | null };
  total: number;
  cached: boolean;
  ideas: KeywordIdea[];
}

export interface KeywordMetricsParams {
  /** The exact keywords to measure. */
  keywords: string[];
  country?: string;
  language?: string;
  ad_account_id?: string;
}

export interface KeywordMetricsResult {
  ad_account_id: string;
  country: string;
  language: string;
  total: number;
  cached: boolean;
  keywords: KeywordIdea[];
}

// "Create an ad" drafts: one campaign per network with the same ads.

/** A network's state on this server: `preview` = your organisation only. */
export type AdNetworkState = "live" | "preview" | "coming_soon";

/** `ads.capabilities()`: what each network accepts for a new ad. */
export interface AdCapabilities {
  networks: {
    key: AdPlatform;
    label: string;
    runs_on: string;
    identity: string;
    goals: Record<
      string,
      {
        ok: boolean | "approx";
        note?: string;
        reason?: string;
        needsVideo?: boolean;
        /** A goal through the API and MCP only (`api_goals`). */
        apiOnly?: boolean;
        /** What the goal needs: `lead_form`, `conversion`, `messaging`, `phone_number`. */
        needs?: string[];
        [key: string]: unknown;
      }
    >;
    media: Record<string, unknown>;
    text: Record<string, { max: number; shown: number; required: boolean; field?: boolean; noEmoji?: boolean }>;
    ctas: string[];
    no_cta: boolean;
    extra_fields: string[];
    min_daily_budget: { default: number; byCurrency?: Record<string, number> };
    review: string;
    /** The bid strategies `settings.optimization.bidding.strategy` takes on this network. */
    bid_strategies?: string[];
    /** The keys of `settings` this network reads, with a short note each. */
    settings?: Record<string, string>;
    /** The keys of `ads[].network.<network>` this network reads, with a short note each. */
    ad_fields?: Record<string, string>;
    [key: string]: unknown;
  }[];
  goals: string[];
  ctas: { key: string; label: string }[];
  /** The networks open to your organisation for new ads. */
  create_networks: AdPlatform[];
  network_states?: Record<string, AdNetworkState>;
  /** Per network, the channels of a published post that `ads.boost()` can boost on this server (`linkedin`: `linkedin_page`, and `linkedin` where posts of a LinkedIn profile can be boosted). */
  boost_channels?: Record<string, string[]>;
  /** Networks where every API caller stops at the draft, also a key with `ads:spend` (Google): a person starts and changes those ads in the app. The MCP stops at the draft on every network. */
  api_draft_only?: string[];
  /** Per network, the features its API offers (a missing one answers `400 not_supported_on_network`). */
  features?: AdCapabilitiesParity["features"];
  feature_labels?: AdCapabilitiesParity["feature_labels"];
  /** Per network, the targeting types of `ads.targeting.search()`. */
  targeting_types?: AdCapabilitiesParity["targeting_types"];
  /** Goals through the API and MCP only: `lead_generation`, `conversions`, `messages`, `calls`. */
  api_goals?: AdCapabilitiesParity["api_goals"];
  /** Networks where the API may not even pause or delete a campaign that reached the network (Google). */
  api_stop_in_app?: string[];
  [key: string]: unknown;
}

/** `ads.drafts.defaults()`: suggested countries and currency for a new ad. */
export interface AdDraftDefaults {
  countries: string[];
  countries_source: "followers" | "timezone" | "ad_account" | null;
  /** Share of the Instagram followers per country, in percent. */
  follower_share: { country: string; share: number }[];
  currency: string;
  currency_source: "ad_account" | "country" | "default";
  create_networks: AdPlatform[];
  /** The workspace's ad account per network. */
  accounts: Record<
    string,
    { id: AdId; name: string | null; currency: string | null; billing_ok: boolean; needs_reauth: boolean }
  >;
  [key: string]: unknown;
}

export interface AdMediaFile {
  url: string;
  type: "image" | "video";
  width?: number;
  height?: number;
  /** Seconds, for a video. */
  duration?: number;
  /** Cover picture of a video. */
  thumbnail_url?: string;
}

/** One ad of a draft: written once, mapped onto every network. */
export interface AdDraftAd {
  key?: string;
  name?: string;
  media: AdMediaFile[];
  primary_text: string;
  /** A second text: the network tests A against B (a second ad). */
  primary_text_b?: string;
  headline?: string;
  description?: string;
  /** A button key from `ads.capabilities()` `ctas`. */
  cta?: string;
  link: string;
  /** Per network text that replaces the shared text. */
  overrides?: Record<string, { primary_text?: string; headline?: string }>;
  /**
   * Per network extras: Meta `lead_form_id`, `primary_texts`, `headlines`,
   * `creative_features`, `media_ref`, `partnership`; TikTok
   * `spark_auth_code`, `lead_form_id`, `media_ref`; LinkedIn and Pinterest
   * `lead_form_id`; X `media_ref`; Google `business_name`, `logo`,
   * `responsive_search_ad`; Microsoft `business_name`, `long_headline`,
   * `logo`, `responsive_search_ad`; OpenAI (ChatGPT) `context_hints`.
   */
  network?: AdNetworkAdFields;
  /**
   * Meta only, optional: a second picture or video for Stories and Reels,
   * upright 9:16 (1080 x 1920), the same kind as `media`. Without it Meta
   * fits the main file. Not for the engagement goal.
   */
  placement_media?: {
    stories_reels?: Omit<AdMediaFile, "duration">;
  };
}

export interface AdDraftTargeting {
  /** ISO country codes. */
  countries: string[];
  /** `true` lets the network find the audience (no age or gender limits). */
  automatic_audience?: boolean;
  age_min?: number;
  age_max?: number;
  genders?: ("male" | "female")[];
  placements?: "automatic" | "feeds";
  /**
   * LinkedIn's EU political ads statement. Microsoft takes no political ads:
   * `POLITICAL` answers `microsoft_political_ads_not_allowed` there.
   */
  political_intent?: "NOT_POLITICAL" | "POLITICAL";
  /** Meta's special ad categories (e.g. `HOUSING`, `EMPLOYMENT`, `FINANCIAL_PRODUCTS_SERVICES`). */
  special_ad_categories?: string[];
  /** The countries the special ad categories apply to (ISO codes, up to 25). */
  special_ad_category_country?: string[];
  /**
   * Meta's verified payer and beneficiary per regional category, for example
   * `{ TAIWAN_UNIVERSAL: { beneficiary: "...", payer: "..." } }` (Taiwan and
   * Singapore always need one).
   */
  regional_identities?: Record<string, { beneficiary: string; payer?: string }>;
  /**
   * Per network targeting (interests, places, job titles, custom audiences)
   * with ids from `ads.targeting.search()` of that network. A save without
   * `networks` keeps each network's own.
   */
  networks?: Partial<Record<AdPlatform, AdNetworkTargeting>>;
}

/**
 * One ad set of a draft (`ad_sets` of `ads.drafts.create()` and
 * `ads.drafts.update()`, 2026-12-10). It becomes its own campaign on every
 * network of the draft, with its own daily amount and ads. Targeting,
 * schedule, goal and networks come from the draft.
 */
export interface AdDraftAdSet {
  /**
   * The key the draft answered in `ad_sets[].key`. Pass it on
   * `ads.drafts.update()` to keep this ad set and its campaigns. Left out or
   * unknown makes a new ad set.
   */
  key?: string;
  /**
   * At most 80 characters. With 2 or more ad sets each network campaign is
   * named "<draft name> · <set name>". Left out: "Ad set 1", "Ad set 2" and
   * so on; a name used twice gets its number.
   */
  name?: string;
  /**
   * This ad set's daily amount per network, in major units (10 = 10 a day).
   * Left out: the draft's `budget.amount`. The amounts of all ad sets add up.
   */
  budget_amount?: number;
  /** This ad set's own daily amount on one network, for example `{ tiktok: 20 }`. Wins over `budget_amount` there. */
  budget_amounts?: Partial<Record<AdPlatform, number>>;
  /** 1 to 6 ads, the same shape as the flat `ads` of a draft. */
  ads: AdDraftAd[];
}

/** Body of `ads.drafts.create()` and `ads.drafts.update()` (the full draft). */
export interface AdDraftParams {
  name?: string;
  /**
   * `lead_generation`, `conversions`, `messages` and `calls` are API only:
   * each network's goal in `ads.capabilities()` says what it `needs`.
   */
  objective: "traffic" | "engagement" | "awareness" | "video_views" | "lead_generation" | "conversions" | "messages" | "calls";
  /** Network keys, or `{ platform, budget_amount?, ad_account_id?, settings? }` per network. */
  platforms: (
    | AdPlatform
    | {
        platform: AdPlatform;
        budget_amount?: number;
        ad_account_id?: number | string;
        /** The network settings (bidding, conversion goal, lead form, messaging). */
        settings?: AdNetworkSettings;
      }
  )[];
  /** The daily amount per network, in major units. */
  budget: { amount: number; currency: string };
  /**
   * `duration_days: null` = runs until it is stopped.
   *
   * `start_at` = when the ads start: a date and time WITH its offset (ISO
   * 8601), for example `"2026-12-10T07:00:00-05:00"`, at most 90 days ahead
   * (beyond that: "Pick a start within 90 days."). Left out keeps the draft's
   * planned start (on create: no planned start), `null` removes it. The draft
   * still starts only when a person presses Start in OmniSocials; from then on
   * the networks wait for this time, and a time that has passed by then starts
   * at once. Google and Microsoft start on that day in the ad account's time
   * zone (no time of day). A date without a time or without an offset answers
   * `400 validation_error`.
   */
  schedule?: { duration_days?: number | null; start_at?: string | null };
  /**
   * Tracking tags on every new ad (default `true`): `utm_source` (the
   * network), `utm_medium=paid`, `utm_campaign` (the OmniSocials campaign id)
   * and `utm_content` (the OmniSocials ad id) on the ad's link. Your own
   * `utm_*` on the link win, key by key. Never on boosts or ads that already
   * run; a link that would pass the network's length limit stays untagged.
   * Left out keeps the draft's choice; `false` switches them off.
   */
  tracking_tags?: boolean;
  targeting: AdDraftTargeting;
  /**
   * The ads of a draft with one ad set (1 to 6). Leave it out when you send
   * `ad_sets`.
   */
  ads?: AdDraftAd[];
  /**
   * 1 to 20 ad sets (2026-12-10). Each becomes its own campaign on every
   * network, with its own name, daily amount and 1 to 6 ads; targeting,
   * schedule, goal and networks are shared. Send `ads` or `ad_sets`, not
   * both: ads in both answer `400 validation_error`. On `update()` send every
   * ad set again, each with the `key` the draft answered: a set without a
   * known key is new, and a set you leave out loses its campaigns that never
   * started. A draft with 2 or more ad sets refuses the flat `ads`
   * (`400 validation_error`, `param: "ad_sets"`).
   */
  ad_sets?: AdDraftAdSet[];
}

/**
 * `ads.drafts.create()` only: {@link AdDraftParams} plus `batch_id`, the
 * review of several drafts (2026-12-10).
 */
export interface AdDraftCreateParams extends AdDraftParams {
  /**
   * The `batch_id` an earlier draft of this task answered, so this draft
   * joins its review (one page where the person checks and starts every
   * draft of the task). Leave it out on the first draft: it starts a new
   * review. Not a uuid answers `400 validation_error`, not a review of this
   * workspace `404 batch_not_found`, a review with 50 drafts `409 batch_full`;
   * a refused `batch_id` makes no draft.
   */
  batch_id?: string;
}

export interface AdDraftIssue {
  field: string;
  code: string;
  message: string;
}

export interface AdDraftCampaign {
  id: AdId;
  platform: AdPlatform;
  /** The ad set of this campaign (`ad_sets[].key`). An older API leaves it out. */
  set_key?: string;
  /** The ad set's name; `null` on a draft with one ad set that has no name. */
  set_name?: string | null;
  status: AdCampaignStatus | string;
  /** The network never started: a save changes it, a launch starts it. */
  editable?: boolean;
  external_campaign_id?: string | null;
  budget: AdBudget | null;
  ad_account: {
    id: AdId;
    name: string | null;
    currency: string | null;
    billing_ok: boolean;
    needs_reauth: boolean;
  } | null;
  errors: string | null;
  /** The network settings of this campaign. */
  settings?: AdNetworkSettings;
  readiness: {
    ready: boolean;
    issues: AdDraftIssue[];
    ads: { key: string; index: number; ready: boolean; issues: AdDraftIssue[] }[];
  };
}

export interface AdDraft {
  group_id: string;
  name: string;
  objective: string;
  /** `launched` = at least one network started. */
  status: "draft" | "launched";
  /** At least one network never started: `ads.drafts.launch()` can start it. */
  can_launch?: boolean;
  budget: { type: "daily"; amount: number | null; currency: string | null };
  /**
   * `start_at` = the planned start (UTC), `null` = it starts when a person
   * starts the draft. An older API leaves `start_at` out.
   */
  schedule: { duration_days: number | null; start_at?: string | null };
  /** `true` = every new ad gets the four utm tags on its link at the start. An older API leaves it out. */
  tracking_tags?: boolean;
  /**
   * Set on a draft made by `ads.secondChance()`: the campaign its ads come
   * from. `null` on every other draft. An older API leaves it out.
   */
  second_chance?: AdDraftSecondChance | null;
  targeting: AdDraftTargeting;
  /** The ads of the first ad set (a draft with one ad set has only these). */
  ads: AdDraftAd[];
  /**
   * Every ad set of the draft in its order, also on a draft with one ad set.
   * Send them back as `ad_sets` on `update()`, each with its `key`. An older
   * API leaves it out.
   */
  ad_sets?: AdDraftSet[];
  /** One per network; with ad sets, one per ad set and network. */
  campaigns: AdDraftCampaign[];
  /** The builder in the dashboard, where a person checks and starts the ad: hand it over. */
  review_url: string;
  currency_changed?: { platform: string; from: string; to: string } | null;
  /**
   * Read-only: the newest time a person sent this draft to the workspace's
   * client for approval in OmniSocials, with the client's answer. `null` when
   * it was never sent, and for a client's own credential. While it waits,
   * `ads.drafts.launch()` answers `409 waiting_for_client`; saving the draft
   * cancels it (`cancel_reason: "edited"`). An older API leaves it out.
   */
  client_approval?: AdClientApproval | null;
  /**
   * Only in the answer of `ads.drafts.create()`: the review this draft is in.
   * Pass it as `batch_id` on the next drafts of the same task. `null` on a
   * server without reviews; `get()` and `update()` leave it out.
   */
  batch_id?: string | null;
  /**
   * Only in the answer of `ads.drafts.create()`: the page where the person
   * checks every draft of the review (the totals a day per currency, the ad
   * accounts with their caps) and starts them all at once. Only a person
   * starts a review, in OmniSocials: the API cannot. `null` on a server
   * without reviews.
   */
  batch_review_url?: string | null;
  [key: string]: unknown;
}

/** `second_chance` of a draft made by `ads.secondChance()` ({@link AdDraft}). */
export interface AdDraftSecondChance {
  /** The campaign the ads were copied from. */
  from_campaign_id: AdId | number;
  from_name: string | null;
  /** How many ads were copied (text A and text B of one ad count as one). */
  ad_count: number;
  /** Meta: the copies show the original posts, so their likes and comments stay. */
  keep_engagement: boolean;
  /** When the originals paused (once a copy ran); `null` before that. */
  originals_paused_at: string | null;
  [key: string]: unknown;
}

/** One ad set of a draft, as {@link AdDraft} `ad_sets` answers it. */
export interface AdDraftSet {
  /**
   * Send it back in `ad_sets[].key` on `ads.drafts.update()` to keep this ad
   * set. A draft from before ad sets answers its `group_id` here.
   */
  key: string;
  name: string;
  /** The order in the draft (0 = first). */
  position: number;
  /** The ad set's daily amount per network (the lowest of its campaigns), in major units. */
  budget_amount: number | null;
  /**
   * The networks where this ad set has a higher amount (its own amount there,
   * or the network's minimum). `null` when every network has `budget_amount`.
   */
  budget_amounts: Partial<Record<AdPlatform, number>> | null;
  ads: AdDraftAd[];
  /** The campaigns of this ad set, one per network. */
  campaign_ids: AdId[];
}

/** The client's answer on an ad draft (`client_approval` of {@link AdDraft}). */
export interface AdClientApproval {
  /** `waiting` = the client's turn; `changes` = they asked for changes (see `note`). */
  status: "waiting" | "approved" | "changes" | "cancelled" | "expired";
  /** Only with status `cancelled`. */
  cancel_reason: "edited" | "taken_back" | "started" | "deleted" | "sender_left" | "replaced" | null;
  client: { name: string | null };
  sent_at: string;
  decided_at: string | null;
  /** The client's note with "Ask for changes". */
  note: string | null;
  /** What the client approves, as sent, in the ad account's currency (major units). */
  amount: { daily: number | null; total: number | null; currency: string | null; days: number | null };
}

export interface AttachAdDraftAccountParams {
  platform: AdPlatform;
  ad_account_id: number | string;
}

/**
 * `ads.drafts.launch()`: give `confirm_budget_amount` (one daily amount for
 * every network) or `confirm_budget_amounts` (per campaign ID). Each must
 * equal that campaign's daily amount, else `400 budget_confirmation_required`
 * and nothing is written. Needs a key with `ads:spend`: without it the call
 * answers `403 start_in_app` with the draft's page. A network in
 * `api_draft_only` (Google) is skipped with code `start_in_app`.
 */
export interface LaunchAdDraftParams {
  confirm_budget_amount?: number;
  confirm_budget_amounts?: Record<string, number>;
}

export interface LaunchAdDraftResult {
  group: AdDraft;
  /** Per network. `campaign_id` is a string (64-bit ids); `code` `start_in_app` = the person starts it in the app. */
  results: { campaign_id: AdId; platform: AdPlatform; ok: boolean; code?: string; error?: string }[];
}

// ─── Ads > Creatives (made in your brand) ────────────────────────────────────

/** What one make of an ad type produces (`makes[ad_type]` of {@link AdCreativeTypes}). */
export interface AdCreativeMakeSpec {
  asset: "image" | "video" | "carousel";
  /** For example `"4:5"`. */
  ratio: string;
  needs_picture: boolean;
  /** The brief must hold the real facts (a quote, a name, a number, a deal); they are never made up. */
  facts: boolean;
  /** Cards of a carousel; `null` for a picture or a video. */
  cards: number | null;
  [key: string]: unknown;
}

/** `ads.creatives.types()`: the ad types, one example each, and what a make produces. */
export interface AdCreativeTypes {
  /** One example per ad type (format `omnisocials.ad-library/1`); media urls are absolute. */
  items: Record<string, unknown>[];
  /** Word lists: `ad_types` (name, short, why, best_on), `networks`, `industries`, `goals`, `ctas`. */
  taxonomy: Record<string, unknown>;
  /** Per ad type: what a make produces. Its keys are the `ad_type` values `make()` takes. */
  makes: Record<string, AdCreativeMakeSpec>;
  /** Per ad type: a starting brief with the workspace name (fact types have lines to fill in). */
  briefs: Record<string, string>;
  /** Per ad type: why it cannot be made on this server right now; `null` = it can. */
  blocked: Record<string, "copy_not_configured" | "pictures_not_configured" | null>;
  /** The name, website and colours a make uses (the workspace's brand kit). */
  brand: Record<string, unknown>;
  pricing: {
    versions_per_make: number;
    credits_per_version: number;
    credits_per_make: number;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** One card of a carousel version. */
export interface AdCreativeCard {
  url: string;
  width: number;
  height: number;
  library_id: string;
  [key: string]: unknown;
}

/** The made file of a version. For a carousel `url` is the first card and `cards` holds all of them. */
export interface AdCreativeMedia {
  kind: "image" | "video" | "carousel";
  url: string;
  width: number;
  height: number;
  /** Seconds, for a video. */
  duration_s?: number;
  /** A still of a video. */
  poster_url?: string;
  cards?: AdCreativeCard[];
  /** The media Library items of this version. */
  library_ids: string[];
  [key: string]: unknown;
}

/**
 * One version made in Ads > Creatives (by a person or through the API).
 * Named `AdCreativeVersion` because {@link AdCreative} is the creative of a
 * boost.
 */
export interface AdCreativeVersion {
  id: string;
  /** The 3 versions of one make share it. */
  batch_id: string;
  version: number;
  ad_type: string;
  /** For example `"Customer story"`. */
  type_name: string;
  example_id: string | null;
  /** `making` until the file is drawn (usually 10 to 30 seconds); a `failed` version gets its credit back. */
  status: "making" | "ready" | "failed";
  asset: "image" | "video" | "carousel";
  /** `null` until the version is `ready`. `media.url` can go in an ad of `ads.drafts.create()`. */
  media: AdCreativeMedia | null;
  ad_text: { primary_text: string; headline: string; [key: string]: unknown } | null;
  brief: string | null;
  error: { code: string; message: string; [key: string]: unknown } | null;
  /** Credits this version cost (given back when it failed). */
  credits: number;
  source: "dashboard" | "api";
  created_at: string;
  [key: string]: unknown;
}

/** `ads.creatives.make()`: one ad type in your brand. */
export interface MakeAdCreativesParams {
  /** A key of `makes` in `ads.creatives.types()`, for example `"testimonial"`. */
  ad_type: string;
  /** What the ad should say (at most 1,500 characters). Start from `briefs[ad_type]`; for the fact types fill in its lines. */
  brief?: string;
  /** The example the make follows (an `items[].id` of the same type); default the type's own example. */
  example_id?: string;
}

/** `ads.creatives.make()`: the make started; its 3 versions are `making`. */
export interface AdCreativeMakeResult {
  batch_id: string;
  credits_used: number;
  creatives: AdCreativeVersion[];
  [key: string]: unknown;
}

/** `ads.creatives.list()`: newest first, 30 at a time. */
export interface ListAdCreativesParams {
  /** The 3 versions of one make. */
  batch_id?: string;
  /** 1 to 60 (default 30). */
  limit?: number;
  /** A `created_at` (`next_before` of the page before): the next page. */
  before?: string;
}

export interface AdCreativeList {
  creatives: AdCreativeVersion[];
  /** Pass as `before` for the next page; `null` on the last page. */
  next_before: string | null;
  [key: string]: unknown;
}

// ─── Webhooks (management) ───────────────────────────────────────────────────

export type WebhookEventType =
  | "post.scheduled"
  | "post.published"
  | "post.failed"
  | "post.approved"
  | "post.rejected"
  | "ad.status_changed"
  | "x_statistics.paused"
  | "x_statistics.resumed"
  | AdsWebhookEventType;

export interface Webhook {
  id: string;
  url: string;
  events: string[];
  /**
   * The workspace whose events the webhook receives. `null` for an
   * organisation-wide webhook (made in the OmniSocials dashboard), which
   * receives the events of every workspace of the organisation. Webhooks
   * created through the API belong to the key's workspace.
   */
  workspace_id: number | null;
  /**
   * `false` when switched off: by a PATCH, or automatically when the person
   * behind the webhook lost access to its organisation or workspace. An
   * automatic switch-off says why in `last_failure.error`.
   * `update(id, { is_active: true })` switches it on again.
   */
  is_active: boolean;
  last_triggered_at: string | null;
  failure_count: number;
  /**
   * The last failed delivery. After an automatic switch-off: `status` is
   * `null`, `error` says why and `attempts` is 0.
   */
  last_failure: {
    at: string;
    status: number | null;
    error: string;
    attempts: number;
  } | null;
  created_at: string;
  /** Signing secret; only returned on create and rotate-secret. */
  secret?: string;
  [key: string]: unknown;
}

export interface CreateWebhookParams {
  /** HTTPS endpoint that will receive event deliveries. */
  url: string;
  /**
   * Events to subscribe to: post.scheduled, post.published, post.failed,
   * post.approved, post.rejected; for ads ad.status_changed, ad.created,
   * ad.updated, ad.review, ad.delivery_issue, campaign.created,
   * campaign.updated, campaign.budget, lead.received, ads.sync_failed,
   * ads.sync_recovered, ads.initial_sync_completed, ad_rule.triggered;
   * for X statistics x_statistics.paused, x_statistics.resumed.
   */
  events: string[];
}

export interface UpdateWebhookParams {
  url?: string;
  events?: string[];
  is_active?: boolean;
}

export interface RotateWebhookSecretResponse {
  data: {
    id: string;
    /** The new signing secret. Save it; it is only shown once. */
    secret: string;
  };
  message?: string;
  [key: string]: unknown;
}

// ─── Webhook deliveries (incoming events) ────────────────────────────────────

export interface WebhookEventTarget {
  platform: string;
  status: string;
  /** The platform-native post id, when available. */
  native_post_id: string | null;
  /** Present when the target failed. */
  error?: string;
  [key: string]: unknown;
}

/** The `data.approval` object on `post.approved` and `post.rejected` deliveries. */
export interface WebhookEventApproval {
  status: "approved" | "rejected";
  /** User id of the approver who gave the last approval, or who rejected. */
  decided_by: string;
  /** The reason given with a rejection; always `null` on `post.approved`. */
  reason: string | null;
}

/** The JSON object POSTed to your webhook endpoint (and returned by verifyWebhookSignature). */
/**
 * `data` of an `ad.status_changed` delivery: the campaign, not a post. It
 * fires when a campaign changes status, for example `pending_review` to
 * `active` (the network's review passed and spend started) or to `rejected`.
 * Subscribing to it needs the `ads:read` scope on the key and `access_ads`
 * for its person (else `403 insufficient_scope` / `insufficient_permission`).
 * Narrow on `event.type === "ad.status_changed"`, then read
 * `event.data as unknown as AdStatusChangedEventData`.
 */
export interface AdStatusChangedEventData {
  campaign_id: AdId;
  workspace_id: string | number | null;
  name: string | null;
  platform: AdPlatform | null;
  campaign_type: "campaign" | "boost" | null;
  status: AdCampaignStatus;
  previous_status: AdCampaignStatus | null;
  external_campaign_id: string | null;
  budget: AdBudget | null;
}

/**
 * `data` of an `x_statistics.paused` or `x_statistics.resumed` delivery:
 * the organisation's X statistics stopped at 0 credits (`reason`
 * `insufficient_credits`) or started again after credits came in
 * (`credits_added`). One delivery per workspace with X. Narrow on
 * `event.type`, then read `event.data as unknown as XStatisticsEventData`.
 */
export interface XStatisticsEventData {
  workspace_id: number | string | null;
  /** The X account, as in `accounts.list()` (`<workspace_id>_x`). */
  account_id: string;
  reason: "insufficient_credits" | "credits_added" | (string & {});
}

export interface WebhookEvent {
  /** Unique delivery id. */
  id: string;
  type: WebhookEventType | (string & {});
  created_at: string;
  /**
   * A post event's data. For `ad.status_changed` see
   * {@link AdStatusChangedEventData}, for `x_statistics.paused` and
   * `x_statistics.resumed` {@link XStatisticsEventData}. The other ads events carry the
   * campaign (plus `details`) or their own data (a lead, a rule run, an ad
   * account), never a post.
   */
  data: {
    post_id: string | number;
    workspace_id: string | number | null;
    status: string;
    post_type: string | null;
    scheduled_at: string | null;
    published_at: string | null;
    /** Empty on `post.scheduled`, `post.approved` and `post.rejected`. */
    targets: WebhookEventTarget[];
    /** Only on `post.approved` and `post.rejected`. */
    approval?: WebhookEventApproval;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

// ─── Inbox (social inbox) ────────────────────────────────────────────────────

/**
 * Cursor-based pagination used by the inbox list endpoints. Unlike the
 * offset-based `Pagination`, page on by passing `next_cursor` back as the
 * request's `cursor` while `has_more` is true. `next_cursor` is `null` on the
 * last page.
 */
export interface InboxCursorPagination {
  next_cursor: string | null;
  has_more: boolean;
  limit: number;
}

/** A person on the other side of a conversation (or the sender of a message). */
export interface InboxParticipant {
  id: string;
  name: string;
  username: string;
  profile_picture: string | null;
}

/**
 * The post a comment/mention conversation is attached to (null for DMs), so a
 * reply can be drafted with the post in view.
 */
export interface InboxPostRef {
  id: string | null;
  caption: string | null;
  /** Image URL of the post (or the video's cover). */
  thumbnail: string | null;
  /**
   * Public link to the post when the platform provides one (Instagram,
   * Facebook, YouTube, TikTok, LinkedIn, Threads); `null` otherwise.
   */
  url: string | null;
  /**
   * The platform's own media label when known (e.g. `IMAGE`, `VIDEO`,
   * `CAROUSEL_ALBUM` on Instagram); `null` otherwise.
   */
  media_type: string | null;
}

/** Inbox platform identifier. */
export type InboxPlatform =
  | "instagram"
  | "facebook"
  | "linkedin"
  | "tiktok"
  | "youtube"
  | "x"
  | "threads";

export interface InboxConversation {
  conversation_id: string;
  /**
   * Platform identifier, e.g. "instagram", "facebook", "linkedin", "tiktok",
   * "youtube", "x", or "threads".
   */
  platform: string;
  /** Conversation kind: "dm", "comment", or "mention". */
  type: string;
  participant: InboxParticipant;
  unread_count: number;
  last_message: {
    id: string;
    /** "incoming" (from the participant) or "outgoing" (from you). */
    direction: string;
    text: string;
    timestamp: string;
    is_read: boolean;
  };
  /** The related post for comment/mention conversations; null for DMs. */
  post: InboxPostRef | null;
}

export interface InboxMessage {
  id: string;
  conversation_id: string;
  /**
   * Platform identifier, e.g. "instagram", "facebook", "linkedin", "tiktok",
   * "youtube", "x", or "threads".
   */
  platform: string;
  /** Message kind: "dm", "comment", or "mention". */
  type: string;
  /** "incoming" (from the sender) or "outgoing" (from you). */
  direction: string;
  text: string;
  timestamp: string;
  is_read: boolean;
  is_replied: boolean;
  /** Emoji reaction on the message, if any. */
  reaction: string | null;
  /** Parent comment id when this is a threaded comment reply. */
  parent_comment_id: string | null;
  /**
   * Comments and mentions only: `true` when the comment is hidden on the
   * platform (see `inbox.hide`), `false` when it is not. `null` for DMs,
   * which have no notion of hidden.
   */
  hidden: boolean | null;
  /**
   * Facebook, LinkedIn Page and TikTok comments: `true` when the connected
   * account liked the comment (see `inbox.like`), `false` when it did not.
   * On Facebook and LinkedIn it reflects likes made through OmniSocials;
   * TikTok also syncs likes made in the TikTok app. `null` where the
   * platform has no like through OmniSocials (DMs, Instagram, YouTube, X,
   * Threads).
   */
  liked: boolean | null;
  /**
   * Link to the reply or mentioning post on the platform: set on Threads
   * replies and mentions, `null` on the other platforms.
   */
  permalink: string | null;
  /**
   * Media on this message, when present: the first item of `attachments`.
   * Incoming Instagram/Facebook DM images, videos, voice messages and story
   * mentions, and the photos, videos and GIFs of Threads replies and
   * mentions, are re-hosted on our CDN so the URL stays valid indefinitely
   * (the platform's own URL is short-lived). `null` when the message has no
   * media.
   */
  attachment: { url: string; type: InboxAttachmentType } | null;
  /**
   * Every file of this message, in order; empty when it has none. A Threads
   * carousel reply or mention lists each item (up to 20).
   */
  attachments: InboxAttachment[];
  sender: InboxParticipant;
  /** The related post for comment/mention messages; null for DMs. */
  post: InboxPostRef | null;
}

export interface ListInboxConversationsParams {
  /** Filter by platform. */
  platform?: InboxPlatform;
  /** Filter by conversation kind. */
  type?: "dm" | "comment" | "mention";
  /** Only return conversations with unread messages. */
  unread?: boolean;
  /**
   * Only return conversations that still need an answer: the customer's
   * latest DM has no reply after it (Instagram/Facebook DMs past Meta's
   * 24-hour messaging window included: they cannot be answered through the
   * API, but the customer is still waiting), or a comment/mention that has
   * not been replied to and is not hidden. Replies typed in the native apps
   * count as answers (they are mirrored into the inbox). Read state is
   * ignored here; use `inbox.next()` for a work queue.
   */
  unanswered?: boolean;
  /** Max items to return (1-100). */
  limit?: number;
  /** Opaque cursor from a previous response's `pagination.next_cursor`. */
  cursor?: string;
}

export interface ListInboxMessagesParams {
  /** Max items to return. */
  limit?: number;
  /** Opaque cursor from a previous response's `pagination.next_cursor`. */
  cursor?: string;
}

/** `type` of an inbox file, from the fetched bytes (a GIF is `"image"`). */
export type InboxAttachmentType = "image" | "video" | "audio" | "file" | "link";

/** One file of an inbox message. */
export interface InboxAttachment {
  url: string;
  type: InboxAttachmentType;
  /** A still of a Threads video, on our CDN; `null` otherwise. */
  thumbnail_url: string | null;
}

export interface ReplyInboxParams {
  /** Reply text. Optional when `attachment_url` is set — an attachment-only
   * reply is allowed. */
  text?: string;
  /** Public URL of a single media asset to attach (Facebook and Instagram
   * DMs only; other platforms are text-only). */
  attachment_url?: string;
  /** Attachment kind; pair with `attachment_url`. */
  attachment_type?: "image" | "video" | "audio" | "file";
  /**
   * For comment and mention threads: the inbox id of the specific incoming
   * comment being answered (`message.id` from `inbox.next()`, or a message
   * `id` from `inbox.getMessages()`). Every comment on a post shares one
   * conversation, so without it the reply is posted under the newest
   * comment on the post, which may be a different person than the one you
   * drafted for. Always pass it when replying to an item served by the
   * queue. Ignored for DMs (a DM reply goes to the conversation). 404
   * `not_found` when it is not an incoming message of this conversation.
   */
  message_id?: string;
  /**
   * When `true`, the response also carries `next` (the next conversation
   * that needs an answer, the same object as `inbox.next()`'s `data`, using
   * its default queue order and filters) and `remaining`. Saves the extra
   * call when working through the inbox.
   */
  include_next?: boolean;
  /**
   * Facebook comment replies only: when `true`, OmniSocials puts the tag
   * `@[<commenter id>]` before the text, so the reply starts with the
   * commenter's name as a clickable link and Facebook notifies them. Do not
   * write the name or `@[id]` in `text` yourself. Only on comments on the
   * Facebook Page's own posts; any other conversation (other platforms,
   * Facebook DMs and mention conversations, a comment with no Facebook user
   * id) answers 400 `mention_not_supported` and nothing is sent. The
   * response then carries `mention` with the result.
   */
  mention_author?: boolean;
}

/** What happened to the tag of a reply sent with `mention_author: true`. */
export type InboxMentionStatus =
  | "tagged"
  | "plain_name"
  | "failed"
  | "unverified";

/**
 * Result of `mention_author: true` on `inbox.reply`.
 * - `tagged`: Facebook shows the name as a clickable tag and notifies the
 *   person.
 * - `plain_name`: Facebook did not accept the tag; OmniSocials edited the
 *   reply so it starts with "@Name" as plain text (no link, no notification).
 * - `failed`: Facebook did not accept the tag and the edit failed; the reply
 *   can show the raw `@[id]` text. Delete it (`inbox.deleteMessage(data.id)`) and
 *   send it again without `mention_author`.
 * - `unverified`: the reply was posted, but OmniSocials could not read it
 *   back from Facebook to check the tag.
 */
export interface InboxReplyMention {
  status: InboxMentionStatus;
  /** The commenter's name (null when Facebook did not send it). */
  name: string | null;
  /** One sentence that explains the status. */
  message: string;
  [key: string]: unknown;
}

/** List envelope for inbox conversations (cursor-paginated). */
export interface InboxConversationsResponse {
  data: InboxConversation[];
  pagination: InboxCursorPagination;
  [key: string]: unknown;
}

/** List envelope for inbox messages (cursor-paginated). */
export interface InboxMessagesResponse {
  data: InboxMessage[];
  pagination: InboxCursorPagination;
  [key: string]: unknown;
}

export interface InboxMarkReadResponse {
  conversation_id: string;
  /** Number of messages that were newly marked read. */
  marked_read: number;
  [key: string]: unknown;
}

/** Single-item envelope for the message created by a reply. */
export interface InboxReplyResponse {
  data: InboxMessage;
  message?: string;
  /**
   * Only when `include_next` was set: the next conversation that needs an
   * answer (the same object as `inbox.next()`'s `data`), or `null` when
   * nothing is waiting.
   */
  next?: InboxNextUnanswered | null;
  /**
   * Only when `include_next` was set: unanswered items still waiting after
   * `next` (capped at 500).
   */
  remaining?: number;
  /**
   * Only when `mention_author` was set: whether Facebook made the
   * commenter's name a clickable tag (see `InboxReplyMention`).
   */
  mention?: InboxReplyMention;
  [key: string]: unknown;
}

export interface HideInboxParams {
  /** `true` hides the reply, `false` unhides it. Defaults to `true`. */
  hide?: boolean;
}

/** Single-item envelope for the message returned by `inbox.hide`. */
export interface InboxHideResponse {
  data: InboxMessage;
  message?: string;
  [key: string]: unknown;
}

export interface LikeInboxParams {
  /** `true` likes the comment, `false` removes the like. Defaults to `true`. */
  like?: boolean;
}

/** Single-item envelope for the comment returned by `inbox.like`. */
export interface InboxLikeResponse {
  data: InboxMessage;
  [key: string]: unknown;
}

/** The `data` of `inbox.deleteMessage()`. */
export interface InboxDeletedMessage {
  /** The deleted message id. */
  id: string;
  conversation_id: string;
  /** Inbox ids of replies removed together with the comment. */
  removed_reply_ids: string[];
}

/** Response envelope for `inbox.deleteMessage()`. */
export interface InboxDeleteMessageResponse {
  data: InboxDeletedMessage;
  [key: string]: unknown;
}

/** Query params for `inbox.next()`. All optional. */
export interface InboxNextParams {
  /** Only items from one platform. */
  platform?: InboxPlatform;
  /** Only items of one type. */
  type?: "dm" | "comment" | "mention";
  /**
   * `"oldest"` (default) serves the item that has waited longest first;
   * `"newest"` the most recent.
   */
  order?: "oldest" | "newest";
  /**
   * Also serve items that were marked read but never answered. Defaults to
   * `false`: only unread items are served, so marking a conversation read is
   * the durable way to skip it.
   */
  include_read?: boolean;
  /**
   * Conversation ids to leave out of this call (a session-local skip; up to
   * 100). Sent comma-separated.
   */
  exclude?: string[];
}

/**
 * Whether a reply can still be sent through the API. Only Instagram and
 * Facebook DMs have a window (Meta: 24 hours after the customer's last
 * message); every other item has `open: true` and `closes_at: null`.
 */
export interface InboxReplyWindow {
  /**
   * `false` when the item is an Instagram/Facebook DM whose 24-hour window
   * has closed. It is still served (the customer is still waiting), but
   * `inbox.reply` answers 422 `outside_messaging_window`: answer it from
   * the Instagram or Facebook app (that reply is mirrored into the inbox
   * and clears the item) or mark the conversation read to skip it.
   */
  open: boolean;
  /**
   * When the window closes or closed (the customer's last message + 24 h);
   * `null` when there is no window.
   */
  closes_at: string | null;
}

/**
 * The next conversation that needs an answer, with everything needed to
 * draft the reply.
 */
export interface InboxNextUnanswered {
  conversation: InboxConversation;
  /**
   * The unanswered incoming message itself: the customer's latest DM, or the
   * specific comment. Its `id` is what `inbox.hide`, `inbox.like` and
   * `inbox.deleteMessage` take, and the `message_id` to pass to `inbox.reply` on comment threads
   * (so the reply lands under this comment, not under the newest one on the
   * post); its `conversation_id` is what `inbox.reply` takes.
   */
  message: InboxMessage;
  /**
   * The conversation so far, oldest first (the most recent 50 messages for
   * long DM threads).
   */
  messages: InboxMessage[];
  /** Whether `inbox.reply` can still answer this item; see `InboxReplyWindow`. */
  reply_window: InboxReplyWindow;
}

/** Response envelope for `inbox.next()`. */
export interface InboxNextResponse {
  /** The next item, or `null` when nothing is waiting. */
  data: InboxNextUnanswered | null;
  /**
   * Unanswered items still waiting after this one (capped at 500). `0` when
   * `data` is `null`.
   */
  remaining: number;
  [key: string]: unknown;
}

// ─── Health ──────────────────────────────────────────────────────────────────

export interface HealthResponse {
  status: string;
  version: string;
  timestamp: string;
  [key: string]: unknown;
}
