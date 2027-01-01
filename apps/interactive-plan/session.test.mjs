import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { followSession } from "./session.mjs";

const START = Date.parse("2026-12-29T04:00:00.000Z");

function makeSession(t, { pid = process.pid, id = "first" } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "claude-home-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const project = path.join(home, "projects", "-some-project");
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(path.join(home, "sessions"));
  let rows = 0;
  let last = null;
  const claude = {
    home,
    id,
    status(status, extra = {}) {
      const record = { pid, sessionId: claude.id, startedAt: 1, status, ...extra };
      fs.writeFileSync(path.join(home, "sessions", `${pid}.json`), JSON.stringify(record));
    },
    chatFile: () => path.join(project, `${claude.id}.jsonl`),
    save(text) {
      fs.appendFileSync(claude.chatFile(), text);
    },
    row(row) {
      rows += 1;
      const uuid = `row-${rows}`;
      const timestamp = new Date(START + rows * 1000).toISOString();
      claude.save(`${JSON.stringify({ uuid, parentUuid: last, timestamp, ...row })}\n`);
      last = uuid;
      return uuid;
    },
    user: (content, row = {}) =>
      claude.row({ type: "user", origin: { kind: "human" }, message: { content }, ...row }),
    agent: (...content) => claude.row({ type: "assistant", message: { content } }),
    result: (id) =>
      claude.row({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id }] } }),
  };
  claude.status("idle");
  return claude;
}

const text = (value) => ({ type: "text", text: value });
const tool = (id, name, input) => ({ type: "tool_use", id, name, input });
const shown = (session) =>
  session.read().chat.map(({ from, text: words, steps }) => [from, words ?? steps]);

test("shows the messages of the session in order, with tool calls grouped", (t) => {
  const claude = makeSession(t);
  claude.user("Why static?");
  claude.agent({ type: "thinking", thinking: "secret" });
  claude.agent(text("Looking."));
  claude.agent(tool("a", "Bash", { command: "ls", description: "List files" }));
  claude.result("a");
  claude.agent(tool("b", "Read", { file_path: "/x/plan.mjs" }));
  claude.result("b");
  claude.agent(text("**Because** of the cache."));
  assert.deepEqual(shown(followSession(process.pid, claude.home)), [
    ["user", "Why static?"],
    ["agent", "Looking."],
    ["agent", ["Bash: List files", "Read: plan.mjs"]],
    ["agent", "**Because** of the cache."],
  ]);
});

test("shows what the terminal shows for commands, queued messages, notices and interruptions", (t) => {
  const claude = makeSession(t);
  claude.user("<command-message>plan</command-message>\n<command-name>/plan</command-name>\n<command-args>the tree</command-args>");
  claude.user("<bash-input>git status</bash-input>", { origin: undefined });
  claude.user("<bash-stdout>clean</bash-stdout><bash-stderr></bash-stderr>", { origin: undefined });
  claude.user([text("Look"), { type: "image", source: {} }]);
  claude.row({
    type: "attachment",
    attachment: { type: "queued_command", prompt: "also this", origin: { kind: "human" } },
  });
  claude.user("<task-notification>\n<summary>Background command done</summary>\n</task-notification>", {
    origin: { kind: "task-notification" },
  });
  claude.row({
    type: "attachment",
    attachment: {
      type: "queued_command",
      isMeta: true,
      prompt: '<cross-session-message from="uds:/x" from-name="Peer one">\nDone.\n</cross-session-message>',
      origin: { kind: "peer" },
    },
  });
  claude.user([text("[Request interrupted by user]")], { origin: undefined });
  claude.row({ type: "system", subtype: "compact_boundary", content: "Conversation compacted" });
  assert.deepEqual(shown(followSession(process.pid, claude.home)), [
    ["user", "/plan the tree"],
    ["user", "! git status"],
    ["user", "Look\n[Image]"],
    ["user", "also this"],
    ["note", "Background command done"],
    ["note", "Message from Peer one"],
    ["note", "Interrupted"],
    ["note", "Conversation compacted"],
  ]);
});

test("shows a message that Claude Code marked as pasted without the marks", (t) => {
  const claude = makeSession(t);
  const pasted = (words) => `<pasted_content id="3fe0">\n${words}\n</pasted_content id="3fe0">`;
  claude.user(`\n\n${pasted("one\n\n- two\n- three")}\n`);
  claude.user(`Compare \n\n${pasted("this")}\n\n${pasted("that")}\nplease`);
  claude.row({
    type: "attachment",
    attachment: { type: "queued_command", prompt: pasted("queued\ntoo"), origin: { kind: "human" } },
  });
  claude.user('What does <pasted_content id="3fe0"> mean?');
  assert.deepEqual(shown(followSession(process.pid, claude.home)), [
    ["user", "one\n\n- two\n- three"],
    ["user", "Compare \n\nthis\n\nthat\nplease"],
    ["user", "queued\ntoo"],
    ["user", 'What does <pasted_content id="3fe0"> mean?'],
  ]);
});

