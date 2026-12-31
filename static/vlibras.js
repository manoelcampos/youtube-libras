// Adapter for VLibras. `window.vlibras` is not a documented API, so all use of it stays here.
const PLUGIN_URL = "https://vlibras.gov.br/app/vlibras-plugin.js";
const TRANSLATE_URL = "https://traducao2.vlibras.gov.br/translate";
const LOAD_TIMEOUT_MS = 90_000;
const WELCOME_DELAY_MS = 2000;
const TRANSLATE_TIMEOUT_MS = 10_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(condition) {
  const deadline = Date.now() + LOAD_TIMEOUT_MS;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error("O VLibras não carregou.");
    await sleep(200);
  }
}

const loadScript = (src) =>
  new Promise((resolve, reject) => {
    const script = document.createElement("script");
    Object.assign(script, { src, onload: resolve, onerror: () => reject(new Error("O VLibras não carregou.")) });
    document.head.append(script);
  });

export async function loadAvatar() {
  await loadScript(PLUGIN_URL);
  new window.VLibras.Widget();
  await waitFor(() => window.VLibrasWidget?.open);
  window.VLibrasWidget.open();
  await waitFor(() => window.vlibras?.progress === 100);
  await sleep(WELCOME_DELAY_MS);
  window.vlibras.stop();
}

export async function toGloss(text) {
  const response = await fetch(TRANSLATE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Tradução falhou (HTTP ${response.status}).`);
  return response.text();
}

// The object is rebuilt on every state change, so never keep a reference to it.
export const avatar = {
  sign: (gloss) => window.vlibras.play(gloss),
  resume: () => window.vlibras.play(),
  pause: () => window.vlibras.pause(),
  stop: () => window.vlibras.stop(),
  setSpeed: (speed) => window.vlibras.setSpeed(speed),
  isSigning: () => window.vlibras.status === "playing",
};
