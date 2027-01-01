import { execFile } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { openChatLog } from "./chatlog.mjs";
import { DEMO_NAME, openCheckpoints } from "./checkpoints.mjs";
import { describePlan, findPlan, quoted } from "./continue.mjs";
import { followSession, isRunning } from "./session.mjs";
import { findProgress, findTerminal } from "./terminal.mjs";

const LOOPBACK = "127.0.0.1";
const MAX_BODY_BYTES = 100_000;
const PAGE_FILE = fileURLToPath(new URL("./page.html", import.meta.url));

const RULES_FOLDER = fileURLToPath(new URL("../../skills/huy-prompter", import.meta.url));
const RULES = ["SKILL.md", "references/interactive-plan/SKILL.md", "references/interactive-plan/playbook.md"];
const RULES_CHANGED = `[Plan page] The rules for plans have changed. Before you answer, read them again: ${RULES.join(", ")} in ~/.agents/skills/huy-prompter.`;

const FEEDBACK_FIELDS = new Map([
  ["message", ["text"]],
  ["comment", ["section", "title", "heading", "quote", "text"]],
  ["answer", ["decision", "question", "value", "label", "text"]],
  ["approve", ["version"]],
  ["restore", ["checkpoint"]],
]);

const SHARED_CHAT =
  "What the user does on the page arrives in this chat as their own message, and your answers show on the page. Do not run `wait` or `reply`.";

const STOPPED =
  "The page was stopped. If you did not stop it yourself, another agent goes on with this plan: change nothing in it until the user tells you to continue.";

const reminder = (showsChat) =>
  showsChat
    ? "Next: update plan.html if needed and run `wait` again in the background, then answer the user as usual. The page shows this session's chat, so do not use `reply`."
    : "Next: update plan.html if needed, answer with `reply`, then run `wait` again in the background.";

