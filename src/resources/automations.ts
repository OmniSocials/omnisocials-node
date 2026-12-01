import type { OmniSocials } from "../client.js";
import type {
  Automation,
  AutomationEventsResponse,
  AutomationResults,
  AutomationResultsParams,
  AutomationStory,
  CreateAutomationParams,
  ItemResponse,
  ListAutomationEventsParams,
  ListAutomationsParams,
  ListResponse,
  UpdateAutomationParams,
} from "../types.js";

export class AutomationsResource {
  constructor(private readonly client: OmniSocials) {}

  /**
   * `GET /automations` - list the workspace's comment-to-DM automations,
   * optionally filtered by `status` (`active`, `paused`, `completed`), by
   * `platform` (`instagram`, `facebook`, `x`) or by the OmniSocials `post_id`
   * they are bound to. Requires the `automations:read` scope (opt-in on the
   * API key).
   */
  list(params: ListAutomationsParams = {}): Promise<ListResponse<Automation>> {
    return this.client.get("/automations", {
      status: params.status,
      platform: params.platform,
      post_id: params.post_id,
    });
  }

  /**
   * `GET /automations/:id` - fetch a single automation. Requires the
   * `automations:read` scope (opt-in on the API key).
   */
  get(id: string): Promise<ItemResponse<Automation>> {
    return this.client.get(`/automations/${encodeURIComponent(id)}`);
  }

  /**
   * `POST /automations` - create a comment-to-DM automation: a keyword in an
   * Instagram comment (or a DM, or a story reply) is answered with a DM, once
   * per person, with an optional public reply under the comment. With
   * `platform: "facebook"` it runs on a Facebook Page: a keyword in a comment
   * or a Messenger message to the Page is answered in Messenger (no story
   * replies). With `platform: "x"` it answers a keyword in a DM to the X
   * account: `trigger.kinds` must be `["dm"]` (X allows an automated DM
   * only after the person wrote first), with no post and no public reply;
   * an active X automation needs X DMs on for the workspace
   * (`409 x_dms_off`; `status: "paused"` always saves), and every X answer
   * ends with "Reply STOP to stop automatic messages.". Bind it to one post with `post_id` (an OmniSocials post that
   * goes to the channel, scheduled or live; one automation per post and
   * platform), `instagram_media_id` (an Instagram post published outside
   * OmniSocials) or `facebook_post_id` (a Page post published outside
   * OmniSocials; implies `facebook`), at most one; `trigger.scope`
   * `next_post` or `any` needs none. `actions.dm.text` is required. Meta
   * rules: one private reply per comment, within 7 days; OmniSocials caps
   * sends at 700 DMs an hour per account and platform, and on X at 15 per
   * 15 minutes and 450 a day; an answer over a cap waits in a queue
   * (`queued`) for up to about a day on Instagram and Facebook (an hour on
   * X). `actions.follow_gate` (Instagram only)
   * sends the link only to people who follow the account: a comment gets a
   * first message with a button, a tap checks the follow, and a DM or story
   * reply is checked at once; the person waits as outcome `waiting` until
   * they follow. `actions.follow_up` (Instagram and Facebook) sends one more
   * DM `delay_hours` (1 to 23, default 23) after the answer. Meta allows an
   * automatic message only within 24 hours after the person's last DM,
   * button tap or quick reply, so on an Instagram comment with Follow first
   * off the first DM becomes a tap step (a short text with one button, see
   * `follow_up.tap`): the tap sends the link, and until then the event is
   * `waiting`. A Facebook comment answer has no button: only people who
   * answer the DM in Messenger get the follow-up. `actions.dm.button`
   * (`{ title, url }`, Instagram and Facebook; `url` an `https://` address
   * of up to 900 characters) puts a link button under the DM that counts taps (`stats.linked`, `stats.clicked`): the DM text then
   * holds 640 characters (else 1000). Instagram shows it on every answer;
   * Facebook on a DM answer in Messenger, while a Facebook comment answer
   * carries the address on its own line instead (not counted). Taps go
   * through a short link on OmniSocials that forwards to `url` (for 60
   * days after the DM, while the organisation has a plan); a link in the
   * DM text itself is never rewritten or counted. `trigger.match`
   * `word` (default) also catches the forms people write a keyword in
   * (capitals, accents, fancy letters, longer letter runs like "guideee", a
   * plural or common ending like "guides"), never part of another word
   * ("linkedin" does not match "link"), no typos. Requires the
   * `automations:write` scope (opt-in on the API key). Errors:
   * `400 validation_error`, `400 follow_gate_instagram_only`,
   * `400 follow_up_not_supported` (`follow_up.enabled: true` on X),
   * `400 dm_button_not_supported` (`dm.button` on X: put the link in the
   * DM text), `400 post_not_instagram`, `400 post_not_facebook`,
   * `400 post_required`, `404 post_not_found`, `404 instagram_media_not_found`,
   * `404 facebook_post_not_found`, `409 instagram_not_connected`,
   * `409 instagram_needs_reauth`, `409 facebook_not_connected`,
   * `409 facebook_needs_reauth`, `409 x_not_connected`, `409 x_dms_off`,
   * `409 automation_exists` (the error body also carries `automation_id`).
   */
  create(params: CreateAutomationParams): Promise<ItemResponse<Automation>> {
    return this.client.post("/automations", params);
  }

