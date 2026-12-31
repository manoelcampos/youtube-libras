// Keeps the avatar in step with the video. Signing is slower than speech,
// so the video is held while the avatar is still busy with the previous phrase.
import { phraseIndexAt } from "./segments.js";

const START_TIMEOUT_MS = 3000;
const PREFETCH_COUNT = 3;
const SEEK_SECONDS = 2;

export function createSync({ phrases, video, avatar, translate, onPhrase, onError, now = Date.now }) {
  const glosses = new Map();
  let done = -1; // last phrase sent to the avatar
  let lastTime = 0;
  let startingUntil = 0;
  let held = false; // video paused by us
  let userPaused = false;
  let sending = false;

  const gloss = (index) => {
    if (!glosses.has(index)) {
      glosses.set(index, translate(phrases[index].text).catch((error) => (onError(error), null)));
    }
    return glosses.get(index);
  };

  const prefetch = (from) => {
    for (let i = from; i < Math.min(from + PREFETCH_COUNT, phrases.length); i++) gloss(i);
  };

  function isBusy() {
    if (avatar.isSigning()) startingUntil = 0; // it started, now trust its status
    return avatar.isSigning() || now() < startingUntil;
  }

  function reset(time) {
    avatar.stop();
    done = Math.max(phraseIndexAt(phrases, time), 0) - 1; // -1 before the first phrase
    startingUntil = 0;
  }

  async function send(index) {
    sending = true;
    const text = await gloss(index);
    // A seek during the translation makes this phrase obsolete.
    if (done === index - 1) {
      done = index;
      if (text) {
        onPhrase(phrases[index]);
        avatar.sign(text);
        startingUntil = now() + START_TIMEOUT_MS;
      }
      prefetch(index + 1);
    }
    sending = false;
  }

  function followUserPause() {
    const paused = video.isPaused() && !held;
    if (paused === userPaused) return;
    userPaused = paused;
    paused ? avatar.pause() : avatar.resume();
  }

  function hold(shouldHold) {
    if (shouldHold && video.isPlaying()) {
      held = true;
      video.pause();
    } else if (!shouldHold && held) {
      held = false;
      video.play();
    }
  }

  return async function tick() {
    const time = video.time();
    if (Math.abs(time - lastTime) > SEEK_SECONDS) reset(time);
    lastTime = time;
    followUserPause();
    if (userPaused || sending) return;

    const next = done + 1;
    const due = next < phrases.length && phrases[next].start <= time;
    if (!due) return hold(false);
    if (isBusy()) return hold(true);
    await send(next);
  };
}