test("leaves out what the terminal hides, and lines it does not know", (t) => {
  const claude = makeSession(t);
  claude.user("Base directory for this skill", { isMeta: true });
  claude.user("This session is being continued", { isCompactSummary: true, origin: undefined });
  claude.user("a subagent prompt", { isSidechain: true });
  claude.row({ type: "something-new", message: 3 });
  claude.save("not json\n");
  claude.save("null\n");
  claude.agent(text("Hello"));
  assert.deepEqual(shown(followSession(process.pid, claude.home)), [["agent", "Hello"]]);
});

test("a message the user edited and sent again replaces the old one", (t) => {
  const claude = makeSession(t);
  claude.user("first");
  const answer = claude.agent(text("answer"));
  claude.user("wrong question");
  claude.agent(text("wrong answer"));
  claude.user("right question", { parentUuid: answer });
  assert.deepEqual(shown(followSession(process.pid, claude.home)), [
    ["user", "first"],
    ["agent", "answer"],
    ["user", "right question"],
  ]);
});

test("reads only what was added, also when a line arrives in two parts", (t) => {
  const claude = makeSession(t);
  claude.user("Xin chào");
  const session = followSession(process.pid, claude.home);
  assert.equal(shown(session).length, 1);
  assert.equal(session.refresh(), false);
  const line = `${JSON.stringify({ type: "assistant", message: { content: [text("Được rồi")] } })}\n`;
  claude.save(line.slice(0, 60));
  session.refresh();
  assert.equal(shown(session).length, 1);
  claude.save(line.slice(60));
  assert.equal(session.refresh(), true);
  assert.deepEqual(shown(session).at(-1), ["agent", "Được rồi"]);
});

test("reports the working line: since when, and the step that runs now", (t) => {
  const claude = makeSession(t);
  claude.user("Go");
  claude.status("busy");
  const session = followSession(process.pid, claude.home);
  const { status, since, step } = session.read();
  assert.deepEqual({ status, since, step }, { status: "busy", since: START + 1000, step: undefined });

  claude.agent(tool("a", "Bash", { description: "Run the tests" }));
  session.refresh();
  assert.equal(session.read().step, "Bash: Run the tests");
  claude.result("a");
  session.refresh();
  assert.equal(session.read().step, undefined);

  claude.status("waiting", { waitingFor: "permission prompt" });
  assert.equal(session.refresh(), true);
  assert.equal(session.read().status, "waiting");
  assert.equal(session.read().waitingFor, "permission prompt");
});

test("starts from zero when a new prompt is not in the chat yet", (t) => {
  const claude = makeSession(t);
  claude.user("before");
  claude.row({ type: "assistant", message: { id: "m1", content: [text("x")], usage: { output_tokens: 900 } } });
  claude.row({ type: "system", subtype: "turn_duration" });
  const promptedAt = START + 60_000;
  claude.status("busy", { promptedAt });
  const { since, tokens, step } = followSession(process.pid, claude.home).read();
  assert.deepEqual({ since, tokens, step }, { since: promptedAt, tokens: 0, step: undefined });
});

test("counts the tokens of the running turn, once per answer", (t) => {
  const claude = makeSession(t);
  const answer = (id, tokens) =>
    claude.row({ type: "assistant", message: { id, content: [text("x")], usage: { output_tokens: tokens } } });
  claude.user("before");
  answer("m1", 900);
  claude.user("Go");
  answer("m2", 100);
  answer("m2", 400);
  answer("m3", 50);
  assert.equal(followSession(process.pid, claude.home).read().tokens, 450);
});

test("follows /clear into the new chat", (t) => {
  const claude = makeSession(t);
  claude.user("old");
  const session = followSession(process.pid, claude.home);
  assert.equal(shown(session).length, 1);
  claude.id = "second";
  claude.status("idle");
  session.refresh();
  assert.deepEqual(shown(session), []);
  claude.user("new");
  session.refresh();
  assert.deepEqual(shown(session), [["user", "new"]]);
});

test("keeps the chat but says so when the session has ended", (t) => {
  const claude = makeSession(t);
  claude.user("Hello");
  const session = followSession(process.pid, claude.home);
  fs.rmSync(path.join(claude.home, "sessions", `${process.pid}.json`));
  assert.equal(session.refresh(), true);
  assert.equal(session.read().status, "ended");
  assert.equal(shown(session).length, 1);
});

