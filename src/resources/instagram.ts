import type { OmniSocials } from "../client.js";
import type { InstagramLookupResponse } from "../types.js";

export class InstagramResource {
  constructor(private readonly client: OmniSocials) {}

  /**
   * `GET /instagram/lookup?username=` - check one exact Instagram username
   * (with or without `@`) before you tag it in `user_tags`. `data.found` is
   * `true` with the `account` for a public business or creator account.
   * `false` does not prove that the username is free: Instagram gives the
   * same answer for a personal, private or age-restricted account. A lookup
   * that could not run throws an `APIError` (409 for a missing connection,
   * 429 for a limit, 502 when Instagram did not answer), so it never looks
   * like "not found". 100 lookups an hour per workspace.
   */
  lookup(username: string): Promise<InstagramLookupResponse> {
    return this.client.get("/instagram/lookup", { username });
  }
}