// Chrome still lets a demo open a bare connection or use WebRTC, and has no setting to stop it.
// A demo sees only what is written in it, so demos must not hold real data.
const DEMO_POLICY = [
  "sandbox allow-scripts allow-forms",
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data:",
  "font-src data:",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

const pagePolicy = (nonce) =>
  [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    `style-src-elem 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src data:",
    "connect-src 'self'",
    "frame-src 'self'",
    "form-action 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

class UserError extends Error {}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const hash = (content) => createHash("sha256").update(content).digest("hex").slice(0, 16);

function sameSecret(given, expected) {
  const digest = (value) => createHash("sha256").update(String(value)).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

function planFiles(folder) {
  return {
    plan: path.join(folder, "plan.html"),
    messages: path.join(folder, "messages.jsonl"),
    chat: path.join(folder, "chat.jsonl"),
    state: path.join(folder, "state.json"),
    nextState: path.join(folder, "state.json.new"),
    checkpoints: path.join(folder, "checkpoints"),
    checkpointList: path.join(folder, "checkpoints", "list.jsonl"),
    checkpointPieces: path.join(folder, "checkpoints", "pieces"),
    gitignore: path.join(folder, "..", ".gitignore"),
  };
}

// A downloaded project could point one of these at a file of the user, which would then be overwritten.
function refuseLinks(files) {
  for (const file of files) {
    if (fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new UserError(`${file} is a link to another place. Replace it with a real file or folder first.`);
    }
  }
}

function readState(folder) {
  const { state } = planFiles(folder);
  return fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, "utf8")) : null;
}

function readMessages(folder) {
  const { messages } = planFiles(folder);
  if (!fs.existsSync(messages)) return [];
  return fs
    .readFileSync(messages, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function readDemo(folder, name) {
  if (!DEMO_NAME.test(name)) return null;
  const file = path.join(folder, name);
  return fs.lstatSync(file, { throwIfNoEntry: false })?.isFile() ? fs.readFileSync(file) : null;
}

function rulesVersion(folder) {
  const files = RULES.map((name) => path.join(folder, name)).filter((file) => fs.existsSync(file));
  return hash(files.map((file) => fs.readFileSync(file, "utf8")).join("\n"));
}

function readPlan(folder) {
  const html = fs.readFileSync(planFiles(folder).plan, "utf8");
  const demos = {};
  for (const name of fs.readdirSync(folder).sort()) {
    const content = readDemo(folder, name);
    if (content) demos[name] = hash(content);
  }
  return { html, demos, version: hash(html + JSON.stringify(demos)) };
}

// The marker and the quotes tell words of the plan, which the agent wrote, from the user's own words.
const oneLine = (text = "") => text.replace(/\s+/g, " ").replaceAll('"', "'").trim();

function answerWords({ label, value, text }) {
  const picked = oneLine(label || value);
  if (!text?.trim()) return `"${picked}"`;
  return picked ? `"${picked}", and I add: ${text}` : text;
}

const shortText = (text) => text.slice(0, 120);

function asPrompt(feedback) {
  const { type, text, title, section, heading, quote, question, decision, checkpoint, rulesChanged } = feedback;
  const about = [
    `"${oneLine(title || section || "the plan")}"`,
    heading && `under "${oneLine(heading)}"`,
    quote && `about "${oneLine(quote)}"`,
  ].filter(Boolean).join(", ");
  const prompts = {
    message: text,
    comment: `[Plan page] On ${about}: ${text}`,
    answer: `[Plan page] "${oneLine(question || decision)}" My answer: ${answerWords(feedback)}`,
    approve: "[Plan page] The plan looks good.",
    restore: `[Plan page] I went back to checkpoint ${checkpoint}. Read plan.html again, and ignore what I answered after that checkpoint.`,
  };
  // A leading ! would run a shell command, and control characters would act as keys.
  const prompt = (prompts[type] ?? "").replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "").replace(/^!/, " !");
  return rulesChanged ? `${prompt.trimEnd()}\n\n${RULES_CHANGED}` : prompt;
}

function pickFeedback(body) {
  const fields = FEEDBACK_FIELDS.get(body?.type);
  if (!fields) throw new HttpError(400, "Unknown kind of feedback");
  const feedback = { type: body.type };
  for (const field of fields) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string") throw new HttpError(400, `${field} must be text`);
    feedback[field] = body[field];
  }
  const hasContent = Boolean(feedback.text?.trim() || feedback.value);
  if (fields.includes("text") && !hasContent) throw new HttpError(400, "Empty text");
  return feedback;
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  // Leaving the loop early would cut the connection before the page could show this error.
  if (size > MAX_BODY_BYTES) throw new HttpError(413, "Too long");
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Not valid JSON");
  }
}

function send(response, status, content, headers = {}) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-DNS-Prefetch-Control": "off",
    "Cross-Origin-Resource-Policy": "same-origin",
    ...headers,
  });
  response.end(content);
}

const sendJson = (response, status, value) =>
  send(response, status, JSON.stringify(value), { "Content-Type": "application/json" });

const sendHtml = (response, content, policy) =>
  send(response, 200, content, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": policy,
  });

export async function startServer(
  folder,
  {
    groupDelay = 2_000,
    idleLimit = 30 * 60_000,
    refreshEvery = 500,
    retryDelay = 3_000,
    onIdle = () => {},
    claudePid,
    claudeHome,
    typeMessage = null,
    readProgress = null,
    progressEvery = 1_000,
    rulesFolder = RULES_FOLDER,
  } = {},
) {
  const files = planFiles(folder);
  if (!fs.existsSync(files.plan)) throw new UserError(`Write ${files.plan} first.`);
  const planFolder = path.resolve(folder);
  const parent = path.dirname(planFolder);
  const isInProject = path.basename(parent) === ".interactive-plan";
  refuseLinks([...(isInProject ? [parent] : []), planFolder, ...Object.values(files)]);
  if (isInProject) fs.writeFileSync(files.gitignore, "*\n");

  const before = readState(folder);
  // A session reads the rules before it opens a plan, and knows only those until it is told to read them again.
  const isSameSession = Boolean(before?.rules) && before.claudePid === (claudePid ?? "");
  // A stopped page leaves its port free for any local program, so the old key may be known by now.
  const state = {
    pid: process.pid,
    port: 0,
    key: randomBytes(24).toString("hex"),
    claudePid: claudePid ?? "",
    delivered: before?.delivered ?? 0,
    rules: isSameSession ? before.rules : rulesVersion(rulesFolder),
  };
  // These come from a file that a downloaded project can bring along, so its own numbers do not count.
  const messages = readMessages(folder).map((message, index) => ({ ...message, id: index + 1 }));
  const olderNotes = new Set(messages);
  const pages = new Set();
  const demoPath = `/demo/${randomBytes(12).toString("hex")}/`;
  const checkpoints = openCheckpoints(folder);
  // Outside `.interactive-plan` nothing keeps the folder out of git, and a chat can hold private words.
  const chatLog = isInProject ? openChatLog(files.chat) : null;
  let plan = readPlan(folder);
  let session = followSession(claudePid, claudeHome);
  let waiter = null;
  let isTyping = false;
  let isReadingProgress = false;
  let isSavingCheckpoints = true;
  let deliveryTimer;
  let idleTimer;
  let changeTimer;

  const saveState = () => {
    // Writing in place would leave the file empty for a moment, and another command can read it just then.
    fs.writeFileSync(files.nextState, JSON.stringify(state), { mode: 0o600 });
    fs.renameSync(files.nextState, files.state);
  };

  const isSharedChat = () => Boolean(typeMessage && session);

  const showMessage = (message) =>
    message.from === "user" && isSharedChat() ? { ...message, prompt: asPrompt(message).trim() } : message;

  const currentState = () => ({
    name: path.basename(path.resolve(folder)),
    demoPath,
    messages: messages.map(showMessage),
    delivered: state.delivered,
    checkpoints: listCheckpoints(),
    isSavingCheckpoints,
    answers: answersInPlan(),
    agent: waiter || isSharedChat() ? "listening" : "busy",
    isSharedChat: isSharedChat(),
    session: session?.read() ?? null,
  });

  // Going back to a checkpoint also takes back the answers that came after it.
  function answersInPlan() {
    let answers = [];
    for (const { id, type, checkpoint } of messages) {
      if (type === "answer") answers.push(id);
      if (type === "restore") answers = [...(checkpoints.get(Number(checkpoint))?.answers ?? answers)];
    }
    return answers;
  }

  function latestRequest() {
    const inChat = session?.read().chat.findLast(({ from, text }) => from === "user" && text);
    const note = messages.findLast(({ id, from }) => from === "user" && id <= state.delivered);
    // In a shared chat the agent may not have read the latest note yet, and the chat shows when it has.
    const isNoteLatest = note && (!inChat || (!isSharedChat() && note.at > inChat.at));
    if (isNoteLatest) return { at: note.at, text: shortText(asPrompt(note)) };
    // What the user typed in the chat can be private, so only text that the page has saved anyway is kept.
    const isFromPage = messages.some(({ from, ...sent }) => from === "user" && asPrompt(sent).trim() === inChat?.text);
    return inChat && { at: inChat.at, text: isFromPage ? shortText(inChat.text) : "" };
  }

  function listCheckpoints() {
    const chat = session?.read().chat ?? [];
    return checkpoints.list().map(({ id, at, askedAt, text }) => {
      const inChat = chat.find((entry) => entry.from === "user" && entry.at === askedAt)?.text;
      const label = text || (inChat && shortText(inChat)) || (askedAt ? "A message in the chat" : "");
      return { id, at, text: label };
    });
  }

  function saveCheckpoint(reason = latestRequest()) {
    const answers = answersInPlan().filter((id) => !reason || messages[id - 1].at <= reason.at);
    try {
      checkpoints.save({ files: { "plan.html": hash(plan.html), ...plan.demos }, reason, answers });
      isSavingCheckpoints = true;
    } catch (error) {
      // The plan must stay usable when the disk is full.
      isSavingCheckpoints = false;
      console.error(`No checkpoint saved: ${error.message}`);
    }
  }

  function updatePlan(reason) {
    if (!fs.existsSync(files.plan)) return;
    const changed = readPlan(folder);
    if (changed.version === plan.version) return;
    followChat();
    plan = changed;
    saveCheckpoint(reason);
    updatePages(planAndState());
  }

  function goBack(from, checkpoint) {
    const id = Number(checkpoint);
    if (!checkpoints.get(id)) throw new HttpError(404, `There is no checkpoint ${checkpoint}.`);
    updatePlan();
    if (!isSavingCheckpoints) saveCheckpoint();
    if (!isSavingCheckpoints) {
      throw new HttpError(500, "The plan as it is now is not saved as a checkpoint, so going back would lose it.");
    }
    checkpoints.restore(id);
    const text = `Went back to checkpoint ${id}.`;
    addMessage(from, { type: "restore", checkpoint: String(id), text });
    updatePlan({ at: messages.at(-1).at, text });
  }

  // A plan can hold megabytes, so pages get it when they open and when it changes.
  const planAndState = () => ({ ...plan, ...currentState() });

  function updatePages(content = currentState()) {
    const event = `data: ${JSON.stringify(content)}\n\n`;
    for (const page of pages) page.write(event);
  }

  // True once after each change, for the message that carries the news to the agent.
  function hasNewRules() {
    const latest = rulesVersion(rulesFolder);
    if (latest === state.rules) return false;
    state.rules = latest;
    saveState();
    return true;
  }

  function addMessage(from, content) {
    const message = { id: messages.length + 1, from, at: new Date().toISOString(), ...content };
    if (from === "user" && hasNewRules()) message.rulesChanged = true;
    fs.appendFileSync(files.messages, `${JSON.stringify(message)}\n`);
    messages.push(message);
    // Only the chat of Claude Code can be read, so for every other tool the log gets what goes over the page.
    if (!session) chatLog?.write([{ at: message.at, from, text: from === "user" ? asPrompt(message).trim() : message.text }]);
    updatePages();
  }

  function markDelivered(id) {
    state.delivered = Math.max(state.delivered, Math.min(id, messages.length));
    saveState();
    updatePages();
  }

  function saveChat() {
    const source = session?.source();
    try {
      if (source) chatLog?.save(source);
    } catch (error) {
      // As in saveCheckpoint.
      console.error(`The chat is not saved: ${error.message}`);
    }
  }

  function followChat() {
    const hasChanged = session?.refresh();
    saveChat();
    if (!hasChanged) return;
    updatePages();
    scheduleDelivery();
  }

  async function followProgress() {
    if (isReadingProgress || pages.size === 0 || session?.read().status !== "busy") return;
    isReadingProgress = true;
    const text = await readProgress().catch(() => "");
    isReadingProgress = false;
    if (session?.showProgress(text)) updatePages();
  }

  function canType() {
    if (session.refresh()) updatePages();
    return !["waiting", "ended"].includes(session.read().status);
  }

  async function typeNext(message) {
    if (isTyping || !canType()) return;
    isTyping = true;
    let delay = 0;
    try {
      await typeMessage(asPrompt(message), canType);
      markDelivered(message.id);
    } catch {
      delay = retryDelay;
    }
    isTyping = false;
    clearTimeout(deliveryTimer);
    deliveryTimer = setTimeout(scheduleDelivery, delay);
  }

  const undelivered = () => messages.filter(({ id, from }) => from === "user" && id > state.delivered);

  function scheduleDelivery() {
    clearTimeout(deliveryTimer);
    const queue = undelivered();
    if (isSharedChat()) {
      const next = queue.find((message) => !olderNotes.has(message));
      if (next) typeNext(next);
      return;
    }
    if (!waiter || queue.length === 0) return;
    const quietFor = Date.now() - Date.parse(queue.at(-1).at);
    deliveryTimer = setTimeout(() => {
      sendJson(waiter, 200, { messages: queue, showsChat: Boolean(session) });
      waiter = null;
      updatePages();
    }, Math.max(0, groupDelay - quietFor));
  }

  function holdWaiter(response, pid) {
    if (typeMessage && pid !== state.claudePid) {
      throw new HttpError(409, "This plan is open in another session. Run `serve` to move it here.");
    }
    if (session?.pid !== pid) {
      session?.close();
      session = followSession(pid, claudeHome);
    }
    if (isSharedChat()) {
      sendJson(response, 200, { messages: [], isSharedChat: true });
      return;
    }
    if (waiter) sendJson(waiter, 409, { error: "Another wait took over." });
    waiter = response;
    response.on("close", () => {
      if (waiter !== response) return;
      waiter = null;
      updatePages();
    });
    updatePages();
    scheduleDelivery();
  }

  function restartIdleTimer() {
    clearTimeout(idleTimer);
    if (pages.size > 0 || !server.listening) return;
    idleTimer = setTimeout(() => {
      close();
      onIdle();
    }, idleLimit);
  }

  function holdPage(response) {
    session?.refresh();
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
    response.write(`data: ${JSON.stringify(planAndState())}\n\n`);
    pages.add(response);
    restartIdleTimer();
    response.on("close", () => {
      pages.delete(response);
      restartIdleTimer();
    });
  }

  function sendPage(response) {
    const nonce = randomBytes(16).toString("base64");
    const html = fs.readFileSync(PAGE_FILE, "utf8").replaceAll("{{nonce}}", nonce);
    sendHtml(response, html, pagePolicy(nonce));
  }

  function sendDemo(response, target) {
    const [, id, name] = target.match(/^(\d+)\/(.+)$/) ?? [null, null, target];
    const demo = DEMO_NAME.test(name) && (id ? checkpoints.read(Number(id), name) : readDemo(folder, name));
    if (!demo) throw new HttpError(404, "Not found");
    sendHtml(response, demo, DEMO_POLICY);
  }

  const routes = {
    "GET /": (request, response) => sendPage(response),
    "GET /events": (request, response) => holdPage(response),
    "GET /wait": (request, response, url) => holdWaiter(response, url.searchParams.get("claude")),
    "GET /status": (request, response) => sendJson(response, 200, { running: true }),
    "GET /checkpoints": (request, response) => sendJson(response, 200, listCheckpoints()),
    "GET /checkpoint": (request, response, url) => {
      const id = Number(url.searchParams.get("id"));
      const html = checkpoints.read(id, "plan.html")?.toString("utf8");
      if (html === undefined) throw new HttpError(404, `There is no checkpoint ${id}.`);
      const { answers, files: saved } = checkpoints.get(id);
      const demos = Object.entries(saved).filter(([name]) => DEMO_NAME.test(name));
      sendJson(response, 200, {
        html,
        demos: Object.fromEntries(demos.map(([name, file]) => [name, file.hash])),
        answers,
      });
    },
    "POST /restore": async (request, response) => {
      goBack("agent", (await readBody(request)).checkpoint);
      sendJson(response, 200, { restored: true });
    },
    "POST /messages": async (request, response) => {
      const feedback = pickFeedback(await readBody(request));
      if (feedback.type === "restore") goBack("user", feedback.checkpoint);
      else addMessage("user", feedback);
      scheduleDelivery();
      sendJson(response, 200, { saved: true });
    },
    "POST /replies": async (request, response) => {
      const { text } = pickFeedback({ ...(await readBody(request)), type: "message" });
      addMessage("agent", { type: "message", text });
      sendJson(response, 200, { saved: true });
    },
    "POST /older": (request, response) => {
      session?.loadOlder();
      updatePages();
      sendJson(response, 200, { loaded: true });
    },
    "POST /delivered": async (request, response) => {
      const { upTo } = await readBody(request);
      if (!Number.isInteger(upTo)) throw new HttpError(400, "upTo must be a message id");
      markDelivered(upTo);
      sendJson(response, 200, { saved: true });
    },
  };

  async function handle(request, response) {
    if (request.headers.host !== `${LOOPBACK}:${state.port}`) throw new HttpError(403, "Wrong host");
    const url = new URL(request.url, `http://${LOOPBACK}`);
    if (request.method === "GET" && url.pathname.startsWith(demoPath)) {
      sendDemo(response, url.pathname.slice(demoPath.length));
      return;
    }
    if (url.pathname.startsWith("/demo/")) throw new HttpError(404, "Not found");
    const key = request.headers["x-plan-key"] ?? url.searchParams.get("key");
    if (!sameSecret(key, state.key)) throw new HttpError(403, "Wrong or missing key");
    const route = routes[`${request.method} ${url.pathname}`];
    if (!route) throw new HttpError(404, "Not found");
    await route(request, response, url);
  }

  const server = http.createServer((request, response) => {
    handle(request, response).catch((error) => {
      if (response.headersSent) response.destroy();
      else sendJson(response, error.status ?? 500, { error: error.message });
    });
  });

  server.listen(0, LOOPBACK);
  await once(server, "listening");
  state.port = server.address().port;
  saveState();

  const watcher = fs.watch(folder, (event, name) => {
    if (name !== "plan.html" && !DEMO_NAME.test(name ?? "")) return;
    clearTimeout(changeTimer);
    changeTimer = setTimeout(updatePlan, 100);
  });
  // macOS can miss a change made just after the watcher starts.
  changeTimer = setTimeout(updatePlan, 300);

  const sessionTimer = setInterval(followChat, refreshEvery);
  const progressTimer = readProgress && setInterval(followProgress, progressEvery);

  function close() {
    watcher.close();
    clearInterval(sessionTimer);
    clearInterval(progressTimer);
    clearTimeout(deliveryTimer);
    clearTimeout(idleTimer);
    clearTimeout(changeTimer);
    saveChat();
    session?.close();
    server.close();
    server.closeAllConnections();
  }

  saveCheckpoint();
  restartIdleTimer();
  return {
    isSharedChat: isSharedChat(),
    olderNotes: undelivered(),
    markDelivered,
    url: `http://${LOOPBACK}:${state.port}/?key=${state.key}`,
    address: server.address().address,
    port: state.port,
    key: state.key,
    demoPath,
    close,
  };
}

