import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Claude Code does not document these files, so anything unknown in them is skipped, never an error.
const CLAUDE_HOME = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude");
// Session files can pass a gigabyte, so the chat is read backwards from the newest message.
const BLOCK_BYTES = 1024 * 1024;
const MESSAGES_PER_LOAD = 40;
const BYTES_PER_LOAD = 64 * BLOCK_BYTES;

export function isRunning(pid) {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const tagged = (text, tag) => text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1].trim();

function plainText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((block) => (block.type === "text" ? block.text : block.type === "image" ? "[Image]" : ""))
    .filter(Boolean)
    .join("\n");
}

// Claude Code puts these marks around a prompt that arrives as a paste, such as one with several lines.
const withoutPasteMarks = (text) =>
  text.replace(/<pasted_content id="([^"]*)">\n([\s\S]*?)\n<\/pasted_content id="\1">/g, "$2");

function promptItem(content, origin) {
  const text = withoutPasteMarks(plainText(content)).trim();
  if (origin === "task-notification") return { from: "note", text: tagged(text, "summary") };
  if (origin === "peer") {
    return { from: "note", text: `Message from ${text.match(/from-name="([^"]*)"/)?.[1] ?? "another session"}` };
  }
  if (text.startsWith("[Request interrupted")) return { from: "note", text: "Interrupted" };
  if (/^<(local-command|bash-std)/.test(text)) return {};
  if (text.startsWith("<bash-input>")) return { from: "user", text: `! ${tagged(text, "bash-input")}` };
  if (text.startsWith("<command-")) {
    return { from: "user", text: `${tagged(text, "command-name")} ${tagged(text, "command-args") ?? ""}`.trim() };
  }
  return { from: "user", text };
}

function stepLabel({ name, input = {} }) {
  const tool = name.split("__").at(-1);
  const file = input.file_path && path.basename(input.file_path);
  const detail = input.description ?? file ?? input.skill ?? input.query;
  return detail ? `${tool}: ${detail}` : tool;
}

// What one saved row adds to the chat. Every row keeps its id, because an edited message points to one.
function readRow(line) {
  const row = parseJson(line);
  if (!row || row.isSidechain) return null;
  const { uuid, parentUuid, timestamp: at, attachment } = row;
  const event = { uuid, parentUuid, at, items: [], started: [], finished: [], usage: null };
  const add = (item) => {
    if (item.text || item.steps) event.items.push({ at, ...item });
  };
  try {
    if (row.type === "user") {
      const { content } = row.message;
      const results = Array.isArray(content) ? content.filter(({ type }) => type === "tool_result") : [];
      event.finished = results.map((result) => result.tool_use_id);
      event.isPrompt = results.length === 0 && !row.isMeta && !row.isCompactSummary;
      if (event.isPrompt) add(promptItem(content, row.origin?.kind));
    }
    if (row.type === "assistant") {
      event.usage = [row.message.id, row.message.usage?.output_tokens ?? 0];
      for (const block of row.message.content) {
        if (block.type === "text") add({ from: "agent", text: block.text.trim() });
        // The terminal shows this short thinking as a line that ends in "· summary", and hides all other thinking.
        if (block.type === "thinking" && row.thinkingDisplay === "updates") {
          add({ from: "agent", isProgress: true, text: block.thinking.trim() });
        }
        if (block.type !== "tool_use") continue;
        const step = stepLabel(block);
        event.started.push([block.id, step]);
        add({ from: "agent", steps: [step] });
      }
    }
    if (attachment?.type === "queued_command") {
      add(promptItem(attachment.prompt, attachment.origin?.kind));
    }
    if (row.subtype === "compact_boundary") add({ from: "note", text: row.content });
    event.endsTurn = row.subtype === "turn_duration";
  } catch {
    // A row in a shape this version does not know.
  }
  return event;
}

const readRows = (bytes) => bytes.toString("utf8").split("\n").map(readRow).filter(Boolean);

