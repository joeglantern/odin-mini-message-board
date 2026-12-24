import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { LIMITS, check, when } from "./messages.js";

// Tests never touch the real board: they empty and refill their own database.
if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL (see .env.example).");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { app } = await import("./app.js");
const { default: pool } = await import("./db/pool.js");
const { add } = await import("./db/queries.js");
const { populate } = await import("./db/populatedb.js");

const reset = async () => {
  await pool.query("DROP TABLE IF EXISTS messages");
  await populate(process.env.TEST_DATABASE_URL);
};
const count = async () => Number((await pool.query("SELECT count(*) FROM messages")).rows[0].count);

let server;
let base;
before(async () => {
  server = await new Promise((done) => { const s = app.listen(0, "127.0.0.1", () => done(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await pool.end();
});
beforeEach(reset);

const get = async (path) => {
  const res = await fetch(base + path, { redirect: "manual" });
  return { status: res.status, html: await res.text(), headers: res.headers };
};
const post = async (fields, path = "/new") => {
  const res = await fetch(base + path, { method: "POST", body: new URLSearchParams(fields), redirect: "manual" });
  return { status: res.status, html: await res.text(), headers: res.headers };
};
const slips = (html) => [...html.matchAll(/<span class="from" id="m(\d+)">([^<]*)<\/span>/g)].map((m) => [Number(m[1]), m[2]]);

test("the board starts with the lesson's two messages, newest first", async () => {
  const { status, html } = await get("/");
  assert.equal(status, 200);
  assert.deepEqual(slips(html), [[2, "Charles"], [1, "Amando"]]);
  assert.match(html, /<p class="text">Hello World!<\/p>/);
  assert.match(html, /<p class="count">2 on the board<\/p>/);
  assert.match(html, /<time datetime="\d{4}-\d\d-\d\dT[\d:.]+Z">\d{1,2} \w{3} \d{4}, \d\d:\d\d<\/time>/);
  assert.match(html, /<a class="button" href="\/new">Write a message<\/a>/);
});

test("the form has two labelled fields and posts to /new", async () => {
  const { status, html } = await get("/new");
  assert.equal(status, 200);
  assert.match(html, /<form class="slip" method="POST" action="\/new"/);
  assert.match(html, /<label for="user">From<\/label>\s*<input id="user" name="messageUser"/);
  assert.match(html, /<label for="text">Message<\/label>\s*<textarea id="text" name="messageText"/);
  assert.ok(!html.includes('href="/new">Write a message'), "no button to the page you are on");
});

test("a posted message is added on top and the browser is sent back with a 303", async () => {
  const sent = await post({ messageUser: "  Wanjiru ", messageText: "Projector fixed.\r\nCable back by Friday." });
  assert.equal(sent.status, 303);
  assert.equal(sent.headers.get("location"), "/");
  const { html } = await get("/");
  assert.deepEqual(slips(html)[0], [3, "Wanjiru"]);
  assert.ok(html.includes("<p class=\"text\">Projector fixed.\nCable back by Friday.</p>"));
  assert.match(html, /3 on the board/);
});

test("each message opens on its own page, and wrong ids are a 404", async () => {
  const { status, html } = await get("/messages/1");
  assert.equal(status, 200);
  assert.match(html, /<h1>Message<\/h1>/);
  assert.match(html, /<title>Message from Amando<\/title>/);
  assert.match(html, /<p class="text">Hi there!<\/p>/);
  assert.ok(!html.includes('href="/messages/1"'), "no Open link on the opened message");
  assert.match((await get("/")).html, /<a class="quiet" href="\/messages\/1">Open<span class="visually-hidden"> the message from Amando<\/span><\/a>/);
  for (const path of ["/messages/99", "/messages/0", "/messages/01", "/messages/abc", "/messages/1.0", "/messages/-1", "/messages/", "/nope"]) {
    const got = await get(path);
    assert.equal(got.status, 404, path);
    assert.match(got.html, /<h1>No message here<\/h1>/, path);
  }
});

test("an empty or blank name or message is refused, and what was typed comes back", async () => {
  const got = await post({ messageUser: "   ", messageText: "Back at 3 & <soon>" });
  assert.equal(got.status, 400);
  assert.match(got.html, /<p class="error" id="user-error">.*Write your name\.<\/p>/s);
  assert.match(got.html, /aria-invalid="true" aria-describedby="user-error"/);
  assert.ok(got.html.includes(">Back at 3 &amp; &lt;soon&gt;</textarea>"));
  assert.match(got.html, /18 of 500/);
  assert.match((await get("/new")).html, /<p class="hint" id="text-hint">0 of 500<\/p>/);
  const none = await post({});
  assert.equal(none.status, 400);
  assert.match(none.html, /Write your name\./);
  assert.match(none.html, /Write a message\./);
  assert.deepEqual(slips((await get("/")).html).length, 2, "nothing was added");
});

test("too long is refused with the count, emoji counted as one", async () => {
  const name = "a".repeat(LIMITS.user + 1);
  const got = await post({ messageUser: name, messageText: "x" });
  assert.equal(got.status, 400);
  assert.match(got.html, /Keep the name under 41 characters \(it has 41\)\./);
  assert.ok(got.html.includes(`value="${name}"`));
  const emoji = "🙂".repeat(LIMITS.text);
  assert.equal((await post({ messageUser: "Ann", messageText: emoji })).status, 303);
  assert.equal((await post({ messageUser: "Ann", messageText: `${emoji}🙂` })).status, 400);
});

test("names and messages are escaped everywhere they show", async () => {
  await post({ messageUser: '<img src=x onerror=alert(1)>"', messageText: "<script>alert(1)</script>" });
  for (const path of ["/", "/messages/3"]) {
    const { html } = await get(path);
    assert.ok(!html.includes("<script>alert"), path);
    assert.ok(!html.includes("<img src=x"), path);
    assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), path);
  }
  const { html } = await get("/messages/3");
  assert.match(html, /<title>Message from &lt;img src=x onerror=alert\(1\)&gt;&#34;<\/title>/);
});

test("control characters are dropped and runs of spaces in a name become one", () => {
  assert.deepEqual(check({ messageUser: " Ann \t  Lee\u0000 ", messageText: "a\u0007b\tc" }), { user: "Ann Lee", text: "ab\tc", errors: {} });
  assert.equal(check({ messageUser: ["a", "b"], messageText: { x: 1 } }).errors.user, "Write your name.");
});

test("a repeated field or an oversized body cannot break the server", async () => {
  const twice = await fetch(`${base}/new`, { method: "POST", body: "messageUser=a&messageUser=b&messageText=hi", headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "manual" });
  assert.equal(twice.status, 400);
  const huge = await post({ messageUser: "Ann", messageText: "x".repeat(20000) });
  assert.equal(huge.status, 413);
  assert.equal(huge.html, "That message is too long to send.");
  const json = await fetch(`${base}/new`, { method: "POST", body: '{"messageUser":"a","messageText":"b"}', headers: { "content-type": "application/json" }, redirect: "manual" });
  assert.equal(json.status, 400);
});

test("the board keeps the newest 200 and drops the oldest from the database", async () => {
  for (let i = 0; i < LIMITS.kept + 5; i += 1) await add("Bot", `n${i}`);
  const { html } = await get("/");
  assert.match(html, new RegExp(`${LIMITS.kept} on the board`));
  assert.ok(!html.includes(">Hi there!<"));
  assert.ok(html.includes(`>n${LIMITS.kept + 4}<`));
  assert.equal(await count(), LIMITS.kept, "older rows are deleted, not only hidden");
});

test("messages survive a restart: they live in the database, not in memory", async () => {
  await post({ messageUser: "Ann", messageText: "Still here" });
  const fresh = new (await import("pg")).default.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await fresh.connect();
  const { rows } = await fresh.query("SELECT username, text FROM messages ORDER BY id DESC LIMIT 1");
  await fresh.end();
  assert.deepEqual(rows[0], { username: "Ann", text: "Still here" });
});

test("the populate script is safe to run twice and refuses to run without an address", async () => {
  await populate(process.env.TEST_DATABASE_URL);
  assert.equal(await count(), 2);
  const { spawnSync } = await import("node:child_process");
  const env = { ...process.env };
  delete env.DATABASE_URL;
  const run = spawnSync(process.execPath, ["db/populatedb.js"], { env, encoding: "utf8" });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /Give the database address/);
});

test("SQL in a message is stored as text", async () => {
  const sneaky = "x'); DROP TABLE messages; --";
  assert.equal((await post({ messageUser: "Ann", messageText: sneaky })).status, 303);
  assert.equal(await count(), 3);
  assert.ok((await get("/messages/3")).html.includes("x&#39;); DROP TABLE messages; --"));
});

test("a database that cannot be reached is a plain 500 that leaks nothing", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(pool, "query", async () => {
    throw new Error("connect ECONNREFUSED 127.0.0.1:5432 user odin");
  });
  const { status, html } = await get("/");
  assert.equal(status, 500);
  assert.equal(html, "Something broke on our side.");
});

test("dates show in Nairobi time with 24-hour clock", () => {
  assert.equal(when(new Date("2026-12-24T11:05:00Z")), "24 Dec 2026, 14:05");
  assert.equal(when(new Date("2026-12-31T21:30:00Z")), "1 Jan 2027, 00:30");
});

test("security headers, no framework banner, assets served", async () => {
  const { headers } = await get("/");
  assert.match(headers.get("content-security-policy"), /form-action 'self'/);
  assert.equal(headers.get("x-powered-by"), null);
  for (const asset of ["/styles.css", "/favicon.svg"]) assert.equal((await get(asset)).status, 200, asset);
});

test("an empty board says so and offers the form", async () => {
  await pool.query("TRUNCATE messages");
  const { html } = await get("/");
  assert.match(html, /0 on the board/);
  assert.match(html, /<p>Nothing on the board yet\.<\/p>/);
  assert.match(html, /href="\/new">Write the first message<\/a>/);
  assert.ok(!html.includes('<ol class="board"'));
  assert.equal(html.match(/href="\/new"/g).length, 1, "one way to write, not two");
});