  /**
   * `PATCH /automations/:id` - partial update. Each section (`trigger`,
   * `actions`, `limits`) is merged into the stored one; keys you omit keep
   * their value: new `trigger.keywords` keep the kinds, the scope and the
   * match; a new `actions.dm.text` keeps the public reply; `limits.stop_at`
   * keeps `max_sends`. `public_reply.enabled: false` or `variations: []`
   * turns the public reply off; `follow_gate: { enabled: false }` turns
   * Follow first off and keeps its texts, `follow_gate: null` turns it off,
   * new texts keep the switch; `follow_up` merges the same way (`tap`
   * key by key, `button: null` removes the button, `null`, `false` or
   * `{ enabled: false }` turns it off and keeps the texts);
   * `dm.button: null` removes the DM's link button and a new `button`
   * replaces it (left out, the stored one stays);
   * `limits.max_sends: null` removes that
   * limit. `status: "paused"` pauses and `"active"` resumes; another
   * `post_id` / `instagram_media_id` / `facebook_post_id` moves the
   * automation to that post. The platform cannot change
   * (`400 platform_immutable`). `status: "active"` on an X automation needs
   * X DMs on for the workspace (`409 x_dms_off`). A `completed` automation
   * starts again when its limits or trigger change. Requires the `automations:write` scope.
   * `400 no_fields` when the body is empty; `400 follow_up_not_supported`
   * for `follow_up.enabled: true` on an X automation;
   * `400 dm_button_not_supported` for a `dm.button` on an X automation.
   */
  update(id: string, params: UpdateAutomationParams): Promise<ItemResponse<Automation>> {
    return this.client.patch(`/automations/${encodeURIComponent(id)}`, params);
  }

  /**
   * `DELETE /automations/:id` - delete an automation. Resolves to `null`
   * (204). Requires the `automations:write` scope.
   */
  delete(id: string): Promise<null> {
    return this.client.delete(`/automations/${encodeURIComponent(id)}`);
  }

  /**
   * `GET /automations/:id/events` - the automation's activity: one event per
   * person it answered, skipped or failed on. Filter by `outcome` (`sent`,
   * `skipped`, `failed`, `pending`, `queued`, `opted_out`, `waiting`, or
   * `not_sent` = `skipped` and `failed` together, the people who got no DM) and
   * by `filter` (`clicked` = tapped the DM's link button, `answered` = wrote
   * back within 7 days of the answer); `limit` is 1 to 100 (default 25),
   * `offset` skips. Requires the `automations:read` scope.
   *
   * Note the response shape (see {@link AutomationEventsResponse}): not the
   * plain list envelope but `{ data, counts, pagination }`, where `counts`
   * is the number of events per outcome, plus `clicked` and `answered`
   * (these overlap the outcomes: do not add them up). Each event carries
   * `linked`, `clicked_at`, `replied_at`, `match` (the keyword and the form
   * the person wrote it in, or `null`), `follow_up`
   * (where the follow-up of that answer is: `state`, `due_at`, `sent_at`,
   * `reason`, `reason_label`, `platform_message_id`, `clicked_at`; `null`
   * when it has none) and `follow_gate.mode` (`follow`, or `tap` for the tap step of a
   * follow-up).
   */
  listEvents(
    id: string,
    params: ListAutomationEventsParams = {}
  ): Promise<AutomationEventsResponse> {
    return this.client.get(`/automations/${encodeURIComponent(id)}/events`, {
      outcome: params.outcome,
      filter: params.filter,
      limit: params.limit,
      offset: params.offset,
    });
  }

  /**
   * `GET /automations/:id/results` - how one automation did over a period:
   * the steps people went through (`commented`, `got_dm`, `tapped`,
   * `got_link`, `followed`, `linked`, `clicked`, `follow_ups`,
   * `follow_up_clicked`, `answered`, `variants`, `public_replies`), the
   * comments on its posts (`comments`, `null` without a comment trigger),
   * why people got no DM (`not_sent`, most first), one count per step per
   * day (`series`: `sent`, `clicked`, `commented`, `answered`, `not_sent`,
   * `tapped`, `got_link`, `follow_ups`; per week from Monday for `all`) and
   * the posts that went live through OmniSocials on the automation's
   * channel in the period (`posts`, oldest first, at most 9; empty on X and
   * without a comment trigger). `period` is `7d`, `30d` (default) or `all`;
   * `time_zone` (an IANA name, default UTC) sets the days of `series` and
   * `posts`. Requires the `automations:read` scope. `400 validation_error`
   * for another `period`, `404 not_found` when the automation is not in the
   * key's workspace.
   */
  results(
    id: string,
    params: AutomationResultsParams = {}
  ): Promise<ItemResponse<AutomationResults>> {
    return this.client.get(`/automations/${encodeURIComponent(id)}/results`, {
      period: params.period,
      time_zone: params.time_zone,
    });
  }

  /**
   * `GET /automations/:id/events/:event_id/story` - one person's whole story
   * with the automation (the dashboard's person panel): the event (the same
   * object as a row of `listEvents()`), what they commented or wrote
   * (`said`), the post the comment is on (`post`), the DM the automation
   * sends now (`dm`) and the DM conversation with them from the comment to
   * 8 days later (`messages`: the answer, the link, the follow-up, their
   * replies and the team's). Take `eventId` from `listEvents` (`filter:
   * "clicked"` or `"answered"` lists the people who tapped or wrote back).
   * Requires the `automations:read` scope; `messages`, and `said` for a
   * `dm` or `story_reply`, are `null` unless the key also has `inbox:read`.
   * `400 validation_error` when `eventId` is not a number, `404 not_found`
   * when the automation is not in the key's workspace or the event is not
   * one of its events.
   */
  eventStory(id: string, eventId: string): Promise<ItemResponse<AutomationStory>> {
    return this.client.get(
      `/automations/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/story`
    );
  }
}