function buildChat(events) {
  const chat = [];
  const lengthAfter = new Map();
  const running = new Map();
  const tokens = new Map();
  let since;
  let hasEnded = false;
  for (const { uuid, parentUuid, at, isPrompt, endsTurn, items, started, finished, usage } of events) {
    if (isPrompt || endsTurn) hasEnded = Boolean(endsTurn);
    if (isPrompt) {
      // Editing an earlier message continues from the row before it, and drops what came after.
      chat.length = Math.min(chat.length, lengthAfter.get(parentUuid) ?? chat.length);
      running.clear();
      tokens.clear();
      since = Date.parse(at);
    }
    finished.forEach((id) => running.delete(id));
    started.forEach(([id, step]) => running.set(id, step));
    // Every part of one answer repeats the count of the whole answer.
    if (usage) tokens.set(...usage);
    for (const item of items) {
      const last = chat.at(-1);
      if (item.steps && last?.steps) chat[chat.length - 1] = { ...last, steps: [...last.steps, ...item.steps] };
      else chat.push(item);
    }
    if (uuid) lengthAfter.set(uuid, chat.length);
  }
  const total = [...tokens.values()].reduce((sum, count) => sum + count, 0);
  return { chat, since, hasEnded, tokens: total, step: [...running.values()].at(-1) };
}

function readBytes(file, from, to) {
  const bytes = Buffer.alloc(to - from);
  const handle = fs.openSync(file, "r");
  try {
    fs.readSync(handle, bytes, 0, bytes.length, from);
  } finally {
    fs.closeSync(handle);
  }
  return bytes;
}

// Reads forwards what both sides wrote, without tool calls and shell commands, and says where the last whole line ends.
export function readWords(file, start) {
  const { size } = fs.statSync(file);
  const words = [];
  let position = start;
  let unfinished = Buffer.alloc(0);
  for (let from = start; from < size; from += BLOCK_BYTES) {
    const bytes = Buffer.concat([unfinished, readBytes(file, from, Math.min(size, from + BLOCK_BYTES))]);
    const length = bytes.lastIndexOf("\n") + 1;
    unfinished = bytes.subarray(length);
    position += length;
    for (const { at, from: side, text, isProgress } of readRows(bytes.subarray(0, length)).flatMap(({ items }) => items)) {
      if (text && side !== "note" && !isProgress && !text.startsWith("! ")) words.push({ at, from: side, text });
    }
  }
  return { words, position };
}

function openChat(file) {
  const { size } = fs.statSync(file);
  const lastBlock = readBytes(file, Math.max(0, size - BLOCK_BYTES), size);
  // The last line can still be half written, so reading goes on from its start.
  let end = size - (lastBlock.length - lastBlock.lastIndexOf("\n") - 1);
  let start = end;
  let lineEnd = Buffer.alloc(0);
  let events = [];
  let view = buildChat(events);

  function show(allEvents) {
    events = allEvents;
    view = buildChat(events);
  }

  function loadOlder() {
    const enough = view.chat.length + MESSAGES_PER_LOAD;
    const lowest = Math.max(0, start - BYTES_PER_LOAD);
    while (start > lowest && view.chat.length < enough) {
      const from = Math.max(0, start - BLOCK_BYTES);
      const bytes = Buffer.concat([readBytes(file, from, start), lineEnd]);
      // The first line usually starts in an older block, so its end is kept for that one.
      const firstLine = from === 0 ? 0 : bytes.indexOf("\n") + 1 || bytes.length;
      lineEnd = firstLine > BYTES_PER_LOAD ? Buffer.alloc(0) : bytes.subarray(0, firstLine);
      start = from;
      show([...readRows(bytes.subarray(firstLine)), ...events]);
    }
  }

  function loadNew() {
    const added = readBytes(file, end, fs.statSync(file).size);
    const length = added.lastIndexOf("\n") + 1;
    if (length === 0) return false;
    end += length;
    show([...events, ...readRows(added.subarray(0, length))]);
    return true;
  }

  loadOlder();
  return {
    loadOlder,
    loadNew,
    isFarBehind: () => Math.abs(fs.statSync(file).size - end) > BYTES_PER_LOAD,
    read: () => ({ ...view, hasOlder: start > 0 }),
    latestTurn: () => ({ start, since: view.since }),
  };
}

// The `live.sh` hook writes to this file only while it exists, and keeps no more than one message in it.
const liveFile = (chatFile) => `${chatFile}.live`;