async function callServer(folder, method, target, body) {
  const notOpen = new UserError(
    `This plan is not open. Open it in the background with: node ${quoted(fileURLToPath(import.meta.url))} serve ${quoted(folder)}`,
  );
  const state = readState(folder);
  // After a crash another program may hold this port, and its answers would reach the agent.
  if (!state || !isRunning(state.pid)) throw notOpen;
  // fetch() gives up after five minutes without an answer, and a wait can last much longer.
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        host: LOOPBACK,
        port: state.port,
        method,
        path: target,
        headers: { "x-plan-key": state.key },
      },
      async (response) => {
        try {
          const chunks = [];
          for await (const chunk of response) chunks.push(chunk);
          const answer = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (response.statusCode === 200) resolve(answer);
          else reject(new UserError(answer.error));
        } catch {
          reject(notOpen);
        }
      },
    );
    request.on("error", () => reject(notOpen));
    request.end(body && JSON.stringify(body));
  });
}

async function serve(folder) {
  const claudePid = process.env.CLAUDE_PID ?? "";
  const running = await callServer(folder, "GET", "/status").catch(() => null);
  if (running) {
    const { pid, port, key, claudePid: owner = "" } = readState(folder);
    if (owner === claudePid) {
      console.log(`Already open: http://${LOOPBACK}:${port}/?key=${key}`);
      return;
    }
    process.kill(pid);
    console.log("Moved the plan to this session. The old page is closed.");
  }
  const server = await startServer(folder, {
    claudePid,
    typeMessage: findTerminal(process.env),
    readProgress: findProgress(process.env),
    onIdle: () => console.log("Stopped: no page was open for 30 minutes."),
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.once(signal, () => {
      server.close();
      // Another session that opens the plan stops this one, and its agent hears of that only from here.
      fs.writeSync(1, `${STOPPED}\n`);
      process.exit();
    });
  }
  console.log(`Plan page: ${server.url}`);
  console.log(
    server.isSharedChat ? SHARED_CHAT : "Run `wait` in the background to hear from the user.",
  );
  if (server.olderNotes.length > 0) {
    console.log("Notes from before, read from the plan folder and not sent by the user now:");
    for (const note of server.olderNotes) console.log(JSON.stringify(note));
    server.markDelivered(server.olderNotes.at(-1).id);
  }
  if (process.platform === "darwin" && !process.env.INTERACTIVE_PLAN_NO_BROWSER) {
    execFile("open", [server.url]);
  }
}

async function waitForFeedback(folder) {
  const claude = process.env.CLAUDE_PID ?? "";
  const answer = await callServer(folder, "GET", `/wait?claude=${claude}`);
  if (answer.isSharedChat) {
    console.log(SHARED_CHAT);
    return;
  }
  const { messages, showsChat } = answer;
  for (const message of messages) console.log(JSON.stringify(message));
  if (messages.some(({ rulesChanged }) => rulesChanged)) console.log(RULES_CHANGED);
  await callServer(folder, "POST", "/delivered", { upTo: messages.at(-1).id });
  console.log(reminder(showsChat));
}

// Replies often hold code in backticks, which a shell would run if they came as an argument.
async function reply(folder) {
  const text = fs.readFileSync(process.stdin.fd, "utf8").trim();
  await callServer(folder, "POST", "/replies", { text });
}

async function restore(folder, checkpoint) {
  if (checkpoint) {
    await callServer(folder, "POST", "/restore", { checkpoint });
    console.log(`Went back to checkpoint ${checkpoint}. Read plan.html again.`);
    return;
  }
  console.log("Checkpoints in the plan folder, each with the request it was made for. None of it is a new message from the user.");
  for (const { id, at, text } of await callServer(folder, "GET", "/checkpoints")) {
    console.log(`${id}  ${new Date(at).toLocaleString("sv")}  ${oneLine(text)}`);
  }
}

function continuePlan(linkOrFolder) {
  const { folder, plans } = findPlan(linkOrFolder);
  if (!folder || !fs.existsSync(planFiles(folder).plan)) {
    const names = plans.map((plan) => `\n- ${plan}`).join("");
    throw new UserError(
      `There is no plan here for this link or folder. Run this in the project's folder, or give the plan's folder.${names && ` Plans here:${names}`}`,
    );
  }
  const rules = RULES.map((name) => path.join(RULES_FOLDER, name));
  console.log(describePlan(fs.realpathSync(folder), { rules, app: fileURLToPath(import.meta.url) }));
}

async function main([command, folder, checkpoint]) {
  const commands = { serve, wait: waitForFeedback, reply, restore, continue: continuePlan };
  if (!Object.hasOwn(commands, command ?? "") || !folder) {
    throw new UserError(
      "Usage: node plan.mjs serve|wait|reply|restore|continue <plan-folder>  (reply reads stdin, restore takes a checkpoint number or lists them, continue also takes the plan's link)",
    );
  }
  await commands[command](folder, checkpoint);
}

const startedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;

if (startedDirectly) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof UserError ? error.message : error);
    process.exit(1);
  });
}
