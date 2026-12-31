import test from "node:test";
import assert from "node:assert/strict";
import { extractVideoId, groupSegments } from "../static/segments.js";
import { createSync } from "../static/sync.js";

test("extracts the video id", () => {
  for (const url of ["dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ?t=3", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1", "https://youtube.com/shorts/dQw4w9WgXcQ"]) {
    assert.equal(extractVideoId(url), "dQw4w9WgXcQ");
  }
  assert.equal(extractVideoId("https://example.com/"), null);
});

test("groups captions into sentences and drops noise", () => {
  const phrases = groupSegments([
    { start: 0, end: 1, text: "[Música]" },
    { start: 1, end: 2, text: "bom dia" },
    { start: 2, end: 3, text: "a todos." },
    { start: 3, end: 4, text: "Vamos começar" },
  ]);
  assert.deepEqual(phrases.map((p) => p.text), ["bom dia a todos.", "Vamos começar"]);
});

test("splits a caption where a sentence ends", () => {
  const phrases = groupSegments([{ start: 0, end: 4, text: "a língua. E pensa" }, { start: 4, end: 5, text: "só." }]);
  assert.deepEqual(phrases.map((p) => p.text), ["a língua.", "E pensa só."]);
});

test("holds the video while the avatar is busy, then resumes", async () => {
  const state = { time: 0.1, playing: true, signing: false, signed: [] };
  const tick = createSync({
    phrases: [{ start: 0, text: "um" }, { start: 1, text: "dois" }],
    video: {
      time: () => state.time, isPlaying: () => state.playing, isPaused: () => !state.playing,
      play: () => (state.playing = true), pause: () => (state.playing = false),
    },
    avatar: { sign: (g) => { state.signed.push(g); state.signing = true; }, isSigning: () => state.signing, pause() {}, resume() {}, stop() {} },
    translate: async (text) => text.toUpperCase(),
    onPhrase() {}, onError: assert.fail,
  });

  await tick();
  state.time = 1.2;
  await tick();
  assert.equal(state.playing, false);
  await tick(); // our own pause is not a user pause
  state.signing = false;
  await tick();
  await tick();
  assert.equal(state.playing, true);
  assert.deepEqual(state.signed, ["UM", "DOIS"]);
});

test("keeps signing after a seek back to before the first phrase", async () => {
  let time = 10;
  const signed = [];
  const tick = createSync({
    phrases: [{ start: 1, text: "um" }],
    video: { time: () => time, isPlaying: () => true, isPaused: () => false, play() {}, pause() {} },
    avatar: { sign: (g) => signed.push(g), isSigning: () => false, pause() {}, resume() {}, stop() {} },
    translate: async (text) => text,
    onPhrase() {}, onError: assert.fail,
  });

  await tick();
  time = 0;
  await tick();
  time = 1.5;
  await tick();
  assert.deepEqual(signed, ["um", "um"]);
});
