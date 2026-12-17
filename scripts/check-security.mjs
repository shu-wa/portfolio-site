import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const cache = new Map();
const root = path.resolve(import.meta.dirname, "..");
let claims = { sub: "reader" };
let rejectToken = false;
const calls = [];
let send = async () => ({});

// Execute the actual TypeScript modules with only network boundaries mocked.
function load(relative) {
  const filename = path.resolve(root, relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const compiled = { exports: {} };
  cache.set(filename, compiled);
  if (filename.endsWith(".json")) {
    compiled.exports = JSON.parse(readFileSync(filename, "utf8"));
    return compiled.exports;
  }
  const source = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const localRequire = (id) => {
    if (id === "aws-jwt-verify") return { CognitoJwtVerifier: { create: () => ({ verify: async () => {
      if (rejectToken) throw new Error("invalid token");
      return claims;
    } }) } };
    if (id.startsWith(".")) {
      const target = path.resolve(path.dirname(filename), id) + (path.extname(id) ? "" : ".ts");
      if (target === path.join(root, "lib/db.ts")) return {
        db: { send: async (command) => { calls.push(command); return send(command); } },
        projectTable: "Projects", contactTable: "Contacts",
      };
      return load(target);
    }
    return require(id);
  };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename })(localRequire, compiled, compiled.exports);
  return compiled.exports;
}

process.env.NODE_ENV = "production";
process.env.SITE_ORIGIN = "https://portfolio.example";
process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID = "ap-southeast-2_test";
process.env.NEXT_PUBLIC_COGNITO_USER_POOL_CLIENT_ID = "test-client";
delete process.env.ADMIN_COGNITO_SUBS;
delete process.env.ADMIN_COGNITO_GROUP;
const security = load("lib/security.ts");
const publicData = load("lib/project-public.ts");
const { parseProject, validSlug } = load("lib/project-input.ts");
let count = 0;
function check(label, fn) { fn(); count++; console.log(`PASS ${label}`); }
async function checkAsync(label, fn) { await fn(); count++; console.log(`PASS ${label}`); }
const request = (body, extra = {}) => new Request("https://portfolio.example/api/contact", {
  method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
  headers: { origin: "https://portfolio.example", "content-type": "application/json", ...extra },
});
const status = (value) => (error) => error instanceof security.HttpError && error.status === value;
const project = { slug: "sample", title: "Sample", description: "Description", tech: [], features: [], designDecisions: [], problems: [], learnings: [], future: [] };
const universityWorks = load("data/university-works.json");
const universityWorkLinks = load("data/university-work-links.json");
const desktopirates = load("data/desktopirates.json");
const orbisult = load("data/orbisult.json");

