import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const DEMO_NAME = /^[\w-]+\.demo\.html$/;

// Nearly all of a large plan is pictures written into its files, so each one is stored only once.
const PICTURE_LENGTH = 4096;
const NOT_PICTURE = /[^A-Za-z0-9+/=]/g;
const PIECE_NAME = /^[0-9a-f]{64}$/;

const sha256 = (text) => createHash("sha256").update(text, "latin1").digest("hex");

// One pattern for a whole picture runs out of stack at a few megabytes, so this looks for where each one ends.
function splitAtPictures(content) {
  const parts = [];
  let textStart = 0;
  let runStart = 0;
  const endRun = (end) => {
    if (end - runStart >= PICTURE_LENGTH) {
      parts.push(content.slice(textStart, runStart), content.slice(runStart, end));
      textStart = end;
    }
    runStart = end + 1;
  };
  for (const { index } of content.matchAll(NOT_PICTURE)) endRun(index);
  endRun(content.length);
  return [...parts, content.slice(textStart)];
}

const isPlanFile = (name) => name === "plan.html" || DEMO_NAME.test(name);

// A downloaded project can bring its own list along, and these names become paths.
const isSafe = ({ id, files, answers, reason }) =>
  Number.isInteger(id) &&
  Array.isArray(answers) &&
  (!reason || (typeof reason.at === "string" && typeof reason.text === "string")) &&
  Object.entries(files).every(
    ([name, { pieces }]) => isPlanFile(name) && pieces.every((piece) => PIECE_NAME.test(piece)),
  );

function readList(file) {
  const checkpoints = new Map();
  if (!fs.existsSync(file)) return checkpoints;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    try {
      const checkpoint = JSON.parse(line);
      if (isSafe(checkpoint)) checkpoints.set(checkpoint.id, checkpoint);
    } catch {
      // One damaged line must not hide the other checkpoints.
    }
  }
  return checkpoints;
}

export function openCheckpoints(folder) {
  const root = path.join(folder, "checkpoints");
  const listFile = path.join(root, "list.jsonl");
  const pieceFile = (piece) => path.join(root, "pieces", piece);
  const checkpoints = readList(listFile);
  const latest = () => [...checkpoints.values()].at(-1);

  function storePieces(name) {
    // Each byte becomes one character, so the file comes back exactly as it was.
    const content = fs.readFileSync(path.join(folder, name), "latin1");
    return splitAtPictures(content).map((text) => {
      const piece = sha256(text);
      if (!fs.existsSync(pieceFile(piece))) {
        fs.writeFileSync(pieceFile(piece), text, { encoding: "latin1", flag: "wx" });
      }
      return piece;
    });
  }

  // Checking the content against its name also refuses a planted link to a private file.
  function readPiece(piece) {
    const text = fs.readFileSync(pieceFile(piece), "latin1");
    if (sha256(text) !== piece) throw new Error("This checkpoint is damaged.");
    return text;
  }

  function read(id, name) {
    const file = isPlanFile(name) && checkpoints.get(id)?.files[name];
    return file ? Buffer.from(file.pieces.map(readPiece).join(""), "latin1") : null;
  }

  // `files` holds the hash of each plan file, so only changed files are read again.
  function save({ files, reason, answers }) {
    const last = latest();
    const names = Object.keys(files);
    const isUnchanged =
      names.length === Object.keys(last?.files ?? {}).length &&
      names.every((name) => last.files[name]?.hash === files[name]);
    if (isUnchanged) return;
    fs.mkdirSync(path.join(root, "pieces"), { recursive: true });
    const stored = {};
    for (const name of names) {
      const before = last?.files[name];
      const hash = files[name];
      stored[name] = before?.hash === hash ? before : { hash, pieces: storePieces(name) };
    }
    // An agent often edits a plan several times for one request.
    const isSameRequest = last && last.reason?.at === reason?.at;
    const id = isSameRequest ? last.id : (last?.id ?? 0) + 1;
    const checkpoint = { id, at: new Date().toISOString(), reason, answers, files: stored };
    fs.appendFileSync(listFile, `${JSON.stringify(checkpoint)}\n`);
    checkpoints.set(id, checkpoint);
  }

  function restore(id) {
    // Reading everything first keeps a damaged checkpoint from being half restored.
    const contents = Object.keys(checkpoints.get(id).files).map((name) => [name, read(id, name)]);
    for (const [name, content] of contents) {
      const target = path.join(folder, name);
      const draft = `${target}.${process.pid}`;
      fs.writeFileSync(draft, content, { flag: "wx" });
      // Renaming replaces a link instead of writing to the file it points to.
      fs.renameSync(draft, target);
    }
  }

  return {
    save,
    read,
    restore,
    get: (id) => checkpoints.get(id),
    list: () =>
      [...checkpoints.values()].map(({ id, at, reason }) => ({
        id,
        at,
        askedAt: reason?.at,
        text: reason?.text ?? "",
      })),
  };
}
