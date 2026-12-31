import { extractVideoId, groupSegments } from "./segments.js";
import { createSync } from "./sync.js";
import { avatar, loadAvatar, toGloss } from "./vlibras.js";

const TICK_MS = 200;
const $ = (id) => document.getElementById(id);
const showStatus = (message) => ($("status").textContent = message);

let player;
let timer;
let avatarReady;

function loadYouTubeApi() {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve();
    window.onYouTubeIframeAPIReady = resolve;
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  });
}

async function showVideo(videoId) {
  await loadYouTubeApi();
  await new Promise((resolve) => {
    player = new YT.Player($("player").appendChild(document.createElement("div")), {
      videoId,
      events: { onReady: resolve },
    });
  });
}

// The video only shows up after the avatar is ready: playing it earlier makes the page lag.
async function showVideoAfterAvatar(videoId) {
  player?.destroy();
  $("loading").hidden = false;
  try {
    await (avatarReady ??= loadAvatar());
    await showVideo(videoId);
  } finally {
    $("loading").hidden = true;
  }
}

async function fetchPhrases(videoId) {
  const response = await fetch(`/api/transcript?v=${videoId}`);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return { source: body.source, phrases: groupSegments(body.segments) };
}

const videoAdapter = () => ({
  time: () => player.getCurrentTime(),
  isPlaying: () => player.getPlayerState() === YT.PlayerState.PLAYING,
  isPaused: () => player.getPlayerState() === YT.PlayerState.PAUSED,
  play: () => player.playVideo(),
  pause: () => player.pauseVideo(),
});

function startSync(phrases) {
  const tick = createSync({
    phrases,
    video: videoAdapter(),
    avatar,
    translate: toGloss,
    onPhrase: (phrase) => ($("phrase").textContent = phrase.text),
    onError: (error) => showStatus(error.message),
  });
  avatar.setSpeed(Number($("speed").value));
  timer = setInterval(tick, TICK_MS);
}

async function load(videoId) {
  clearInterval(timer);
  $("phrase").textContent = "";
  showStatus("Obtendo o texto do vídeo. Sem legendas, a transcrição do áudio pode levar minutos…");
  const [{ source, phrases }] = await Promise.all([fetchPhrases(videoId), showVideoAfterAvatar(videoId)]);
  if (!phrases.length) throw new Error("O vídeo não tem fala para traduzir.");
  avatar.stop();
  startSync(phrases);
  showStatus(`Pronto (${source}). Dê play no vídeo.`);
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const videoId = extractVideoId($("url").value);
  if (!videoId) return showStatus("URL do YouTube inválida.");
  $("submit").disabled = true;
  try {
    await load(videoId);
  } catch (error) {
    showStatus(error.message);
  } finally {
    $("submit").disabled = false;
  }
});

$("speed").addEventListener("change", () => window.vlibras && avatar.setSpeed(Number($("speed").value)));
