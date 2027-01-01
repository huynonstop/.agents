import fs from "node:fs";

import { readWords } from "./session.mjs";

// An open plan page answers to anyone who has its key, and the agent's answers hold the address with it.
export const withoutKeys = (text) => text.replace(/([?&]key=)[\w-]+/g, "$1…");

function readPositions(file) {
  const positions = new Map();
  if (!fs.existsSync(file)) return positions;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    try {
      const { session, position } = JSON.parse(line);
      if (Number.isInteger(position)) positions.set(session, position);
    } catch {
      // One damaged line must not stop the log.
    }
  }
  return positions;
}

// Claude Code deletes its own record of a session after some weeks, so the plan keeps what both sides wrote.
// Each line says how far that record was read, so a page that opens again goes on from there.
export function openChatLog(file) {
  const positions = readPositions(file);
  if (fs.existsSync(file)) fs.chmodSync(file, 0o600);

  function write(entries) {
    const lines = entries.map((entry) => `${JSON.stringify({ ...entry, text: withoutKeys(entry.text) })}\n`);
    if (lines.length > 0) fs.appendFileSync(file, lines.join(""), { mode: 0o600 });
  }

  function save({ session, chatFile, start, since = 0 }) {
    const known = positions.get(session);
    const { words, position } = readWords(chatFile, known ?? start);
    // What came before the request that opened the page can be about something else.
    const added = known === undefined ? words.filter(({ at }) => Date.parse(at) >= since) : words;
    write(added.map((word) => ({ ...word, session, position })));
    positions.set(session, position);
  }

  return { save, write };
}
