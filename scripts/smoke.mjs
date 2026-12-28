/**
 * Smoke test for the built SDK. Run `npm run build` first, then:
 *   node scripts/smoke.mjs
 *
 * Verifies: ESM import, client construction, resource method surface,
 * webhook signature round-trip (same scheme as backend webhookDispatcher.js),
 * and that the CJS build loads via require().
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

// ─── ESM import ───────────────────────────────────────────────────────────────
const esm = await import("../dist/esm/index.js");
const {
  OmniSocials,
  verifyWebhookSignature,
  AuthenticationError,
  WebhookVerificationError,
  RateLimitError,
  APIError,
  OmniSocialsError,
  VERSION,
} = esm;

// Structural version check: the constant must match the manifest, so this
// script never needs stamping on release (scripts/set-version.mjs syncs both).
const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
);
assert.equal(VERSION, pkg.version, "VERSION constant should match package.json");
assert.match(VERSION, /^\d+\.\d+\.\d+/, "VERSION should be semver");

// Missing key throws AuthenticationError at construction time.
const savedEnvKey = process.env.OMNISOCIALS_API_KEY;
delete process.env.OMNISOCIALS_API_KEY;
assert.throws(() => new OmniSocials(), AuthenticationError);
if (savedEnvKey !== undefined) process.env.OMNISOCIALS_API_KEY = savedEnvKey;

// Construct with a fake key.
const client = new OmniSocials({ apiKey: "omsk_test_fake", maxRetries: 0 });
assert.equal(client.baseUrl, "https://api.omnisocials.com/v1");
assert.equal(client.timeout, 30000);

// Resource method surface (every endpoint in the DESIGN.md inventory).
const surface = {
  posts: ["list", "get", "recentPlatform", "create", "createAndPublish", "update", "delete", "publish", "approve", "reject", "getApproval"],
  media: ["list", "get", "upload", "uploadFromUrl", "uploadFromBase64", "createUploadUrl", "check", "update", "delete"],
  folders: ["list", "create", "update", "delete"],
  hashtagSets: ["list", "get", "create", "update", "delete"],
  savedTexts: ["list", "get", "create", "update", "delete"],
  calendarNotes: ["list", "get", "create", "update", "delete"],
  tags: ["list", "create", "update", "delete", "apply"],
  accounts: ["list", "get", "update"],
  analytics: ["post", "posts", "refreshPost", "overview", "accounts", "bestTimes", "tags"],
  credits: ["get"],
  locations: ["search", "validate"],
  instagram: ["lookup"],
  pinterest: ["listProducts", "validateProduct"],
  automations: ["list", "get", "create", "update", "delete", "listEvents", "results", "eventStory"],
  ads: ["listAccounts", "capabilities", "list", "get", "boost", "boostMulti", "update", "activate", "activateMulti", "pause", "resume", "delete", "overview", "suggestions", "researchKeywords", "keywordMetrics", "secondChance"],
  webhooks: ["list", "get", "create", "update", "delete", "rotateSecret"],
  limits: ["list"],
  featureRequests: ["create", "list", "get"],
};
for (const [resource, methods] of Object.entries(surface)) {
  assert.ok(client[resource], `client.${resource} missing`);
  for (const method of methods) {
    assert.equal(
      typeof client[resource][method],
      "function",
      `client.${resource}.${method} is not a function`
    );
  }
}
assert.equal(typeof client.health, "function", "client.health missing");
for (const method of ["defaults", "create", "get", "update", "delete", "attachAccount", "launch"]) {
  assert.equal(typeof client.ads.drafts[method], "function", `client.ads.drafts.${method} is not a function`);
}
// Ads > Creatives (adsCreatives.js): one method per route.
for (const method of ["types", "make", "list", "get", "delete"]) {
  assert.equal(typeof client.ads.creatives[method], "function", `client.ads.creatives.${method} is not a function`);
}
// POST /ads/campaigns is gone (campaigns without ads could never start).
assert.equal(client.ads.create, undefined, "client.ads.create was removed");

// Ads API parity sub-resources (2026-11-05): one method per route of adsParity.js.
const adsSurface = {
  objects: ["tree", "get", "update", "setStatus", "duplicate", "importStatus", "startImport", "listExternal", "getExternal"],
  campaignAds: ["list", "add", "get", "setStatus", "review"],
  comments: ["list", "reply", "hide", "delete"],
  targeting: ["search", "browse", "reachEstimate", "bidSuggestions"],
  audiences: ["list", "create", "get", "update", "delete", "addMembers", "removeMembers", "addCompanies"],
  leadForms: ["list", "create", "get", "update", "delete", "sendTestLead"],
  leads: ["list", "counts", "update"],
  conversions: ["destinations", "goals", "createCustom", "sendEvents", "sendRouted", "listRoutes", "setRoute", "deleteRoute", "log"],
  insights: ["query", "campaign", "ad", "timeline", "performance", "alerts"],
  reports: ["list", "start", "get"],
  rules: ["list", "create", "templates", "preview", "activity", "undo", "get", "update", "delete", "previewSaved", "runs"],
  results: ["list", "upload", "totals", "metrics", "putMetric"],
  media: ["list", "upload", "get", "delete"],
  previews: ["create", "forAd"],
  partnership: ["listContent", "listPermissions", "setPermission"],
  accounts: ["identities", "health", "finance", "updateSettings", "listUsers", "addUser", "removeUser", "activity", "businesses", "dsa", "hierarchy"],
  reachFrequency: ["create", "get", "cancel", "reserve"],
  studies: ["list", "create"],
  budgetSchedules: ["list", "create", "delete"],
  google: ["searchTerms", "recommendations", "keywords", "assets", "sharedBudgets", "bidStrategies", "adSchedule", "labels", "localServicesLeads"],
};
let adsMethodCount = 0;
for (const [sub, methods] of Object.entries(adsSurface)) {
  assert.ok(client.ads[sub], `client.ads.${sub} missing`);
  for (const method of methods) {
    assert.equal(typeof client.ads[sub][method], "function", `client.ads.${sub}.${method} is not a function`);
    adsMethodCount += 1;
  }
}
for (const method of ["bulkStatus", "duplicate"]) {
  assert.equal(typeof client.ads[method], "function", `client.ads.${method} is not a function`);
  adsMethodCount += 1;
}
assert.equal(adsMethodCount, 113, "every route of adsParity.js has one method");

// ─── Ads money calls are never sent twice ─────────────────────────────────────
// A launch or activation that answered 5xx may have started spend, so it is
// not retried; a plain read is. Uses a stub fetch, no network.
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method, body: init.body });
    return new Response(JSON.stringify({ error: { code: "bad_gateway", message: "upstream" } }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const money = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 2 });
    await assert.rejects(money.ads.drafts.launch("g-1", { confirm_budget_amount: 10 }));
    assert.equal(calls.length, 1, "a launch must not be retried after a 502");
    assert.equal(calls[0].method, "POST");
    assert.match(calls[0].url, /\/ads\/drafts\/g-1\/launch$/);
    assert.deepEqual(JSON.parse(calls[0].body), { confirm_budget_amount: 10 });

    calls.length = 0;
    await assert.rejects(money.ads.activate(7, 25));
    assert.equal(calls.length, 1, "an activation must not be retried after a 502");
    assert.deepEqual(JSON.parse(calls[0].body), { confirm_budget_amount: 25 });

    // Every parity call that can start or raise spend is sent once after a 502.
    const parityMoney = {
      "objects.update": [() => money.ads.objects.update(3, "ad_set", "238", { budget: { amount: 40, currency: "EUR" }, confirm_budget_amount: 40 }), "PATCH", /\/ads\/accounts\/3\/objects\/ad_set\/238$/],
      "objects.setStatus": [() => money.ads.objects.setStatus(3, "campaign", "120", { status: "active", confirm_budget_amount: 20 }), "PUT", /\/ads\/accounts\/3\/objects\/campaign\/120\/status$/],
      bulkStatus: [() => money.ads.bulkStatus({ campaign_ids: [7, 8], status: "active", confirm_budget_amount: 25 }), "POST", /\/ads\/campaigns\/bulk-status$/],
      "campaignAds.setStatus": [() => money.ads.campaignAds.setStatus(7, 51, { status: "active", confirm_budget_amount: 25 }), "PUT", /\/ads\/campaigns\/7\/ads\/51\/status$/],
      "rules.create": [() => money.ads.rules.create({ name: "Scale winners", conditions: [{ metric: "ctr", op: "gt", value: 2 }], action: { type: "adjust_budget", percent: 20, max_daily_budget: 50 }, confirm_max_daily_budget: 50 }), "POST", /\/ads\/rules$/],
      "rules.update": [() => money.ads.rules.update(4, { enabled: true }), "PATCH", /\/ads\/rules\/4$/],
      "rules.undo": [() => money.ads.rules.undo(9, { confirm_budget_amount: 25 }), "POST", /\/ads\/rules\/activity\/9\/undo$/],
      "accounts.updateSettings": [() => money.ads.accounts.updateSettings(3, { spend_cap: 500, confirm_budget_amount: 500 }), "PATCH", /\/ads\/accounts\/3\/settings$/],
      "reachFrequency.reserve": [() => money.ads.reachFrequency.reserve("rf 1", { ad_account_id: 3, confirm_budget_amount: 1000 }), "POST", /\/ads\/reach-frequency\/rf%201\/reserve$/],
      "budgetSchedules.create": [() => money.ads.budgetSchedules.create(7, { start_at: "2026-11-27T00:00:00Z", end_at: "2026-11-30T00:00:00Z", budget_increase: { type: "absolute", value: 30 }, confirm_budget_amount: 30 }), "POST", /\/ads\/campaigns\/7\/budget-schedules$/],
    };
    for (const [name, [call, method, path]] of Object.entries(parityMoney)) {
      calls.length = 0;
      await assert.rejects(call());
      assert.equal(calls.length, 1, `ads.${name} must not be retried after a 502`);
      assert.equal(calls[0].method, method, `ads.${name} sends ${method}`);
      assert.match(calls[0].url, path, `ads.${name} path`);
    }

    calls.length = 0;
    await assert.rejects(money.ads.drafts.update("g-1", { objective: "traffic", platforms: ["meta"], budget: { amount: 10, currency: "EUR" }, targeting: { countries: ["NL"] }, ads: [] }));
    assert.equal(calls[0].method, "PUT");

    // A make of ad creatives costs credits: sent once after a 502.
    calls.length = 0;
    await assert.rejects(money.ads.creatives.make({ ad_type: "testimonial", brief: "Quote: fast setup. Name: Sanne." }));
    assert.equal(calls.length, 1, "ads.creatives.make must not be retried after a 502");
    assert.equal(calls[0].method, "POST");
    assert.match(calls[0].url, /\/ads\/creatives$/);
    assert.deepEqual(JSON.parse(calls[0].body), { ad_type: "testimonial", brief: "Quote: fast setup. Name: Sanne." });

    calls.length = 0;
    const fast = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 1, timeout: 1000 });
    const origBackoff = fast.backoffMs;
    fast.backoffMs = () => 0;
    await assert.rejects(fast.ads.capabilities());
    assert.equal(calls.length, 2, "a read is retried after a 502");

    calls.length = 0;
    await assert.rejects(fast.ads.objects.tree(3, { status: ["active", "paused"], limit: 10 }));
    assert.equal(calls.length, 2, "a parity read is retried after a 502");
    assert.match(calls[0].url, /\/ads\/accounts\/3\/tree\?status=active%2Cpaused&limit=10$/);
    calls.length = 0;
    await assert.rejects(fast.ads.audiences.removeMembers("aud-1", { ad_account_id: 3, schema: ["email"], rows: [["fake-hash-1"]] }));
    assert.equal(calls[0].method, "DELETE");
    assert.deepEqual(JSON.parse(calls[0].body), { ad_account_id: 3, schema: ["email"], rows: [["fake-hash-1"]] });
    calls.length = 0;
    await assert.rejects(fast.ads.media.delete("v 9", { ad_account_id: 3, type: "video" }));
    assert.match(calls[0].url, /\/ads\/media\/v%209\?ad_account_id=3&type=video$/);
    assert.equal(calls[0].body, undefined);

    // Ad creatives: the reads are retried after a 502, the make is not.
    calls.length = 0;
    await assert.rejects(fast.ads.creatives.list({ batch_id: "b-1", limit: 3, before: "2026-12-01T10:00:00.000Z" }));
    assert.equal(calls.length, 2, "ads.creatives.list is retried after a 502");
    assert.equal(calls[0].method, "GET");
    assert.match(calls[0].url, /\/ads\/creatives\?batch_id=b-1&limit=3&before=2026-12-01T10%3A00%3A00\.000Z$/);
    calls.length = 0;
    await assert.rejects(fast.ads.creatives.list());
    assert.match(calls[0].url, /\/ads\/creatives$/);
    calls.length = 0;
    await assert.rejects(fast.ads.creatives.types());
    assert.equal(calls.length, 2, "ads.creatives.types is retried after a 502");
    assert.match(calls[0].url, /\/ads\/creatives\/types$/);
    calls.length = 0;
    await assert.rejects(fast.ads.creatives.get("c 1/x"));
    assert.match(calls[0].url, /\/ads\/creatives\/c%201%2Fx$/);
    calls.length = 0;
    await assert.rejects(fast.ads.creatives.delete("c-1"));
    assert.equal(calls[0].method, "DELETE");
    assert.match(calls[0].url, /\/ads\/creatives\/c-1$/);
    assert.equal(calls[0].body, undefined);
    calls.length = 0;
    await assert.rejects(fast.ads.creatives.make({ ad_type: "offer" }));
    assert.equal(calls.length, 1, "ads.creatives.make is sent once after a 502");
    fast.backoffMs = origBackoff;
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Ad creatives: the 202 of a make, and a 429 is retried ────────────────────
// A make costs credits, so only a 429 (nothing was made) is sent again.
{
  const realFetch = globalThis.fetch;
  const calls = [];
  let answers = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    const [status, payload] = answers.shift() ?? [200, { data: {} }];
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json", "retry-after": "0" },
    });
  };
  const version = {
    id: "c-1", batch_id: "b-1", version: 1, ad_type: "testimonial", type_name: "Customer story",
    example_id: null, status: "making", asset: "image", media: null, ad_text: null,
    brief: "Quote: fast setup.", error: null, credits: 1, source: "api", created_at: "2026-12-01T10:00:00.000Z",
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 2 });
    c.backoffMs = () => 0;
    answers = [
      [429, { error: { code: "rate_limit_exceeded", message: "slow down" } }],
      [202, { data: { batch_id: "b-1", credits_used: 3, creatives: [version] } }],
    ];
    const made = await c.ads.creatives.make({ ad_type: "testimonial", brief: "Quote: fast setup.", example_id: "ex-1" });
    assert.equal(calls.length, 2, "ads.creatives.make is retried after a 429");
    assert.deepEqual(JSON.parse(calls[1].body), { ad_type: "testimonial", brief: "Quote: fast setup.", example_id: "ex-1" });
    assert.equal(made.data.batch_id, "b-1");
    assert.equal(made.data.credits_used, 3);
    assert.equal(made.data.creatives[0].status, "making");

    calls.length = 0;
    answers = [[200, { data: { removed: true } }]];
    const removed = await c.ads.creatives.delete("c-1");
    assert.equal(calls[0].method, "DELETE");
    assert.equal(calls[0].url.pathname, "/v1/ads/creatives/c-1");
    assert.equal(removed.data.removed, true);
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Conversions: one call, every network (2026-12-10) ────────────────────────
// sendRouted carries no ad account or destination; the routes and the log are
// plain passthroughs of adsParity.js.
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    return new Response(JSON.stringify({ data: {} }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const conv = c.ads.conversions;
    await conv.sendRouted({ events: [{ event_name: "Purchase", event_id: "o-1", user: { email: "buyer@example.com" } }] });
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].url.pathname, "/v1/ads/conversions/send");
    assert.deepEqual(JSON.parse(calls[0].body), { events: [{ event_name: "Purchase", event_id: "o-1", user: { email: "buyer@example.com" } }] });
    await conv.sendRouted({ events: [{ event_name: "Purchase" }], test: true });
    assert.equal(JSON.parse(calls[1].body).test, true, "ads.conversions.sendRouted sends test");
    await conv.listRoutes();
    assert.equal(`${calls[2].method} ${calls[2].url.pathname}${calls[2].url.search}`, "GET /v1/ads/conversions/routes");
    await conv.setRoute({ event_name: "Purchase", ad_account_id: 12, destination_id: "px1", network_event: "CompletePayment" });
    assert.equal(`${calls[3].method} ${calls[3].url.pathname}`, "PUT /v1/ads/conversions/routes");
    assert.deepEqual(JSON.parse(calls[3].body), { event_name: "Purchase", ad_account_id: 12, destination_id: "px1", network_event: "CompletePayment" });
    await conv.deleteRoute(42);
    assert.equal(`${calls[4].method} ${calls[4].url.pathname}`, "DELETE /v1/ads/conversions/routes/42");
    await conv.log({ limit: 20, before: 900 });
    assert.equal(`${calls[5].method} ${calls[5].url.pathname}${calls[5].url.search}`, "GET /v1/ads/conversions/log?limit=20&before=900");
    await conv.log();
    assert.equal(`${calls[6].url.pathname}${calls[6].url.search}`, "/v1/ads/conversions/log");
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Second chance: copies of ads with little spend in a new draft (2026-12-10) ─
// A plain passthrough of POST /ads/campaigns/{id}/second-chance; the draft
// answer is returned as sent.
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    return new Response(
      JSON.stringify({ data: { group_id: "g-2", status: "draft", second_chance: { from_campaign_id: "7", from_name: "Spring", ad_count: 2, keep_engagement: true, originals_paused_at: null }, review_url: "https://app.omnisocials.com/ads/create?group=g-2" } }),
      { status: 201, headers: { "content-type": "application/json" } }
    );
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const res = await c.ads.secondChance(7, { ad_ids: [812, 815], daily_amount: 10, keep_engagement: true });
    assert.equal(`${calls[0].method} ${calls[0].url.pathname}`, "POST /v1/ads/campaigns/7/second-chance");
    assert.deepEqual(JSON.parse(calls[0].body), { ad_ids: [812, 815], daily_amount: 10, keep_engagement: true });
    assert.equal(res.data.second_chance.ad_count, 2);
    assert.equal(res.data.review_url, "https://app.omnisocials.com/ads/create?group=g-2");
    await c.ads.secondChance("7", { ad_ids: [812], daily_amount: 12.5, start_at: "2026-12-12T08:00:00Z", duration_days: 7 });
    assert.equal(calls[1].url.pathname, "/v1/ads/campaigns/7/second-chance");
    assert.deepEqual(JSON.parse(calls[1].body), { ad_ids: [812], daily_amount: 12.5, start_at: "2026-12-12T08:00:00Z", duration_days: 7 });
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Path segments: an id stays inside one encoded segment ────────────────────
// encodeURIComponent keeps "/", "?" and "#" inside the segment; an id of "",
// "." or ".." (which URL normalisation would drop or climb) is refused before
// anything is sent. Uses a stub fetch, no network.
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method });
    return new Response(JSON.stringify({ data: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    await c.posts.publish("../webhooks/wh_fake/rotate-secret#");
    assert.equal(
      calls[0].url,
      "https://api.omnisocials.com/v1/posts/..%2Fwebhooks%2Fwh_fake%2Frotate-secret%23/publish"
    );
    for (const bad of ["", ".", ".."]) {
      calls.length = 0;
      for (const call of [
        () => c.posts.delete(bad),
        () => c.webhooks.rotateSecret(bad),
        () => c.inbox.markRead(bad),
        () => c.ads.get(bad),
        () => c.ads.creatives.get(bad),
        () => c.ads.creatives.delete(bad),
      ]) {
        await assert.rejects(call(), OmniSocialsError, `an id of ${JSON.stringify(bad)} is refused`);
      }
      assert.equal(calls.length, 0, `an id of ${JSON.stringify(bad)} sends nothing`);
    }
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Inbox reply: mention_author passes through, mention comes back ──────────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    return new Response(
      JSON.stringify({
        data: { id: "104970664", text: "Jamie Rivera Thanks!" },
        mention: { status: "tagged", name: "Jamie Rivera", message: "Facebook shows the name as a clickable tag." },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const res = await c.inbox.reply("fb_comment_1_2", {
      text: "Thanks!",
      message_id: "104970331",
      mention_author: true,
    });
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].url.pathname, "/v1/inbox/conversations/fb_comment_1_2/reply");
    assert.deepEqual(JSON.parse(calls[0].body), {
      text: "Thanks!",
      message_id: "104970331",
      mention_author: true,
    });
    assert.equal(res.mention.status, "tagged");
    assert.equal(res.mention.name, "Jamie Rivera");
  } finally {
    globalThis.fetch = realFetch;
  }
}

// Error hierarchy sanity.
const rl = new RateLimitError({ status: 429, code: "rate_limit_exceeded", message: "slow down", retryAfter: 45 });
assert.ok(rl instanceof APIError && rl instanceof OmniSocialsError);
assert.equal(rl.retryAfter, 45);
assert.equal(rl.status, 429);

// ─── Post tags: method, path, query and body ──────────────────────────────────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    return new Response(JSON.stringify({ data: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const tagged = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    await tagged.tags.list();
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/tags");

    await tagged.tags.create({ name: "Question", color: "blue" });
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/tags");
    assert.deepEqual(JSON.parse(last().body), { name: "Question", color: "blue" });

    await tagged.tags.update(12, { name: "Questions" });
    assert.equal(last().method, "PATCH");
    assert.equal(last().url.pathname, "/v1/tags/12");
    assert.deepEqual(JSON.parse(last().body), { name: "Questions" });

    await tagged.tags.delete(12);
    assert.equal(last().method, "DELETE");
    assert.equal(last().url.pathname, "/v1/tags/12");

    await tagged.tags.apply({ post_ids: ["1024", "1025"], add: ["Question", 7], set: undefined });
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/tags/apply");
    assert.deepEqual(JSON.parse(last().body), { post_ids: ["1024", "1025"], add: ["Question", 7] });

    await tagged.analytics.tags({ start_date: "2026-08-01", platform: "tiktok", min_posts: 3 });
    assert.equal(last().url.pathname, "/v1/analytics/tags");
    assert.equal(last().url.searchParams.get("start_date"), "2026-08-01");
    assert.equal(last().url.searchParams.get("platform"), "tiktok");
    assert.equal(last().url.searchParams.get("min_posts"), "3");
    assert.equal(last().url.searchParams.has("end_date"), false);

    await tagged.posts.list({ tag: ["Question", 7] });
    assert.equal(last().url.pathname, "/v1/posts");
    assert.equal(last().url.searchParams.get("tag"), "Question,7");

    await tagged.analytics.overview({ period: "30d", tag: "Question" });
    assert.equal(last().url.pathname, "/v1/analytics/overview");
    assert.equal(last().url.searchParams.get("tag"), "Question");
    assert.equal(last().url.searchParams.has("timezone"), false);
    assert.equal(last().url.searchParams.has("include_outside_posts"), false);

    // timezone and include_outside_posts (2026-12-05): sent as given, false kept.
    await tagged.analytics.overview({ period: "7d", timezone: "Europe/Amsterdam", include_outside_posts: false });
    assert.equal(last().url.searchParams.get("period"), "7d");
    assert.equal(last().url.searchParams.get("timezone"), "Europe/Amsterdam");
    assert.equal(last().url.searchParams.get("include_outside_posts"), "false");
    assert.equal(last().url.searchParams.has("exclude_channels"), false);

    // exclude_channels (2026-12-28): an array or a string; an empty array sends nothing.
    await tagged.analytics.overview({ exclude_channels: ["x", "linkedin_page"] });
    assert.equal(last().url.searchParams.get("exclude_channels"), "x,linkedin_page");
    await tagged.analytics.overview({ exclude_channels: "x" });
    assert.equal(last().url.searchParams.get("exclude_channels"), "x");
    await tagged.analytics.overview({ exclude_channels: [] });
    assert.equal(last().url.searchParams.has("exclude_channels"), false);

    await tagged.posts.update("1024", { tags: null });
    assert.equal(last().method, "PATCH");
    assert.deepEqual(JSON.parse(last().body), { tags: null });

    // The link card on update: link_url + link_title are sent, null removes.
    await tagged.posts.update("1024", { link_url: "https://example.com/blog/new-feature", link_title: "New feature" });
    assert.deepEqual(JSON.parse(last().body), { link_url: "https://example.com/blog/new-feature", link_title: "New feature" });
    await tagged.posts.update("1024", { link_url: null });
    assert.deepEqual(JSON.parse(last().body), { link_url: null });

    await tagged.posts.create({ content: "Hi", channels: ["instagram"], tags: ["Question"] });
    assert.deepEqual(JSON.parse(last().body).tags, ["Question"]);
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Saved texts: method, path, query, body and the parsed answer (2026-12-09) ─
{
  const realFetch = globalThis.fetch;
  const calls = [];
  const saved = {
    id: "12",
    kind: "dm",
    name: "Guide DM",
    text: "Here's the guide\nTap the button below.",
    button: { title: "Get the guide", url: "https://example.com/guide" },
    created_at: "2026-12-09T10:00:00.000Z",
    updated_at: "2026-12-09T10:00:00.000Z",
  };
  globalThis.fetch = async (url, init) => {
    const call = { url: new URL(String(url)), method: init.method, body: init.body };
    calls.push(call);
    if (call.method === "DELETE") return new Response(null, { status: 204 });
    const isList = call.method === "GET" && call.url.pathname === "/v1/saved-texts";
    const data = call.method === "PATCH" && JSON.parse(call.body).button === null ? { ...saved, button: null } : saved;
    return new Response(JSON.stringify({ data: isList ? [data] : data }), {
      status: call.method === "POST" ? 201 : 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const st = new OmniSocials({ apiKey: "omsk_live_smoke_fake", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    const all = await st.savedTexts.list();
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/saved-texts");
    assert.equal(last().url.search, "", "list without kind sends no query");
    assert.deepEqual(all.data, [saved]);

    await st.savedTexts.list({ kind: "first_comment" });
    assert.equal(last().url.searchParams.get("kind"), "first_comment");

    const one = await st.savedTexts.get("12");
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/saved-texts/12");
    assert.equal(one.data.button.url, "https://example.com/guide");

    const created = await st.savedTexts.create({
      kind: "dm",
      name: "Guide DM",
      text: "Here's the guide\nTap the button below.",
      button: { title: "Get the guide", url: "https://example.com/guide" },
    });
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/saved-texts");
    assert.deepEqual(JSON.parse(last().body), {
      kind: "dm",
      name: "Guide DM",
      text: "Here's the guide\nTap the button below.",
      button: { title: "Get the guide", url: "https://example.com/guide" },
    });
    assert.equal(created.data.id, "12");
    assert.equal(created.data.kind, "dm");

    await st.savedTexts.update("12", { name: "Guide" });
    assert.equal(last().method, "PATCH");
    assert.equal(last().url.pathname, "/v1/saved-texts/12");
    assert.deepEqual(JSON.parse(last().body), { name: "Guide" }, "update sends only the given keys");

    const cleared = await st.savedTexts.update("12", { text: "Here's the guide: https://example.com/guide", button: null });
    assert.equal(last().body, '{"text":"Here\'s the guide: https://example.com/guide","button":null}', "button: null is sent as null");
    assert.equal(cleared.data.button, null);

    const gone = await st.savedTexts.delete("12");
    assert.equal(last().method, "DELETE");
    assert.equal(last().url.pathname, "/v1/saved-texts/12");
    assert.equal(gone, null, "delete resolves to null (204)");

    await st.savedTexts.get("a/b");
    assert.equal(last().url.pathname, "/v1/saved-texts/a%2Fb", "the id stays one path segment");
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Calendar notes and manual posts: method, path, query, body, null ─────────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  let answer = { data: {} };
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    return new Response(JSON.stringify(answer), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    answer = { data: [], start_date: "2026-12-01", end_date: "2026-12-31", timezone: "Europe/Amsterdam", has_more: true };
    const listed = await c.calendarNotes.list({
      start_date: "2026-12-01",
      end_date: "2026-12-31",
      state: "due",
      timezone: "Europe/Amsterdam",
    });
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/calendar/notes");
    assert.equal(last().url.searchParams.get("start_date"), "2026-12-01");
    assert.equal(last().url.searchParams.get("end_date"), "2026-12-31");
    assert.equal(last().url.searchParams.get("state"), "due");
    assert.equal(last().url.searchParams.get("timezone"), "Europe/Amsterdam");
    assert.equal(last().url.searchParams.has("kind"), false, "an unset filter is left out");
    assert.equal(listed.timezone, "Europe/Amsterdam", "the list answer keeps timezone");
    assert.equal(listed.end_date, "2026-12-31");
    assert.equal(listed.has_more, true, "the list answer keeps has_more");

    await c.calendarNotes.list();
    assert.equal(last().url.search, "", "list() without params sends no query");
    await c.calendarNotes.list({ kind: "note" });
    assert.equal(last().url.searchParams.get("kind"), "note");

    answer = { data: { id: "41", kind: "manual_post" }, timezone: "Europe/Amsterdam" };
    const created = await c.calendarNotes.create({
      kind: "manual_post",
      title: "Poll: which colour next?",
      date: "2026-12-12",
      time: "18:00",
      timezone: "Europe/Amsterdam",
      channels: ["instagram", "whatsapp"],
      format: "Story with a poll",
    });
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/calendar/notes");
    assert.deepEqual(JSON.parse(last().body), {
      kind: "manual_post",
      title: "Poll: which colour next?",
      date: "2026-12-12",
      time: "18:00",
      timezone: "Europe/Amsterdam",
      channels: ["instagram", "whatsapp"],
      format: "Story with a poll",
    });
    assert.equal(created.data.id, "41");
    assert.equal(created.timezone, "Europe/Amsterdam", "the item answer keeps timezone");

    await c.calendarNotes.get("n 1/x");
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/calendar/notes/n%201%2Fx", "get encodes the id as one segment");
    assert.equal(last().url.search, "");
    await c.calendarNotes.get("41", { timezone: "America/New_York" });
    assert.equal(last().url.pathname, "/v1/calendar/notes/41");
    assert.equal(last().url.searchParams.get("timezone"), "America/New_York");

    await c.calendarNotes.update("n 1/x", { time: null });
    assert.equal(last().method, "PATCH");
    assert.equal(last().url.pathname, "/v1/calendar/notes/n%201%2Fx", "update encodes the id");
    assert.deepEqual(JSON.parse(last().body), { time: null }, "time: null is sent as null, nothing else");

    await c.calendarNotes.update("41", { description: null, format: null, posted_url: null });
    assert.deepEqual(JSON.parse(last().body), { description: null, format: null, posted_url: null });
    await c.calendarNotes.update("41", { color: null });
    assert.deepEqual(JSON.parse(last().body), { color: null }, "color: null is sent as null (default colour back)");

    await c.calendarNotes.update("41", {
      posted: true,
      posted_url: "https://www.instagram.com/stories/omnisocials/1234567890",
    });
    assert.deepEqual(JSON.parse(last().body), {
      posted: true,
      posted_url: "https://www.instagram.com/stories/omnisocials/1234567890",
    });
    await c.calendarNotes.update("41", { posted: false });
    assert.deepEqual(JSON.parse(last().body), { posted: false }, "posted: false is sent");

    answer = { data: { id: "n 1/x", deleted: true } };
    const removed = await c.calendarNotes.delete("n 1/x");
    assert.equal(last().method, "DELETE");
    assert.equal(last().url.pathname, "/v1/calendar/notes/n%201%2Fx", "delete encodes the id");
    assert.equal(last().body, undefined);
    assert.deepEqual(removed, { data: { id: "n 1/x", deleted: true } }, "delete returns the body");

    for (const bad of ["", ".", ".."]) {
      const before = calls.length;
      await assert.rejects(c.calendarNotes.get(bad), OmniSocialsError);
      await assert.rejects(c.calendarNotes.delete(bad), OmniSocialsError);
      assert.equal(calls.length, before, `an id of ${JSON.stringify(bad)} sends nothing`);
    }
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Calendar notes: a 403 forbidden is a PermissionDeniedError ────────────────
{
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ error: { code: "forbidden", message: "Only the person who made this note can change it." } }),
      { status: 403, headers: { "content-type": "application/json" } }
    );
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    await assert.rejects(c.calendarNotes.update("41", { title: "New" }), (err) => {
      assert.equal(err.name, "PermissionDeniedError");
      assert.equal(err.status, 403);
      assert.equal(err.code, "forbidden");
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── One post's numbers: the post page's totals and checks (2026-12-05) ──────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  const numbers = { views: 1000, likes: 52, comments: 5, shares: 3, engagements: 60, engagement_rate: 6 };
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method });
    return new Response(
      JSON.stringify({
        data: {
          post_id: "42",
          platforms: { instagram: { platform: "instagram", platform_post_id: "ig1", metrics: { views: 1000 }, thread_parts: 1, collected_at: "2026-12-02T09:00:00Z" } },
          post: {
            id: "42", type: "reel", text: "Five layouts for a calm feed", picture: null, video: true, video_url: "https://cdn.example.com/v.mp4",
            channels: ["instagram"], published_at: "2026-12-01T09:00:00.000Z", app_url: "https://app.omnisocials.com/posts/42", post_urls: {},
          },
          totals: numbers,
          platform_totals: { instagram: numbers },
          blocked_platforms: [],
          checks: 2,
          last_checked_at: "2026-12-02T09:00:00.000Z",
          series: [
            { checked_at: "2026-12-01T11:00:00.000Z", views: 800, likes: 42, comments: 4, shares: 0, engagements: 46, engagement_rate: 5.75, platforms: { instagram: { views: 800, likes: 42, comments: 4, shares: 0, engagements: 46 } } },
            { checked_at: "2026-12-02T09:00:00.000Z", ...numbers, platforms: { instagram: { views: 1000, likes: 52, comments: 5, shares: 3, engagements: 60 } } },
          ],
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    /** @type {import("../dist/esm/index.js").PostAnalytics} */
    const { data } = await c.analytics.post("42");
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].url.pathname, "/v1/analytics/posts/42");
    assert.equal(data.post.text, "Five layouts for a calm feed");
    assert.equal(data.totals.views, 1000);
    assert.equal(data.platform_totals.instagram.engagement_rate, 6);
    assert.equal(data.checks, 2);
    assert.equal(data.series.length, 2);
    assert.deepEqual({ ...data.series[1], checked_at: undefined, platforms: undefined }, { ...data.totals, checked_at: undefined, platforms: undefined });
    assert.equal(data.series[0].platforms.instagram.views, 800);
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Automations: results, the events filter and the DM link button ──────────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), rawUrl: String(url), method: init.method, body: init.body });
    return new Response(
      JSON.stringify({
        data: {
          period: "7d",
          from: "2026-11-22T10:00:00.000Z",
          to: "2026-11-29T10:00:00.000Z",
          unit: "day",
          time_zone: "Europe/Amsterdam",
          steps: { commented: 40, got_dm: 36, linked: 36, clicked: 12, answered: 3, variants: 5 },
          comments: 52,
          not_sent: [{ label: "Already got the DM", outcome: "skipped", count: 4 }],
          series: [
            { day: "2026-11-23", sent: 6, clicked: 2, commented: 7, answered: 1, not_sent: 1, tapped: 0, got_link: 0, follow_ups: 0 },
          ],
          posts: [
            { post_id: "88123", day: "2026-11-23", platform: "instagram", kind: "reel", title: "Comment GUIDE", thumbnail: null },
          ],
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };
  try {
    const c = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    const res = await c.automations.results("318", { period: "7d", time_zone: "Europe/Amsterdam" });
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/automations/318/results");
    assert.equal(last().url.searchParams.get("period"), "7d");
    assert.equal(last().url.searchParams.get("time_zone"), "Europe/Amsterdam");
    assert.equal(res.data.steps.clicked, 12);
    assert.equal(res.data.series[0].day, "2026-11-23");
    assert.equal(res.data.series[0].not_sent, 1);
    assert.equal(res.data.series[0].commented, 7);
    assert.equal(res.data.posts[0].post_id, "88123");
    assert.equal(res.data.posts[0].thumbnail, null);

    await c.automations.results("a/b");
    assert.equal(last().rawUrl, "https://api.omnisocials.com/v1/automations/a%2Fb/results");
    assert.equal(last().url.search, "", "no query when period and time_zone are left out");
    calls.length = 0;
    for (const bad of ["", ".", ".."]) {
      await assert.rejects(c.automations.results(bad), OmniSocialsError);
    }
    assert.equal(calls.length, 0, "a bad id sends nothing");

    await c.automations.listEvents("318", { filter: "clicked", outcome: "sent", limit: 10 });
    assert.equal(last().url.pathname, "/v1/automations/318/events");
    assert.equal(last().url.searchParams.get("filter"), "clicked");
    assert.equal(last().url.searchParams.get("outcome"), "sent");
    assert.equal(last().url.searchParams.get("limit"), "10");
    await c.automations.listEvents("318");
    assert.equal(last().url.searchParams.has("filter"), false);
    await c.automations.listEvents("318", { outcome: "not_sent" });
    assert.equal(last().url.searchParams.get("outcome"), "not_sent");

    await c.automations.eventStory("318", "5521");
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/automations/318/events/5521/story");
    assert.equal(last().url.search, "");
    await c.automations.eventStory("a/b", "c/d");
    assert.equal(last().rawUrl, "https://api.omnisocials.com/v1/automations/a%2Fb/events/c%2Fd/story");
    calls.length = 0;
    for (const bad of ["", ".", ".."]) {
      await assert.rejects(c.automations.eventStory(bad, "5521"), OmniSocialsError);
      await assert.rejects(c.automations.eventStory("318", bad), OmniSocialsError);
    }
    assert.equal(calls.length, 0, "a bad automation or event id sends nothing");

    await c.automations.create({
      post_id: "1024",
      trigger: { keywords: ["guide"] },
      actions: { dm: { text: "Here is the guide 👇", button: { title: "Get the guide", url: "https://example.com/guide" } } },
    });
    assert.equal(last().method, "POST");
    assert.deepEqual(JSON.parse(last().body).actions.dm, {
      text: "Here is the guide 👇",
      button: { title: "Get the guide", url: "https://example.com/guide" },
    });

    await c.automations.update("318", { actions: { dm: { text: "Here is the guide", button: null } } });
    assert.equal(last().method, "PATCH");
    assert.deepEqual(JSON.parse(last().body).actions.dm, { text: "Here is the guide", button: null });
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Approve and reject: step_order only when given ───────────────────────────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(String(url)), method: init.method, body: init.body });
    const body = init.body ? JSON.parse(init.body) : null;
    if (body?.step_order === 1) {
      return new Response(
        JSON.stringify({ error: { code: "step_changed", message: "The review is on step 2 now.", current_step_order: 2 } }),
        { status: 409, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ data: { id: "1024" } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const rv = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    await rv.posts.approve("1024");
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/posts/1024/approve");
    assert.equal(last().body, undefined, "approve without step_order sends no body");

    await rv.posts.approve("1024", { step_order: 2 });
    assert.deepEqual(JSON.parse(last().body), { step_order: 2 });

    await rv.posts.reject("1024");
    assert.equal(last().url.pathname, "/v1/posts/1024/reject");
    assert.equal(last().body, undefined, "reject without options sends no body");

    await rv.posts.reject("1024", "Wrong CTA link");
    assert.deepEqual(JSON.parse(last().body), { comment: "Wrong CTA link" }, "reject(id, comment) still works");

    await rv.posts.reject("1024", { comment: "Wrong CTA link", step_order: 2 });
    assert.deepEqual(JSON.parse(last().body), { comment: "Wrong CTA link", step_order: 2 });

    await rv.posts.reject("1024", { step_order: 3 });
    assert.deepEqual(JSON.parse(last().body), { step_order: 3 });

    await assert.rejects(rv.posts.approve("1024", { step_order: 1 }), (err) => {
      assert.ok(err instanceof APIError);
      assert.equal(err.status, 409);
      assert.equal(err.code, "step_changed");
      assert.equal(err.body.error.current_step_order, 2);
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── Limits and feature requests: method, path, query, body, outcome ─────────
{
  const realFetch = globalThis.fetch;
  const calls = [];
  const limit = {
    id: "tiktok.delete",
    kind: "platform",
    kind_label: "The platform does not allow it",
    area: "posts",
    platforms: ["tiktok"],
    title: "Delete a TikTok video",
    says: "TikTok's API cannot delete a video.",
    instead: "Delete the video in the TikTok app.",
    requestable: false,
  };
  const request = {
    id: 412,
    title: "Post to a topic of a Telegram group",
    summary: "Post our daily update to the Announcements topic of our Telegram group.",
    status: "open",
    team_answer: null,
    team_replies: [],
    votes_count: 1,
    limit_id: "telegram.forum_topics",
    platform: "telegram",
    area: "posts",
    source: "api",
    created_at: "2026-11-04T10:00:00.000Z",
    updated_at: "2026-11-04T10:00:00.000Z",
    completed_at: null,
  };
  const json = (status, body) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  globalThis.fetch = async (url, init) => {
    const call = { url: new URL(String(url)), method: init.method, body: init.body };
    calls.push(call);
    const body = init.body ? JSON.parse(init.body) : null;
    if (call.url.pathname === "/v1/limits") {
      return json(200, { data: [limit], kinds: { platform: "The platform does not allow it" } });
    }
    if (call.method === "POST" && body?.limit_id === "tiktok.delete") {
      return json(409, {
        error: { code: "not_requestable", message: "TikTok's API cannot delete a video. A request cannot change this, so nothing was sent.", limit },
      });
    }
    if (call.method === "POST" && body?.summary?.startsWith("Again")) {
      return json(200, { outcome: "already_requested", data: request });
    }
    if (call.method === "POST") return json(201, { outcome: "voted", data: request });
    if (call.url.pathname === "/v1/feature-requests") return json(200, { data: [request] });
    return json(200, { data: request });
  };
  try {
    const fr = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    const limits = await fr.limits.list({ platform: "tiktok", area: "posts" });
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/limits");
    assert.equal(last().url.searchParams.get("platform"), "tiktok");
    assert.equal(last().url.searchParams.get("area"), "posts");
    assert.equal(limits.data[0].requestable, false);
    assert.equal(limits.kinds.platform, "The platform does not allow it");

    await fr.limits.list();
    assert.equal(last().url.search, "", "limits.list() without params sends no query");

    const voted = await fr.featureRequests.create({
      summary: "Post our daily update to the Announcements topic of our Telegram group.",
      platform: "telegram",
      limit_id: "telegram.forum_topics",
    });
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/feature-requests");
    assert.deepEqual(JSON.parse(last().body), {
      summary: "Post our daily update to the Announcements topic of our Telegram group.",
      platform: "telegram",
      limit_id: "telegram.forum_topics",
    });
    assert.equal("source" in JSON.parse(last().body), false, "the SDK never sets source");
    assert.equal(voted.outcome, "voted");
    assert.equal(voted.data.id, 412);

    const again = await fr.featureRequests.create({ summary: "Again: post to a Telegram topic, please." });
    assert.equal(again.outcome, "already_requested", "a 200 keeps the outcome");

    await assert.rejects(
      fr.featureRequests.create({ summary: "Delete my TikTok videos from OmniSocials.", limit_id: "tiktok.delete" }),
      (err) => {
        assert.ok(err instanceof APIError);
        assert.equal(err.status, 409);
        assert.equal(err.code, "not_requestable");
        assert.equal(err.body.error.limit.instead, "Delete the video in the TikTok app.");
        return true;
      }
    );

    const mine = await fr.featureRequests.list();
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/feature-requests");
    assert.equal(mine.data[0].status, "open");

    const one = await fr.featureRequests.get(412);
    assert.equal(last().url.pathname, "/v1/feature-requests/412");
    assert.equal(one.data.limit_id, "telegram.forum_topics");
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── X statistics on credits: accounts.update, analytics.refreshPost, credits.get ─
// Uses a stub fetch, no network.
{
  const realFetch = globalThis.fetch;
  const calls = [];
  let status = 200;
  const json = (code, body) =>
    new Response(JSON.stringify(body), { status: code, headers: { "content-type": "application/json" } });
  const xStatistics = {
    posts: "light",
    followers: "daily",
    post_schedule: null,
    source: "account",
    billing: "credits",
    state: "active",
    paused_reason: null,
  };
  globalThis.fetch = async (url, init) => {
    const call = { url: new URL(String(url)), method: init.method, body: init.body };
    calls.push(call);
    if (status !== 200) return json(status, { error: { code: status === 402 ? "insufficient_credits" : "refresh_failed", message: "no" } });
    if (call.url.pathname === "/v1/credits") {
      return json(200, {
        data: {
          balance: 412,
          auto_refill: { enabled: false },
          this_month: { x_statistics: 31 },
          x_statistics: {
            state: "active",
            paused_at: null,
            charging: { active: true, from: "2027-01-01T00:00:00.000Z" },
            prices: { post_read: 0.5, media_read: 0.5, follower_read: 1 },
            total_credits_month: 38,
            this_month: { post_reads: 40, media_reads: 2, follower_reads: 8, refreshes: 1, credits: 31 },
            accounts: [{ account_id: "1234_x", workspace_id: 1234, handle: "@omnisocials", posts: "full", followers: "daily", tweets_30d: 12, credits_month: 38 }],
          },
        },
      });
    }
    if (call.url.pathname.endsWith("/refresh")) {
      return json(200, { data: { post_id: 9123, tweets: [{ id: "1859", metrics: { views: 3412 }, read_at: "2027-01-08T09:12:04Z" }], credits_used: 0.5, read_at: "2027-01-08T09:12:04Z" } });
    }
    return json(200, { data: { id: "1234_x", platform: "x", x_statistics: xStatistics } });
  };
  try {
    const x = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 0 });
    const last = () => calls[calls.length - 1];

    const updated = await x.accounts.update("1234_x", { x_statistics: { posts: "light", followers: "daily" } });
    assert.equal(last().method, "PATCH");
    assert.equal(last().url.pathname, "/v1/accounts/1234_x");
    assert.deepEqual(JSON.parse(last().body), { x_statistics: { posts: "light", followers: "daily" } });
    assert.equal(updated.data.x_statistics.posts, "light");

    await x.accounts.update("1234_x", { x_statistics: { followers: "off" } });
    assert.deepEqual(JSON.parse(last().body), { x_statistics: { followers: "off" } }, "only the given keys are sent");

    await x.accounts.update("1234_x", {
      x_statistics: { posts: "custom", post_schedule: { at: ["1h", "1d"], then_every: "7d", until: "90d" } },
    });
    assert.deepEqual(JSON.parse(last().body), {
      x_statistics: { posts: "custom", post_schedule: { at: ["1h", "1d"], then_every: "7d", until: "90d" } },
    });

    await x.accounts.update("1234_x", { x_statistics: null });
    assert.equal(last().body, '{"x_statistics":null}', "null is sent as null (Connect: follow the customer)");

    const refreshed = await x.analytics.refreshPost(9123);
    assert.equal(last().method, "POST");
    assert.equal(last().url.pathname, "/v1/analytics/posts/9123/refresh");
    assert.equal(last().body, undefined);
    assert.equal(refreshed.data.credits_used, 0.5);
    assert.equal(refreshed.data.tweets[0].id, "1859");

    const credits = await x.credits.get();
    assert.equal(last().method, "GET");
    assert.equal(last().url.pathname, "/v1/credits");
    assert.equal(credits.data.balance, 412);
    assert.equal(credits.data.x_statistics.prices.follower_read, 1);
    assert.equal(credits.data.x_statistics.accounts[0].account_id, "1234_x");

    // A refresh can cost credits: never retried after a 5xx, only after a 429.
    const retrying = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 2 });
    retrying.backoffMs = () => 0;
    status = 502;
    calls.length = 0;
    await assert.rejects(retrying.analytics.refreshPost(9123), (err) => err instanceof APIError && err.code === "refresh_failed");
    assert.equal(calls.length, 1, "a refresh must not be retried after a 502");
    status = 402;
    calls.length = 0;
    await assert.rejects(retrying.analytics.refreshPost(9123), (err) => err.status === 402 && err.code === "insufficient_credits");
    assert.equal(calls.length, 1);
    status = 429;
    calls.length = 0;
    await assert.rejects(retrying.analytics.refreshPost(9123), RateLimitError);
    assert.equal(calls.length, 3, "a refresh is retried after a 429");
    status = 200;
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ─── A slow post is never sent out twice ──────────────────────────────────────
// posts.create, createAndPublish and publish send one Idempotency-Key on every
// attempt, so a retry after a timeout gets the answer of the first attempt.
{
  const realFetch = globalThis.fetch;
  const realSetTimeout = globalThis.setTimeout;
  const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const lost = () => new TypeError("fetch failed");
  const failed = (status, code, headers) => ({ status, headers, body: { error: { code, message: code } } });
  const running = failed(409, "idempotency_in_progress", { "Retry-After": "5" });
  const done = { status: 201, body: { data: { id: "9001", status: "scheduled" } } };
  let answers = [];
  let keys = [];
  let waits = [];
  /** Answer the next requests with these; the last one repeats. */
  const script = (...list) => {
    answers = list;
    keys = [];
    waits = [];
  };
  globalThis.fetch = async (_url, init) => {
    keys.push(init.headers["Idempotency-Key"]);
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: answer.headers });
  };
  const sdk = new OmniSocials({ apiKey: "omsk_live_smoke", maxRetries: 2 });
  // The waits between two attempts run at once and are written down.
  globalThis.setTimeout = (fn, ms, ...args) => {
    if (ms === sdk.timeout) return realSetTimeout(fn, ms, ...args);
    waits.push(ms);
    return realSetTimeout(fn, 0, ...args);
  };
  try {
    const post = { content: "Hello", channels: ["instagram"] };
    const calls = {
      create: () => sdk.posts.create(post),
      createAndPublish: () => sdk.posts.createAndPublish(post),
      publish: () => sdk.posts.publish("9001"),
    };
    for (const [name, call] of Object.entries(calls)) {
      script(lost(), failed(503, "storage_unavailable"), done);
      assert.equal((await call()).data.id, "9001");
      assert.equal(keys.length, 3, `posts.${name} is sent again after a lost answer and a 503`);
      assert.match(String(keys[0]), UUID_V4, `posts.${name} sends an Idempotency-Key`);
      assert.equal(new Set(keys).size, 1, `posts.${name} sends the same key on every attempt`);
      const [firstKey] = keys;

      script(done);
      await call();
      assert.notEqual(keys[0], firstKey, `the next posts.${name} gets its own key`);

      // The first attempt still runs: ask for its answer, not one of the 2 retries.
      script(lost(), running, running, running, running, done);
      assert.equal((await call()).data.id, "9001");
      assert.equal(new Set(keys).size, 1);
      assert.deepEqual(waits.slice(1), [5000, 5000, 5000, 5000], "it waits as long as Retry-After says");

      // After two minutes the 409 goes to the caller.
      script(lost(), running);
      await assert.rejects(call(), (err) => err.status === 409 && err.code === "idempotency_in_progress");
      assert.equal(waits.slice(1).reduce((sum, ms) => sum + ms, 0), 120_000);

      // The post can be saved when a 500 comes back, and the API keeps no key for it.
      script(failed(500, "internal_error"));
      await assert.rejects(call(), (err) => err instanceof APIError && err.status === 500);
      assert.equal(keys.length, 1, `posts.${name} is not sent again after a 500`);

      script(failed(409, "media_processing", { "Retry-After": "5" }));
      await assert.rejects(call(), (err) => err.code === "media_processing");
      assert.equal(keys.length, 1, "another 409 is not sent again");
    }

    // Every other call stays as it was: no key, and a 500 is retried.
    script(failed(500, "internal_error"), done);
    await sdk.posts.update("9001", { content: "Hello again" });
    assert.deepEqual(keys, [undefined, undefined]);
  } finally {
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realSetTimeout;
  }
}

// ─── Webhook signature round-trip ─────────────────────────────────────────────
// Generate a signature exactly like backend/services/webhooks/webhookDispatcher.js:
// signed value `${timestamp}.${rawBody}`, HMAC-SHA256 hex, header `t=<ts>,v1=<hex>`.
const secret = "whsec_smoke_test_secret";
const eventObject = {
  id: "3f1c9a2e-0000-4000-8000-000000000000",
  type: "post.published",
  created_at: new Date().toISOString(),
  data: {
    post_id: "12345",
    workspace_id: 42,
    status: "posted",
    post_type: "post",
    scheduled_at: null,
    published_at: new Date().toISOString(),
    targets: [{ platform: "instagram", status: "success", native_post_id: "1789" }],
  },
};
const rawBody = JSON.stringify(eventObject);
const timestamp = Math.floor(Date.now() / 1000);

function sign(ts, body) {
  const hmac = createHmac("sha256", secret).update(`${ts}.${body}`, "utf8").digest("hex");
  return `t=${ts},v1=${hmac}`;
}

// 1. Valid signature is accepted and returns the parsed event.
const verified = verifyWebhookSignature({
  payload: rawBody,
  signature: sign(timestamp, rawBody),
  secret,
});
assert.deepEqual(verified, eventObject);
assert.equal(verified.data.targets[0].platform, "instagram");

// Also accepts the payload as bytes (raw Buffer, like express.raw()).
const verifiedFromBuffer = verifyWebhookSignature({
  payload: Buffer.from(rawBody, "utf8"),
  signature: sign(timestamp, rawBody),
  secret,
});
assert.deepEqual(verifiedFromBuffer, eventObject);

// 2. Tampered body is rejected.
const tampered = rawBody.replace("post.published", "post.failed");
assert.throws(
  () => verifyWebhookSignature({ payload: tampered, signature: sign(timestamp, rawBody), secret }),
  WebhookVerificationError,
  "tampered body must be rejected"
);

// 3. Stale timestamp is rejected (signature itself is valid).
const staleTs = timestamp - 3600; // 1 hour old, default tolerance is 300s
assert.throws(
  () => verifyWebhookSignature({ payload: rawBody, signature: sign(staleTs, rawBody), secret }),
  WebhookVerificationError,
  "stale timestamp must be rejected"
);

// ...but accepted when tolerance is widened.
const staleOk = verifyWebhookSignature({
  payload: rawBody,
  signature: sign(staleTs, rawBody),
  secret,
  tolerance: 7200,
});
assert.equal(staleOk.type, "post.published");

// A post.rejected delivery keeps its `approval` object.
const rejectedBody = JSON.stringify({
  id: "e7c9a1b2-3d4e-4f6a-8b8c-9d0e1f2a3b4c",
  type: "post.rejected",
  created_at: new Date().toISOString(),
  data: {
    post_id: "123456",
    workspace_id: 789,
    status: "rejected",
    post_type: "Post",
    scheduled_at: "2026-10-03T14:00:00.000Z",
    published_at: null,
    targets: [],
    approval: { status: "rejected", decided_by: "c4a09e1d", reason: "Wrong product photo" },
  },
});
const rejectedEvent = verifyWebhookSignature({
  payload: rejectedBody,
  signature: sign(timestamp, rejectedBody),
  secret,
});
assert.equal(rejectedEvent.type, "post.rejected");
assert.equal(rejectedEvent.data.approval.status, "rejected");
assert.equal(rejectedEvent.data.approval.reason, "Wrong product photo");
assert.deepEqual(rejectedEvent.data.targets, []);

// Secret rotation: for 24 hours a delivery also carries
// X-OmniSocials-Signature-Previous, the same scheme signed with the OLD secret.
// The new secret fails on it; the old secret verifies it.
{
  const oldSecret = "whsec_smoke_old_secret";
  const previousHeader = `t=${timestamp},v1=${createHmac("sha256", oldSecret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex")}`;
  const currentHeader = sign(timestamp, rawBody); // signed with the new `secret`
  assert.throws(
    () => verifyWebhookSignature({ payload: rawBody, signature: currentHeader, secret: oldSecret }),
    WebhookVerificationError,
    "the old secret does not verify the new signature"
  );
  assert.throws(
    () => verifyWebhookSignature({ payload: rawBody, signature: previousHeader, secret }),
    WebhookVerificationError,
    "the new secret does not verify the Previous header"
  );
  const viaPrevious = verifyWebhookSignature({ payload: rawBody, signature: previousHeader, secret: oldSecret });
  assert.deepEqual(viaPrevious, eventObject, "the Previous header verifies with the old secret");
}

// 4. Wrong secret is rejected.
assert.throws(
  () => verifyWebhookSignature({ payload: rawBody, signature: sign(timestamp, rawBody), secret: "whsec_wrong" }),
  WebhookVerificationError
);

// 5. Malformed header is rejected.
assert.throws(
  () => verifyWebhookSignature({ payload: rawBody, signature: "not-a-signature", secret }),
  WebhookVerificationError
);

// ─── CJS build via require() ──────────────────────────────────────────────────
const require = createRequire(import.meta.url);
const cjs = require("../dist/cjs/index.js");
assert.equal(typeof cjs.OmniSocials, "function", "CJS OmniSocials export missing");
assert.equal(typeof cjs.verifyWebhookSignature, "function", "CJS verifyWebhookSignature missing");
const cjsClient = new cjs.OmniSocials({ apiKey: "omsk_test_fake" });
assert.equal(typeof cjsClient.posts.create, "function");
const cjsVerified = cjs.verifyWebhookSignature({
  payload: rawBody,
  signature: sign(timestamp, rawBody),
  secret,
});
assert.equal(cjsVerified.id, eventObject.id);

console.log("All smoke tests passed.");
console.log("- ESM import OK, client + 11 resources expose all inventory methods, 113 ads parity methods (ads money calls not retried)");
console.log("- ads.creatives: types, list (query), get and delete (encoded id); make is retried after a 429 only");
console.log("- ads.conversions: sendRouted (no ad account), listRoutes, setRoute, deleteRoute and log send the right method, path, query and body");
console.log("- ads.secondChance sends POST /ads/campaigns/{id}/second-chance with the body as given and returns the draft");
console.log("- posts.approve / reject send step_order only when given; step_changed keeps current_step_order");
console.log("- savedTexts: list (kind), get, create, update (button: null sent), delete (204 = null), parsed answers");
console.log("- An id stays inside one encoded path segment; an id of \"\", \".\" or \"..\" is refused before sending");
console.log("- calendarNotes: list query (state, timezone), create body, encoded id on get/update/delete, time: null, color: null and posted sent, delete returns the body, 403 forbidden is PermissionDeniedError");
console.log("- automations.results sends period and time_zone, listEvents sends filter and outcome not_sent, eventStory encodes both ids, dm.button (and null) pass through");
console.log("- Webhook signature: accepts valid, rejects tampered/stale/wrong-secret/malformed; Previous header verifies with the old secret");
console.log("- accounts.update sends only the given x_statistics keys (null kept); analytics.refreshPost retried after a 429 only; credits.get");
console.log("- CJS require() OK (dual build works)");
