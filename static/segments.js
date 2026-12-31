// Pure functions: video URL parsing and caption grouping.
const MAX_PHRASE_CHARS = 120;
const MAX_SILENCE_SECONDS = 1.5;
const SENTENCE_END = /[.!?…]$/;

export function extractVideoId(input) {
  const match = input.trim().match(/(?:^|youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?:$|[?&#/])/);
  return match ? match[1] : null;
}

const clean = (text) => text.replace(/\[[^\]]*\]|>>|♪/g, " ").replace(/\s+/g, " ").trim();

const canJoin = (phrase, next) =>
  !SENTENCE_END.test(phrase.text) &&
  next.start - phrase.end <= MAX_SILENCE_SECONDS &&
  phrase.text.length + next.text.length < MAX_PHRASE_CHARS;

// A sentence often ends in the middle of a caption; time is shared by text length.
function splitSentences({ start, end, text }) {
  const secondsPerChar = (end - start) / text.length;
  let from = 0;
  return text.split(/(?<=[.!?…])\s+/).map((sentence) => {
    const to = Math.min(from + sentence.length + 1, text.length);
    const part = { start: start + from * secondsPerChar, end: start + to * secondsPerChar, text: sentence };
    from = to;
    return part;
  });
}

/** Joins short captions into phrases, so the translation has context. */
export function groupSegments(segments) {
  const phrases = [];
  const sentences = segments
    .map((segment) => ({ ...segment, text: clean(segment.text) }))
    .filter((segment) => segment.text)
    .flatMap(splitSentences);
  for (const next of sentences) {
    const last = phrases.at(-1);
    if (last && canJoin(last, next)) {
      last.text += ` ${next.text}`;
      last.end = next.end;
    } else {
      phrases.push(next);
    }
  }
  return phrases;
}

/** Index of the last phrase that already started, or -1. */
export const phraseIndexAt = (phrases, time) => phrases.findLastIndex((phrase) => phrase.start <= time);
