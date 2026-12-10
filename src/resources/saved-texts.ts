import type { OmniSocials } from "../client.js";
import type {
  CreateSavedTextParams,
  ItemResponse,
  ListResponse,
  ListSavedTextsParams,
  SavedText,
  UpdateSavedTextParams,
} from "../types.js";

/**
 * Saved texts: a first comment or a DM the workspace saved once under a name,
 * to pick again next to the field in the app (the Saved menu). A pick copies
 * the text, nothing points at the saved text: pass `text` as a channel's
 * `first_comment` on posts.create, or as an automation's `actions.dm.text`
 * (and `button` as `actions.dm.button`). Uses the `posts:read` /
 * `posts:write` scopes; reading also needs a role that may create and
 * schedule posts or use the social inbox (403 `insufficient_permission`).
 * Errors carry `invalid_kind`, `name_required`, `text_required`,
 * `text_too_long`, `invalid_button`, `duplicate_name`, `no_fields`,
 * `kind_cannot_change` (400), `not_found` (404) and `saved_text_limit`
 * (409, 200 per kind per workspace).
 */
export class SavedTextsResource {
  constructor(private readonly client: OmniSocials) {}

  /**
   * `GET /saved-texts` - the workspace's saved texts. `kind` lists only
   * first comments (`"first_comment"`) or DMs (`"dm"`); without it both
   * kinds come back, ordered by kind, then name.
   */
  list(params: ListSavedTextsParams = {}): Promise<ListResponse<SavedText>> {
    return this.client.get("/saved-texts", { kind: params.kind });
  }

  /** `GET /saved-texts/:id` - one saved text. */
  get(id: string): Promise<ItemResponse<SavedText>> {
    return this.client.get(`/saved-texts/${encodeURIComponent(id)}`);
  }

  /**
   * `POST /saved-texts` - save a text. A first comment holds 1 to 2,200
   * characters, a DM 1 to 1,000 (640 with a `button`); a longer text is
   * refused, never cut. `button` is for a DM only. The name is unique per
   * kind in the workspace (case-insensitive).
   */
  create(params: CreateSavedTextParams): Promise<ItemResponse<SavedText>> {
    return this.client.post("/saved-texts", params);
  }

  /**
   * `PATCH /saved-texts/:id` - change the name, the text or the button. A
   * key you leave out keeps its value; `button: null` removes the button.
   * The kind never changes.
   */
  update(id: string, params: UpdateSavedTextParams): Promise<ItemResponse<SavedText>> {
    return this.client.patch(`/saved-texts/${encodeURIComponent(id)}`, params);
  }

  /** `DELETE /saved-texts/:id` - delete a saved text. Resolves to `null` (204). */
  delete(id: string): Promise<null> {
    return this.client.delete(`/saved-texts/${encodeURIComponent(id)}`);
  }
}
