import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { openCheckpoints } from "./checkpoints.mjs";

const PICTURE = "iVBORw0KGgo".repeat(1000);
const OTHER_PICTURE = "R0lGODlhAQAB".repeat(1000);
const page = (words, picture = PICTURE) => `<h1>${words}</h1><img src="data:image/png;base64,${picture}">`;

function makeFolder(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "checkpoints-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const write = (name, content) => fs.writeFileSync(path.join(folder, name), content);
  const read = (name) => fs.readFileSync(path.join(folder, name), "utf8");
  const pieces = () => fs.readdirSync(path.join(folder, "checkpoints", "pieces"));
  const save = (checkpoints, reason, answers = []) => {
    const files = {};
    for (const name of fs.readdirSync(folder).filter((name) => name.endsWith(".html"))) {
      files[name] = createHash("sha256").update(read(name)).digest("hex");
    }
    checkpoints.save({ files, reason, answers });
  };
  return { folder, write, read, pieces, save };
}

const asked = (minute, text) => ({ at: `2026-12-29T05:0${minute}:00.000Z`, text });

test("brings back every file exactly, and stores a picture only once", (t) => {
  const { folder, write, read, pieces, save } = makeFolder(t);
  const checkpoints = openCheckpoints(folder);
  write("plan.html", page("Câu hỏi 1 ✳"));
  write("login.demo.html", page("demo"));
  save(checkpoints, asked(1, "first"));
  const before = pieces().length;
  write("plan.html", page("Câu hỏi 2"));
  save(checkpoints, asked(2, "second"));
  assert.equal(pieces().length, before + 1, "only the changed words are new");
  write("login.demo.html", page("other demo", OTHER_PICTURE));
  save(checkpoints, asked(3, "third"));

  checkpoints.restore(1);
  assert.equal(read("plan.html"), page("Câu hỏi 1 ✳"));
  assert.equal(read("login.demo.html"), page("demo"));
  assert.equal(checkpoints.read(3, "login.demo.html").toString(), page("other demo", OTHER_PICTURE));
});

test("saves a page with a very large picture, in the same pieces as before", (t) => {
  const { folder, write, read, pieces, save } = makeFolder(t);
  const checkpoints = openCheckpoints(folder);
  const large = "iVBORw0KGgo=".repeat(2_000_000);
  const short = "A".repeat(4095);
  write("plan.html", `${PICTURE}<p>${short}</p>${page("one", large)}`);
  save(checkpoints, asked(1, "one"));
  assert.equal(checkpoints.get(1).files["plan.html"].pieces.length, 5, "text and pictures take turns");
  const before = pieces().length;
  write("plan.html", `${PICTURE}<p>${short}</p>${page("two", large)}`);
  save(checkpoints, asked(2, "two"));
  assert.equal(pieces().length, before + 1, "only the changed words are new");
  checkpoints.restore(1);
  assert.equal(read("plan.html"), `${PICTURE}<p>${short}</p>${page("one", large)}`);
});

test("keeps one checkpoint for all edits of one request, also after a restart", (t) => {
  const { folder, write, save } = makeFolder(t);
  const first = openCheckpoints(folder);
  write("plan.html", "draft");
  save(first, asked(1, "make a plan"));
  write("plan.html", "half done");
  save(first, asked(2, "use cards"), [1]);
  write("plan.html", "done");
  save(first, asked(2, "use cards"), [1]);
  save(first, asked(3, "looks fine"));

  const reopened = openCheckpoints(folder);
  assert.deepEqual(reopened.list().map(({ id, text }) => [id, text]), [[1, "make a plan"], [2, "use cards"]]);
  assert.equal(reopened.read(2, "plan.html").toString(), "done");
  assert.deepEqual(reopened.get(2).answers, [1]);
});

test("leaves files alone that a checkpoint does not know", (t) => {
  const { folder, write, read, save } = makeFolder(t);
  const checkpoints = openCheckpoints(folder);
  write("plan.html", "one");
  save(checkpoints, asked(1, "one"));
  write("new.demo.html", "new");
  write("plan.html", "two");
  save(checkpoints, asked(2, "two"));
  checkpoints.restore(1);
  assert.equal(read("plan.html"), "one");
  assert.equal(read("new.demo.html"), "new");
});

test("never writes outside the plan folder, whatever the list says", (t) => {
  const { folder, write, save } = makeFolder(t);
  const outside = path.join(makeFolder(t).folder, "outside");
  fs.writeFileSync(outside, "safe");
  write("plan.html", "one");
  save(openCheckpoints(folder), asked(1, "one"));
  const list = path.join(folder, "checkpoints", "list.jsonl");
  const [good] = fs.readFileSync(list, "utf8").split("\n");
  const { files } = JSON.parse(good);
  const forged = [
    { id: 2, files: { [`../${path.basename(path.dirname(outside))}/outside`]: files["plan.html"] } },
    { id: 3, files: { "plan.html": { hash: "x", pieces: ["../../plan.html"] } } },
    { id: 4 },
    { id: 5, files, answers: {}, reason: { at: "now", text: "x" } },
    { id: 6, files, answers: [], reason: { at: "now", text: 7 } },
  ];
  fs.appendFileSync(list, `${forged.map((entry) => JSON.stringify(entry)).join("\n")}\nnot json\n`);

  const checkpoints = openCheckpoints(folder);
  assert.deepEqual(checkpoints.list().map(({ id }) => id), [1]);
  fs.rmSync(path.join(folder, "plan.html"));
  fs.symlinkSync(outside, path.join(folder, "plan.html"));
  checkpoints.restore(1);
  assert.equal(fs.readFileSync(outside, "utf8"), "safe");
  assert.equal(fs.readFileSync(path.join(folder, "plan.html"), "utf8"), "one");
});

test("refuses a damaged or planted piece and leaves the plan as it is", (t) => {
  const { folder, write, read, save } = makeFolder(t);
  const checkpoints = openCheckpoints(folder);
  write("plan.html", "one");
  write("login.demo.html", "old demo");
  save(checkpoints, asked(1, "one"));
  const [piece] = checkpoints.get(1).files["login.demo.html"].pieces;
  const pieceFile = path.join(folder, "checkpoints", "pieces", piece);
  fs.rmSync(pieceFile);
  const secret = path.join(makeFolder(t).folder, "secret");
  fs.writeFileSync(secret, "private key");
  fs.symlinkSync(secret, pieceFile);
  write("plan.html", "two");

  assert.throws(() => checkpoints.read(1, "login.demo.html"), /damaged/);
  assert.throws(() => checkpoints.restore(1), /damaged/);
  assert.equal(read("plan.html"), "two", "a half restored plan would be worse than none");
});
