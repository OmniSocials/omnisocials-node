import type { OmniSocials } from "../client.js";
import type {
  CalendarNoteDeleteResponse,
  CalendarNoteList,
  CalendarNoteResponse,
  CreateCalendarNoteParams,
  ListCalendarNotesParams,
  UpdateCalendarNoteParams,
} from "../types.js";

/**
 * Calendar notes and manual posts. A manual post (`kind: "manual_post"`) is a
 * placeholder for a post the team makes by hand in the network's own app (a
 * format or a network OmniSocials does not publish, for example a Story with
 * a poll or a WhatsApp status). OmniSocials never publishes it; with a time,
 * its maker gets a notice in the app's bell at that time, and someone marks
 * it as posted with `update(id, { posted: true })`. Reads need `posts:read`,
 * writes `posts:write`.
 */
export class CalendarNotesResource {
  constructor(private readonly client: OmniSocials) {}

  /**
   * `GET /calendar/notes` - the notes and manual posts by day, from
   * `start_date` to `end_date` (default today and the next 30 days, at most
   * 366 days) in `timezone`. `state: "due"` lists the manual posts whose time
   * passed and that nobody marked as posted.
   */
  list(params: ListCalendarNotesParams = {}): Promise<CalendarNoteList> {
    return this.client.get("/calendar/notes", {
      start_date: params.start_date,
      end_date: params.end_date,
      kind: params.kind,
      state: params.state,
      timezone: params.timezone,
    });
  }

  /**
   * `GET /calendar/notes/:id` - one note or manual post of the key's
   * workspace (another workspace's id answers 404). `timezone` sets the zone
   * of `time` and `state`.
   */
  get(id: string, params: { timezone?: string } = {}): Promise<CalendarNoteResponse> {
    return this.client.get(`/calendar/notes/${encodeURIComponent(id)}`, {
      timezone: params.timezone,
    });
  }

  /**
   * `POST /calendar/notes` - add a note, or a manual post
   * (`kind: "manual_post"`, 1 to 6 `channels`). With a `time` the maker gets
   * a notice in the app's bell at that time (`remind: false` turns it off).
   */
  create(params: CreateCalendarNoteParams): Promise<CalendarNoteResponse> {
    return this.client.post("/calendar/notes", params);
  }

  /**
   * `PATCH /calendar/notes/:id` - change, move (`date`), or mark a manual
   * post as posted (`posted: true`, optional `posted_url`) or back
   * (`posted: false`). `null` clears `description`, `time`, `format` and
   * `posted_url`, and puts the default `color` back. A plain note only its maker changes (`403 forbidden`); a
   * manual post is the team's.
   */
  update(id: string, params: UpdateCalendarNoteParams): Promise<CalendarNoteResponse> {
    return this.client.patch(`/calendar/notes/${encodeURIComponent(id)}`, params);
  }

  /**
   * `DELETE /calendar/notes/:id` - delete a note or manual post (a queued
   * bell does not ring). Resolves to `{ data: { id, deleted: true } }`.
   */
  delete(id: string): Promise<CalendarNoteDeleteResponse> {
    return this.client.delete(`/calendar/notes/${encodeURIComponent(id)}`);
  }
}