check("TSUDOWA private fields never enter public projections", () => {
  for (const slug of ["tsudowa", "do-eventer", "doeventer"]) {
    const raw = { ...project, slug, title: "TSUDOWA", overview: "PRIVATE_SENTINEL", tech: ["PRIVATE_SENTINEL"], githubUrl: "https://github.com/private/PRIVATE_SENTINEL", internal: "PRIVATE_SENTINEL", designDecisions: [{ title: "PRIVATE_SENTINEL" }] };
    const result = publicData.toPublicProject(raw);
    assert(!JSON.stringify(result).includes("PRIVATE_SENTINEL"));
    assert.equal(result.githubUrl, undefined);
    assert.deepEqual(result.designDecisions, []);
  }
});
check("Orbisult is always second without changing the relative order of other works", () => {
  const first = { ...project, slug: "first", order: 1 };
  const second = { ...project, slug: "second", order: 2 };
  const third = { ...project, slug: "third", order: 2 };
  const product = { ...publicData.tsudowaPublic, order: 9 };
  for (const order of [0, 1, 2, 9, undefined]) {
    const source = [{ ...orbisult, order }, third, first, second, product];
    const result = publicData.publicProjectList(source);
    assert.deepEqual(result.map(({ slug }) => slug), ["first", "orbisult", "third", "second", "tsudowa"]);
  }
  assert.equal(publicData.publicProjectList([orbisult])[1].slug, "orbisult");
});
check("Public projection uses an allowlist and safe media links", () => {
  const result = publicData.toPublicProject({ ...project, secret: "private", githubUrl: "javascript:alert(1)", screenshotUrls: ["//evil.example/img", "/valid.png", "https://example.com/img"], designDecisions: [null] });
  assert.equal(result.secret, undefined);
  assert.equal(result.githubUrl, "");
  assert.deepEqual(result.screenshotUrls, ["/valid.png", "https://example.com/img"]);
});
check("Unsafe protocols, credentials and network-path URLs are rejected", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,x", "http://example.com", "https://user:pass@example.com", "//evil.example", "/\\evil.example", "/test\n"]) assert.equal(publicData.safeUrl(url, true), "");
});
check("Project input rejects invalid types and mass assignment", () => {
  assert.equal(parseProject({ ...project, isAdmin: true }).isAdmin, undefined);
  for (const invalid of [{ tech: [1] }, { order: -1 }, { screenshotUrls: ["javascript:x"] }, { designDecisions: [null] }, { slug: "../admin" }, { title: "x".repeat(161) }]) assert.throws(() => parseProject({ ...project, ...invalid }), status(400));
  assert(!validSlug("%2fadmin"));
});
check("Only admin membership or an explicitly configured owner grants privileges", () => {
  assert(!security.isAdminClaims({ sub: "reader" }));
  assert(!security.isAdminClaims({ sub: "reader", "cognito:groups": "portfolio-admin" }));
  assert(security.isAdminClaims({ sub: "admin", "cognito:groups": ["portfolio-admin"] }));
  process.env.ADMIN_COGNITO_SUBS = " owner ";
  assert(security.isAdminClaims({ sub: "owner" }));
  delete process.env.ADMIN_COGNITO_SUBS;
});
check("Cross-site and missing origins are denied", () => {
  security.requireSameOrigin(request({}));
  for (const origin of ["https://evil.example", "https://portfolio.example.evil.example", "null", ""]) assert.throws(() => security.requireSameOrigin(request({}, { origin })), status(403));
  assert.throws(() => security.requireSameOrigin(request({}, { "sec-fetch-site": "cross-site" })), status(403));
});
await checkAsync("Malformed and oversized JSON is rejected before database work", async () => {
  assert.deepEqual(await security.readJson(request({ ok: true })), { ok: true });
  await assert.rejects(security.readJson(request("{")), status(400));
  await assert.rejects(security.readJson(request("x".repeat(100)), 20), status(413));
  await assert.rejects(security.readJson(request({}, { "content-type": "text/plain" })), status(415));
  await assert.rejects(security.readJson(request({}, { "content-type": "application/json-invalid" })), status(415));
});
await checkAsync("Invalid tokens and ordinary authenticated users are denied", async () => {
  await assert.rejects(security.requireAdmin(request({})), status(401));
  rejectToken = true;
  await assert.rejects(security.requireAdmin(request({}, { authorization: "Bearer bad" })), status(401));
  rejectToken = false;
  claims = { sub: "reader" };
  await assert.rejects(security.requireAdmin(request({}, { authorization: "Bearer reader" })), status(403));
  claims = { sub: "admin", "cognito:groups": ["portfolio-admin"] };
  assert.equal((await security.requireAdmin(request({}, { authorization: "Bearer admin" }))).sub, "admin");
});
const projectsRoute = load("app/api/projects/route.ts");
const contactsRoute = load("app/api/contacts/route.ts");
const contactRoute = load("app/api/contact/route.ts");
const projectRoute = load("app/api/projects/[slug]/route.ts");
const deleteContactRoute = load("app/api/contacts/[id]/route.ts");
await checkAsync("Unauthenticated admin reads do not access DynamoDB", async () => {
  calls.length = 0;
  assert.equal((await projectsRoute.GET(new Request("https://portfolio.example/api/projects?view=admin"))).status, 401);
  assert.equal((await contactsRoute.GET(new Request("https://portfolio.example/api/contacts"))).status, 401);
  assert.equal(calls.length, 0);
});
await checkAsync("Every mutation denies ordinary authenticated users before database work", async () => {
  calls.length = 0;
  claims = { sub: "reader" };
  const headers = { authorization: "Bearer reader" };
  assert.equal((await projectsRoute.POST(request(project, headers))).status, 403);
  assert.equal((await projectRoute.PUT(request(project, headers), { params: Promise.resolve({ slug: "sample" }) })).status, 403);
  assert.equal((await projectRoute.DELETE(request({}, headers), { params: Promise.resolve({ slug: "sample" }) })).status, 403);
  assert.equal((await deleteContactRoute.DELETE(request({}, headers), { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000000" }) })).status, 403);
  assert.equal(calls.length, 0);
  claims = { sub: "admin", "cognito:groups": ["portfolio-admin"] };
});
await checkAsync("Admin database failures never return editable fallback data", async () => {
  send = async () => { throw new Error("database unavailable"); };
  await assert.rejects(load("lib/projects.ts").getStoredProjects(false));
  send = async () => ({ Items: [] });
  assert.deepEqual(await load("lib/projects.ts").getStoredProjects(false), []);
});
await checkAsync("Source-managed work augments the public list without resurrecting old fallback works", async () => {
  send = async () => ({ Items: [project] });
  const result = await load("lib/projects.ts").getPublicProjects();
  assert.deepEqual(result.map((item) => item.slug).sort(), ["restaurant-order-system", "sample", "todo-event-calendar", "tsudowa", desktopirates.slug, orbisult.slug, ...universityWorks.map((item) => item.slug)].sort());
  const added = result.find((item) => item.slug === "todo-event-calendar");
  assert.equal(added.githubUrl, "https://github.com/shu-wa/todo-event-calendar");
  assert.equal(parseProject(added).slug, added.slug);
});
await checkAsync("New works have consistent public details and Orbisult cannot leak a saved private record", async () => {
  const stored = { ...project, slug: orbisult.slug, order: 6, overview: "PRIVATE_SENTINEL", githubUrl: "https://github.com/owner/PRIVATE_SENTINEL" };
  send = async (command) => command.input.Key
    ? { Item: command.input.Key.slug === stored.slug ? stored : undefined }
    : { Items: [stored, project] };
  const list = await (await projectsRoute.GET(new Request("https://portfolio.example/api/projects"))).json();
  for (const source of [desktopirates, orbisult]) {
    const entry = list.filter((item) => item.slug === parseProject(source).slug);
    assert.equal(entry.length, 1);
    const response = await projectRoute.GET(new Request(`https://portfolio.example/api/projects/${source.slug}`), { params: Promise.resolve({ slug: source.slug }) });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), entry[0]);
    for (const url of source.screenshotUrls) {
      const bytes = readFileSync(path.join(root, "public", url.slice(1)));
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    }
  }
  const published = list.find((item) => item.slug === orbisult.slug);
  assert.equal(published.order, 6);
  assert.equal(published.demoUrl, orbisult.demoUrl);
  assert(!published.githubUrl);
  assert(!JSON.stringify(list).includes("PRIVATE_SENTINEL"));
});
await checkAsync("Retired Travel Guide stays off both public routes even if an old record exists", async () => {
  const stored = { ...project, slug: "travel-guide-prototype" };
  send = async () => ({ Item: stored, Items: [stored, project] });
  const list = await (await projectsRoute.GET(new Request("https://portfolio.example/api/projects"))).json();
  assert(!list.some((item) => item.slug === stored.slug));
  calls.length = 0;
  const response = await projectRoute.GET(new Request(`https://portfolio.example/api/projects/${stored.slug}`), { params: Promise.resolve({ slug: stored.slug }) });
  assert.equal(response.status, 404);
  assert.equal(calls.length, 0);
});
await checkAsync("University works appear in both public routes with checked, local media", async () => {
  send = async (command) => command.input.Key ? {} : { Items: [project] };
  const slugs = new Set();
  const list = await (await projectsRoute.GET(new Request("https://portfolio.example/api/projects"))).json();
  for (const source of universityWorks) {
    assert(!slugs.has(source.slug));
    slugs.add(parseProject(source).slug);
    assert.equal(list.filter((item) => item.slug === source.slug).length, 1);
    const response = await projectRoute.GET(new Request(`https://portfolio.example/api/projects/${source.slug}`), { params: Promise.resolve({ slug: source.slug }) });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), list.find((item) => item.slug === source.slug));
  }
  const sources = [...universityWorks, ...Object.values(universityWorkLinks)];
  for (const source of sources) {
    for (const url of source.screenshotUrls ?? []) {
      assert.match(url, /^\/images\/university\/[a-z0-9-]+\.webp$/);
      const bytes = readFileSync(path.join(root, "public", url.slice(1)));
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    }
  }
});
await checkAsync("University repository links fill gaps without editing saved works or reviving old list items", async () => {
  const service = load("lib/projects.ts");
  const stored = { ...project, slug: "eight-puzzle-solver", title: "Edited in admin", screenshotUrls: ["/existing.png"] };
  send = async (command) => command.input.Key ? { Item: stored } : { Items: [stored] };
  const list = await service.getPublicProjects();
  const detail = await service.getPublicProject(stored.slug);
  assert.deepEqual(list.find((item) => item.slug === stored.slug), detail);
  assert.equal(detail.title, stored.title);
  assert.equal(detail.githubUrl, universityWorkLinks[stored.slug].githubUrl);
  assert.deepEqual(detail.screenshotUrls, stored.screenshotUrls);
  assert.equal(list.some((item) => item.slug === "library-management-tool"), false);
  assert.deepEqual(await service.getStoredProjects(false), [stored]);
  const edited = { ...stored, githubUrl: "https://github.com/owner/replacement" };
  send = async () => ({ Item: edited });
  assert.equal((await service.getPublicProject(stored.slug)).githubUrl, edited.githubUrl);
});
await checkAsync("Stored work overrides the source-managed work without duplicates", async () => {
  const stored = { ...project, slug: "todo-event-calendar", title: "Edited in admin" };
  send = async () => ({ Items: [stored] });
  const result = await load("lib/projects.ts").getPublicProjects();
  assert.equal(result.filter((item) => item.slug === stored.slug).length, 1);
  assert.equal(result.find((item) => item.slug === stored.slug).title, stored.title);
  assert.deepEqual(await load("lib/projects.ts").getStoredProjects(false), [stored]);
});
await checkAsync("Source-managed work detail is available when the database has no item", async () => {
  send = async () => ({});
  const result = await load("lib/projects.ts").getStoredProject("todo-event-calendar");
  assert.equal(result.slug, "todo-event-calendar");
  assert(result.overview.includes("マージ・統合"));
});
await checkAsync("Reviewed restaurant publication replaces stale public data but leaves admin data intact", async () => {
  const stored = { ...project, slug: "restaurant-order-system", title: "Old version", order: 8, updatedAt: "2026-10-01T00:00:00Z" };
  send = async (command) => command.input.Key ? { Item: stored } : { Items: [stored] };
  const service = load("lib/projects.ts");
  const detail = await service.getPublicProject(stored.slug);
  assert.equal(detail.title, "飲食店注文・在庫管理システム");
  assert.equal(detail.order, 8);
  assert.equal(detail.githubUrl, "https://github.com/shu-wa/restaurant-order-system");
  const list = await service.getPublicProjects();
  assert.equal(list.filter((item) => item.slug === stored.slug).length, 1);
  assert.deepEqual(list.find((item) => item.slug === stored.slug), detail);
  assert.deepEqual(await service.getStoredProject(stored.slug), stored);
  assert.deepEqual(await service.getStoredProjects(false), [stored]);
});
await checkAsync("A later admin edit takes precedence over the reviewed restaurant publication", async () => {
  const stored = { ...project, slug: "restaurant-order-system", title: "Later admin edit", updatedAt: "2026-10-22T00:00:00Z" };
  send = async (command) => command.input.Key ? { Item: stored } : { Items: [stored] };
  const detail = await load("lib/projects.ts").getPublicProject(stored.slug);
  assert.equal(detail.title, stored.title);
  const list = await load("lib/projects.ts").getPublicProjects();
  assert.equal(list.find((item) => item.slug === stored.slug).title, stored.title);
});
await checkAsync("Restaurant publication accepts missing or invalid old timestamps and valid import JSON", async () => {
  const service = load("lib/projects.ts");
  for (const updatedAt of [undefined, "invalid"]) {
    send = async () => ({ Item: { ...project, slug: "restaurant-order-system", updatedAt } });
    assert.equal((await service.getPublicProject("restaurant-order-system")).title, "飲食店注文・在庫管理システム");
  }
  const source = load("data/restaurant-order-system.json");
  assert.equal(parseProject(source).githubUrl, source.githubUrl);
  assert.equal(parseProject(source).screenshotUrls.length, 2);
});
await checkAsync("Public project API strips private TSUDOWA data", async () => {
  send = async () => ({ Items: [{ ...project, slug: "do-eventer", title: "TSUDOWA", overview: "PRIVATE_SENTINEL", githubUrl: "https://github.com/private/PRIVATE_SENTINEL" }] });
  const result = await projectsRoute.GET(new Request("https://portfolio.example/api/projects"));
  assert.equal(result.status, 200);
  assert(!(await result.text()).includes("PRIVATE_SENTINEL"));
});
await checkAsync("Contact validation and honeypot do not create records", async () => {
  calls.length = 0;
  assert.equal((await contactRoute.POST(request({ name: "Test", email: "bad", message: "Test" }))).status, 400);
  assert.equal((await contactRoute.POST(request({ name: "Test", email: "test@example.com", message: "Test", website: "bot" }))).status, 200);
  assert.equal(calls.length, 0);
});
await checkAsync("Contact uses shared conditional slots and preserves real messages", async () => {
  calls.length = 0;
  send = async () => ({});
  assert.equal((await contactRoute.POST(request({ name: "Test", email: "test@example.com", message: "Test" }))).status, 200);
  assert.equal(calls.length, 2);
  assert(calls[0].input.ConditionExpression.includes("expiresAt <= :now"));
  assert.equal(calls[1].input.Item.message, "Test");
  send = async () => { const error = new Error("limit"); error.name = "ConditionalCheckFailedException"; throw error; };
  assert.equal((await contactRoute.POST(request({ name: "Test", email: "test@example.com", message: "Test" }))).status, 429);
});
await checkAsync("Concurrent contact requests cannot exceed three slots", async () => {
  const reservations = new Set();
  send = async (command) => {
    if (command.input.ConditionExpression) {
      const id = command.input.Item.id;
      if (reservations.has(id)) { const error = new Error("occupied"); error.name = "ConditionalCheckFailedException"; throw error; }
      reservations.add(id);
    }
    return {};
  };
  const responses = await Promise.all(Array.from({ length: 8 }, () => contactRoute.POST(request({ name: "Test", email: "concurrent@example.com", message: "Test" }))));
  assert.equal(responses.filter((response) => response.status === 200).length, 3);
  assert.equal(responses.filter((response) => response.status === 429).length, 5);
});
await checkAsync("Contact listing paginates and omits internal rate records", async () => {
  send = async (command) => command.input.ExclusiveStartKey ? { Items: [{ id: "message", createdAt: "2026-10-02" }] } : { Items: [{ id: "rate#private" }], LastEvaluatedKey: { id: "cursor" } };
  const result = await contactsRoute.GET(new Request("https://portfolio.example/api/contacts", { headers: { authorization: "Bearer admin" } }));
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal((await result.json()).length, 1);
});
console.log(`${count} security regression checks passed.`);