function readLive(chatFile) {
  const file = liveFile(chatFile);
  fs.closeSync(fs.openSync(file, "a", 0o600));
  const batches = fs.readFileSync(file, "utf8").split("\n").map(parseJson).filter(Boolean);
  return batches[0]?.index === 0 ? batches.map(({ delta }) => delta).join("").trim() : "";
}

// The screen shows a line without its Markdown marks and links.
const firstLetters = (text) => text.replace(/\]\([^)]*\)/g, "").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 40);

export function followSession(pid, home = CLAUDE_HOME) {
  if (!/^\d+$/.test(pid ?? "")) return null;
  const recordFile = path.join(home, "sessions", `${pid}.json`);
  const readRecord = () =>
    isRunning(Number(pid)) && fs.existsSync(recordFile)
      ? parseJson(fs.readFileSync(recordFile, "utf8"))
      : null;

  let record = readRecord();
  if (!record?.sessionId) return null;
  const { startedAt } = record;
  let chat = null;
  let chatFile;
  let live = { text: "" };
  let progress = { text: "" };

  function findChatFile() {
    const projects = path.join(home, "projects");
    return fs
      .readdirSync(projects)
      .map((project) => path.join(projects, project, `${record.sessionId}.jsonl`))
      .find((file) => fs.existsSync(file));
  }

  function updateChat() {
    try {
      if (chat && !chat.isFarBehind()) return chat.loadNew();
      chatFile = findChatFile();
      if (chatFile) chat = openChat(chatFile);
      return Boolean(chatFile);
    } catch {
      // The plan must stay open when the chat cannot be read.
      return false;
    }
  }

  function updateLive() {
    try {
      const text = chatFile ? readLive(chatFile) : "";
      if (text === live.text) return false;
      const isSameMessage = live.text && text.startsWith(live.text);
      live = { text, at: isSameMessage ? live.at : new Date().toISOString() };
      return true;
    } catch {
      // As in updateChat.
      return false;
    }
  }

  // Claude Code saves a progress line only when the whole step is written, so it comes from the screen first.
  function showProgress(text) {
    if (text === progress.text) return false;
    progress = { text, at: new Date().toISOString(), isProgress: true };
    return true;
  }

  function close() {
    if (chatFile) fs.rmSync(liveFile(chatFile), { force: true });
  }

  function refresh() {
    const latest = readRecord();
    // Another session can get this process number later, and its chat is not this plan's.
    const next = latest?.startedAt === startedAt ? latest : { ...record, status: "ended" };
    if (next.sessionId !== record.sessionId) {
      close();
      chat = null;
    }
    const changed = ["sessionId", "status", "waitingFor"].some((field) => next[field] !== record[field]);
    record = next;
    const hasNewChat = updateChat();
    return updateLive() || hasNewChat || changed;
  }

  function loadOlder() {
    try {
      chat?.loadOlder();
    } catch {
      // As in updateChat.
    }
  }

  function unsaved(chat) {
    const start = firstLetters(progress.text);
    const isProgressSaved = chat.some(({ isProgress, text }) => isProgress && firstLetters(text) === start);
    const isLiveSaved = chat.some(({ from, text }) => from === "agent" && text?.startsWith(live.text));
    return [...(progress.text && !isProgressSaved ? [progress] : []), ...(live.text && !isLiveSaved ? [live] : [])];
  }

  function read() {
    const { status, waitingFor, promptedAt } = record;
    const { hasEnded = true, ...shown } = chat?.read() ?? { chat: [], hasOlder: false };
    // Claude Code saves a new prompt a moment after it starts to work on it.
    // A prompt sent while it works belongs to the running turn.
    const isNewTurn = promptedAt > (shown.since ?? 0) && (hasEnded || !shown.since);
    const turn = isNewTurn ? { since: promptedAt, tokens: 0, step: undefined } : {};
    return { status, waitingFor, ...shown, ...turn, live: status === "busy" ? unsaved(shown.chat) : [] };
  }

  const source = () => chat && { session: record.sessionId, chatFile, ...chat.latestTurn() };

  updateChat();
  updateLive();
  return { pid: String(pid), refresh, loadOlder, read, source, showProgress, close };
}
