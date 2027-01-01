import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

// Ctrl+S puts a half-typed draft aside in Claude Code, which brings it back after the next message.
// Pressed again it brings the draft back early, and the message would be sent as part of it.
const hasDraftAside = (screen) => /^\s*draft stashed\s*$/m.test(screen);

const readScreen = (env, options) => {
  const { HERDR_ENV, HERDR_PANE_ID: pane, ORCA_TERMINAL_HANDLE: handle } = env;
  if (HERDR_ENV === "1" && pane) return () => run("herdr", ["pane", "read", pane, "--source", "visible"], options);
  if (handle) return () => run("orca", ["terminal", "read", `--terminal=${handle}`, "--screen"], options);
  return null;
};

// A progress line can go on over several rows, each indented by two spaces, and has a no-break space in its mark.
const PROGRESS_LINE = /^⏺ ((?:.|\n {2}(?=\S))+?)\s+·\ssummary *$/gm;

export function findProgress(env) {
  const read = env.CLAUDE_PID ? readScreen(env, { env, timeout: 5_000 }) : null;
  if (!read) return null;
  return async () => {
    const { stdout } = await read();
    return [...stdout.matchAll(PROGRESS_LINE)].at(-1)?.[1].replace(/\s+/g, " ") ?? "";
  };
}

// Orca and herdr refuse a message while a permission menu is open, so a page can never answer one.
// Only Claude Code is known to queue typed messages and to keep a draft safe.
export function findTerminal(env) {
  const { CLAUDE_PID: claudePid, HERDR_ENV, HERDR_PANE_ID: pane, ORCA_TERMINAL_HANDLE: handle } = env;
  if (!claudePid) return null;
  const options = { env, timeout: 15_000 };

  // Once Claude Code is suspended, a shell reads what is typed here and would run it as a command.
  async function checkReady(isReady) {
    const { stdout } = await run("ps", ["-o", "stat=", "-p", claudePid], options);
    if (!stdout.includes("+") || !isReady()) throw new Error("Claude Code is not ready for a message.");
  }

  if (HERDR_ENV === "1" && pane) {
    const herdr = (...args) => run("herdr", args, options);
    return async (text, isReady) => {
      const { stdout } = await herdr("pane", "read", pane, "--source", "visible");
      if (!hasDraftAside(stdout)) await herdr("agent", "send-keys", pane, "ctrl+s");
      await checkReady(isReady);
      // herdr has no `--`, so it would read a leading dash as an option.
      await herdr("agent", "prompt", pane, text.replace(/^-/, " -"));
    };
  }
  if (handle) {
    const terminal = (command, ...args) => run("orca", ["terminal", command, `--terminal=${handle}`, ...args], options);
    return async (text, isReady) => {
      const { stdout } = await terminal("read");
      if (!hasDraftAside(stdout)) await terminal("send", "--text=\x13");
      await checkReady(isReady);
      await terminal("send", `--text=${text}`, "--enter");
    };
  }
  return null;
}