test("never shows another session that got the same process number", (t) => {
  const claude = makeSession(t);
  claude.user("mine");
  const session = followSession(process.pid, claude.home);
  claude.id = "someone-else";
  claude.user("private");
  claude.status("idle", { startedAt: 2 });
  session.refresh();
  assert.equal(session.read().status, "ended");
  assert.deepEqual(shown(session), [["user", "mine"]]);
});

test("follows nothing when there is no Claude session", (t) => {
  const { home } = makeSession(t);
  assert.equal(followSession(undefined, home), null);
  assert.equal(followSession("../../etc", home), null);
  assert.equal(followSession(999_999_999, home), null);
});

test("opens a session file too large to read whole", (t) => {
  const claude = makeSession(t);
  fs.writeFileSync(claude.chatFile(), "");
  fs.truncateSync(claude.chatFile(), 600 * 1024 * 1024);
  claude.save("\n");
  claude.user("still here");
  const session = followSession(process.pid, claude.home);
  assert.deepEqual(shown(session), [["user", "still here"]]);
  while (session.read().hasOlder) session.loadOlder();
  assert.deepEqual(shown(session), [["user", "still here"]]);
});

test("shows the state without a chat when the chat cannot be read", (t) => {
  const claude = makeSession(t);
  fs.rmSync(path.join(claude.home, "projects"), { recursive: true });
  const session = followSession(process.pid, claude.home);
  assert.deepEqual(shown(session), []);
  claude.status("busy");
  assert.equal(session.refresh(), true);
  assert.equal(session.read().status, "busy");
});

const FILLER = "x".repeat(200_000);
function longChat(claude, turns) {
  for (let turn = 0; turn < turns; turn += 1) {
    claude.user(`message ${turn}`);
    claude.row({ type: "attachment", attachment: { type: "filler", FILLER } });
  }
}

test("loads the newest messages first, and older ones only when asked", (t) => {
  const claude = makeSession(t);
  longChat(claude, 150);
  const session = followSession(process.pid, claude.home);
  const { chat, hasOlder } = session.read();
  assert.ok(chat.length >= 40 && chat.length < 60, `${chat.length} messages at first`);
  assert.equal(chat.at(-1).text, "message 149");
  assert.equal(hasOlder, true);

  session.loadOlder();
  const more = session.read().chat;
  assert.ok(more.length >= chat.length + 40 && more.length < chat.length + 60);
  assert.deepEqual(more.slice(-chat.length), chat);

  claude.user("new while reading old ones");
  session.refresh();
  while (session.read().hasOlder) session.loadOlder();
  assert.deepEqual(
    session.read().chat.map(({ text: words }) => words),
    [...Array.from({ length: 150 }, (_, turn) => `message ${turn}`), "new while reading old ones"],
  );
});

test("an edited message replaces the old one, also when that is loaded later", (t) => {
  const claude = makeSession(t);
  claude.user("first");
  const answer = claude.agent(text("answer"));
  claude.user("wrong question");
  longChat(claude, 20);
  claude.user("right question", { parentUuid: answer });
  longChat(claude, 60);
  const session = followSession(process.pid, claude.home);
  while (session.read().hasOlder) session.loadOlder();
  assert.deepEqual(
    session.read().chat.slice(0, 4).map(({ text: words }) => words),
    ["first", "answer", "right question", "message 0"],
  );
});

test("knows how long a turn runs when its start is not loaded", (t) => {
  const claude = makeSession(t);
  claude.user("Go");
  for (let step = 0; step < 50; step += 1) {
    claude.agent(text(`step ${step}`));
    claude.row({ type: "attachment", attachment: { type: "filler", FILLER } });
  }
  claude.status("busy", { promptedAt: START });
  const { since, hasOlder } = followSession(process.pid, claude.home).read();
  assert.equal(hasOlder, true);
  assert.equal(since, START);
});

// Runs the hook the way Claude Code does, once for each batch of lines it shows.
function write(claude, deltas, extra = {}) {
  const from = extra.index ?? 0;
  deltas.forEach((delta, position) => {
    const batch = { session_id: claude.id, transcript_path: claude.chatFile(), hook_event_name: "MessageDisplay" };
    const input = JSON.stringify({ ...batch, message_id: "m", ...extra, index: from + position, final: false, delta });
    execFileSync("sh", [new URL("live.sh", import.meta.url).pathname], { input });
  });
}
const liveFile = (claude) => `${claude.chatFile()}.live`;

