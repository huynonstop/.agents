import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { findProgress, findTerminal } from "./terminal.mjs";

function fakeHosts(t, { screen = "", processState = "S+" } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-hosts-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const log = path.join(folder, "log");
  fs.writeFileSync(log, "");
  for (const host of ["orca", "herdr", "ps"]) {
    const script = `#!${process.execPath}
const args = process.argv.slice(2);
require("node:fs").appendFileSync(${JSON.stringify(log)}, JSON.stringify([${JSON.stringify(host)}, ...args]) + "\\n");
if (args.includes("read")) console.log(${JSON.stringify(screen)});
if (${JSON.stringify(host)} === "ps") console.log(${JSON.stringify(processState)});
process.exit(args.join().includes("refuse me") ? 1 : 0);`;
    fs.writeFileSync(path.join(folder, host), script, { mode: 0o755 });
  }
  return {
    PATH: folder,
    calls: () => fs.readFileSync(log, "utf8").trim().split("\n").map((line) => JSON.parse(line)),
  };
}

const CLAUDE_PID = "42";
const ready = () => true;
const inFront = ["ps", "-o", "stat=", "-p", "42"];

test("types into this session's own Orca terminal, after putting a draft aside", async (t) => {
  const { PATH, calls } = fakeHosts(t);
  const type = findTerminal({ PATH, CLAUDE_PID, ORCA_TERMINAL_HANDLE: "term_1" });
  await type("--help `me`\nplease", ready);
  assert.deepEqual(calls(), [
    ["orca", "terminal", "read", "--terminal=term_1"],
    ["orca", "terminal", "send", "--terminal=term_1", "--text=\x13"],
    inFront,
    ["orca", "terminal", "send", "--terminal=term_1", "--text=--help `me`\nplease", "--enter"],
  ]);
});

test("types into the herdr pane when herdr runs inside Orca", async (t) => {
  const { PATH, calls } = fakeHosts(t);
  const type = findTerminal({ PATH, CLAUDE_PID, ORCA_TERMINAL_HANDLE: "term_1", HERDR_ENV: "1", HERDR_PANE_ID: "w1:p2" });
  await type("--hello", ready);
  await type("plain - text", ready);
  assert.deepEqual(calls(), [
    ["herdr", "pane", "read", "w1:p2", "--source", "visible"],
    ["herdr", "agent", "send-keys", "w1:p2", "ctrl+s"],
    inFront,
    ["herdr", "agent", "prompt", "w1:p2", " --hello"],
    ["herdr", "pane", "read", "w1:p2", "--source", "visible"],
    ["herdr", "agent", "send-keys", "w1:p2", "ctrl+s"],
    inFront,
    ["herdr", "agent", "prompt", "w1:p2", "plain - text"],
  ]);
});

test("leaves a draft alone that the user already put aside", async (t) => {
  const { PATH, calls } = fakeHosts(t, {
    screen: "❯ a talk about\n  draft stashed drafts\n\n      draft stashed\n─────\n❯\n─────\n",
  });
  await findTerminal({ PATH, CLAUDE_PID, ORCA_TERMINAL_HANDLE: "term_1" })("hello", ready);
  assert.deepEqual(calls().slice(1), [
    inFront,
    ["orca", "terminal", "send", "--terminal=term_1", "--text=hello", "--enter"],
  ]);
});

test("reports a refused message, and has nothing to type into elsewhere", async (t) => {
  const { PATH } = fakeHosts(t);
  await assert.rejects(findTerminal({ PATH, CLAUDE_PID, ORCA_TERMINAL_HANDLE: "term_1" })("refuse me", ready));
  assert.equal(findTerminal({ PATH, CLAUDE_PID }), null);
  assert.equal(findTerminal({ PATH, ORCA_TERMINAL_HANDLE: "term_1" }), null, "not Claude Code");
});

test("sends nothing when Claude Code is suspended or a menu just opened", async (t) => {
  const suspended = fakeHosts(t, { processState: "T" });
  const menu = fakeHosts(t);
  const env = { CLAUDE_PID, ORCA_TERMINAL_HANDLE: "term_1" };
  await assert.rejects(findTerminal({ ...env, PATH: suspended.PATH })("ls", ready));
  await assert.rejects(findTerminal({ ...env, PATH: menu.PATH })("ls", () => false));
  for (const { calls } of [suspended, menu]) assert.ok(!calls().some((call) => call.includes("--enter")));
});

test("reads the newest progress line from the screen, also when it is wrapped", async (t) => {
  const screen = [
    "⏺ An older line. ·\u00a0summary",
    "  Read 1 file, ran 1 shell command",
    "⏺ The battle confirms it, so I keep the lighter version,",
    "  and reshape the page next. ·\u00a0summary",
    "⏺ A normal message",
    "  that is wrapped",
    "",
    "✽ Deciphering… (4m 27s)",
  ].join("\n");
  const { PATH, calls } = fakeHosts(t, { screen });
  const line = "The battle confirms it, so I keep the lighter version, and reshape the page next.";
  assert.equal(await findProgress({ PATH, CLAUDE_PID, ORCA_TERMINAL_HANDLE: "term_1" })(), line);
  assert.equal(await findProgress({ PATH, CLAUDE_PID, HERDR_ENV: "1", HERDR_PANE_ID: "w1:p2" })(), line);
  assert.deepEqual(calls(), [
    ["orca", "terminal", "read", "--terminal=term_1", "--screen"],
    ["herdr", "pane", "read", "w1:p2", "--source", "visible"],
  ]);
  assert.equal(await findProgress({ PATH: fakeHosts(t, { screen: "⏺ Hello" }).PATH, CLAUDE_PID, ORCA_TERMINAL_HANDLE: "t" })(), "");
  assert.equal(findProgress({ PATH, CLAUDE_PID }), null);
});