test("shows a message while the agent is still writing it, and once when it is saved", (t) => {
  const claude = makeSession(t);
  claude.user("Why static?");
  claude.status("busy");
  const session = followSession(process.pid, claude.home);
  const odd = 'Say "hi", 100%s \\n `"index":0,` $HOME\n';
  write(claude, ["## Because\n\n", odd]);
  assert.equal(session.refresh(), true);
  assert.equal(session.read().live[0].text, `## Because\n\n${odd}`.trim());
  assert.equal(session.refresh(), false, "nothing new was written");

  write(claude, ["The end."], { index: 2 });
  claude.agent(text(`## Because\n\n${odd}The end.`));
  assert.equal(session.refresh(), true);
  assert.deepEqual(session.read().live, []);
  assert.deepEqual(shown(session).at(-1), ["agent", `## Because\n\n${odd}The end.`]);

  write(claude, ["Next message\n"]);
  session.refresh();
  assert.equal(session.read().live[0].text, "Next message");
  claude.status("idle");
  session.refresh();
  assert.deepEqual(session.read().live, [], "an interrupted message must not stay");
});

test("keeps out what is not a message of this chat, and a message it saw only the end of", (t) => {
  const claude = makeSession(t);
  claude.user("Go");
  claude.status("busy");
  const session = followSession(process.pid, claude.home);
  write(claude, ["the end of a message"], { index: 3 });
  session.refresh();
  assert.deepEqual(session.read().live, []);
  write(claude, ["Mine\n"]);
  write(claude, ["from a subagent\n"], { agent_id: "a1" });
  session.refresh();
  assert.equal(session.read().live[0].text, "Mine");
});

test("the hook writes only while a page is open, in a file only the user can read", (t) => {
  const claude = makeSession(t);
  claude.user("Go");
  write(claude, ["nobody looks\n"]);
  assert.equal(fs.existsSync(liveFile(claude)), false);

  const session = followSession(process.pid, claude.home);
  assert.equal(fs.statSync(liveFile(claude)).mode & 0o077, 0);
  const other = followSession(process.pid, claude.home);
  session.close();
  assert.equal(fs.existsSync(liveFile(claude)), false);
  other.refresh();
  assert.equal(fs.existsSync(liveFile(claude)), true, "a second page of the same session goes on");
  other.close();
});

test("goes on counting when the user sends a message while the agent works", (t) => {
  const claude = makeSession(t);
  claude.user("Go");
  claude.row({ type: "assistant", message: { id: "m1", content: [text("x")], usage: { output_tokens: 900 } } });
  claude.status("busy", { promptedAt: START + 60_000 });
  const { since, tokens } = followSession(process.pid, claude.home).read();
  assert.deepEqual({ since, tokens }, { since: START + 1000, tokens: 900 });
});

const thinking = (claude, words, thinkingDisplay) =>
  claude.row({ type: "assistant", thinkingDisplay, message: { content: [{ type: "thinking", thinking: words }] } });

test("shows the progress lines of the terminal, and no other thinking", (t) => {
  const claude = makeSession(t);
  thinking(claude, "I'm filming the battle next.\n\n", "updates");
  thinking(claude, "", "updates");
  thinking(claude, "secret", "omitted");
  thinking(claude, "secret");
  const { chat } = followSession(process.pid, claude.home).read();
  assert.deepEqual(chat.map(({ from, text: words, isProgress }) => [from, words, isProgress]), [
    ["agent", "I'm filming the battle next.", true],
  ]);
});

test("shows a progress line from the screen until it is saved", (t) => {
  const claude = makeSession(t);
  claude.user("Go");
  claude.status("busy");
  const session = followSession(process.pid, claude.home);
  write(claude, ["Looking.\n"]);
  assert.equal(session.showProgress("The file plan.mjs is right, so next I check the page."), true);
  assert.equal(session.showProgress("The file plan.mjs is right, so next I check the page."), false);
  session.refresh();
  const live = () => session.read().live.map(({ text: words, isProgress }) => [words, Boolean(isProgress)]);
  assert.deepEqual(live(), [
    ["The file plan.mjs is right, so next I check the page.", true],
    ["Looking.", false],
  ]);

  claude.agent(text("Looking."));
  thinking(claude, "The file [`plan.mjs`](plan.mjs) is **right**, so next I check the page.\n\n", "updates");
  session.refresh();
  assert.deepEqual(live(), [], "both are saved, although the screen shows them in plain text");

  for (let count = 0; count < 60; count += 1) claude.user(`message ${count}`);
  thinking(claude, "Something newer.", "updates");
  session.refresh();
  assert.deepEqual(live(), [], "the user can scroll up in the terminal to an old line");
});
