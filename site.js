import { ASPECTS, EMAIL, FORM_ID, demoUrl, draftStorage, publicContent, webUrl, youtubeId } from "./content.js";

const get = id => document.getElementById(id);
const preview = new URLSearchParams(location.search).get("preview") === "1";
const form = get("contact-form");
const gameSelect = get("inquiry-game");
const send = get("send-inquiry");
const formStatus = get("form-status");
const dialog = get("media-dialog");
const stage = get("media-stage");
let endpoint = "";
let lastMediaButton;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(text, callback, kind = "secondary") {
  const node = element("button", "button " + kind, text);
  node.type = "button";
  node.addEventListener("click", callback);
  return node;
}

function showMedia(game, kind, url, fallback, opener) {
  const video = kind === "video";
  const [width, height] = video ? ASPECTS["16:9"] : ASPECTS[game.aspect] || ASPECTS["16:9"];
  const frame = element("iframe");
  frame.title = game.title + (video ? " gameplay video" : " playable demo");
  frame.src = url;
  frame.style.setProperty("--frame-ratio", width + "/" + height);
  frame.style.setProperty("--frame-width", "calc(64dvh * " + (width / height) + ")");
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.allow = video
    ? "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
    : "autoplay; gamepad; fullscreen";
  if (!video) frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-pointer-lock allow-forms");
  get("media-heading").textContent = frame.title;
  get("media-fallback").href = fallback;
  lastMediaButton = opener;
  dialog.showModal();
  stage.replaceChildren(frame);
}

get("close-media").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  stage.replaceChildren();
  lastMediaButton?.focus();
});
dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});

function renderGame(game, asset) {
  const card = element("article", "game-card");
  const image = asset(game.image);
  if (image) {
    const cover = element("img", "game-cover");
    cover.alt = "";
    cover.loading = "lazy";
    cover.decoding = "async";
    cover.addEventListener("error", () => cover.replaceWith(element("div", "game-cover game-placeholder", game.title)), { once: true });
    cover.src = image;
    card.append(cover);
  } else {
    card.append(element("div", "game-cover game-placeholder", game.title));
  }
  const body = element("div", "game-body");
  if (game.category) body.append(element("p", "game-category", game.category));
  body.append(element("h3", "", game.title));
  if (game.description) body.append(element("p", "game-description", game.description));

  const controls = element("div", "game-controls");
  const embed = demoUrl(game.demoUrl);
  const play = webUrl(game.playUrl);
  const video = youtubeId(game.videoUrl);
  if (embed) {
    controls.append(button("Play demo", event => showMedia(game, "game", embed, play || embed, event.currentTarget), "primary"));
  } else if (play) {
    const link = element("a", "button primary", "Play demo");
    link.href = play;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    controls.append(link);
  }
  if (video) {
    const embedVideo = "https://www.youtube-nocookie.com/embed/" + video;
    const watch = "https://www.youtube.com/watch?v=" + video;
    controls.append(button("Watch gameplay", event => showMedia(game, "video", embedVideo, watch, event.currentTarget)));
  }
  if (controls.childElementCount) body.append(controls);
  if (!embed && !play && !video) body.append(element("p", "media-pending", "Demo and gameplay video coming soon."));
  if (game.licensing !== false) {
    const link = element("a", "license-link", "Inquire about licensing");
    link.href = "#contact";
    link.setAttribute("aria-label", "Inquire about licensing " + game.title);
    link.addEventListener("click", () => {
      gameSelect.value = game.id;
    });
    body.append(link);
    gameSelect.add(new Option(game.title, game.id));
  }
  card.append(body);
  return card;
}

function setFormStatus(text, state = "") {
  formStatus.textContent = text;
  formStatus.dataset.state = state;
}

function render(content, images = {}) {
  const asset = path => images[path] || webUrl(path);
  document.title = content.siteName + " | Original Slot Games";
  document.querySelectorAll("[data-name]").forEach(node => { node.textContent = content.siteName; });
  const [first, ...rest] = content.headline.split("\n");
  get("headline").replaceChildren(document.createTextNode(first));
  if (rest.length) get("headline").append(document.createElement("br"), element("span", "accent", rest.join(" ")));
  get("intro").textContent = content.intro;
  get("catalog-heading").textContent = content.catalogHeading;
  get("contact-heading").textContent = content.contactHeading;
  get("contact-intro").textContent = content.contactIntro;
  if (asset(content.banner)) get("banner").src = asset(content.banner);
  get("banner").alt = content.bannerAlt;
  const games = content.games.filter(game => game.visible !== false);
  get("game-count").textContent = games.length ? games.length + (games.length === 1 ? " title" : " titles") : "";
  get("catalog-status").hidden = games.length > 0;
  get("catalog-status").textContent = "New games are coming soon.";
  get("game-grid").replaceChildren(...games.map(game => renderGame(game, asset)));

  const email = get("email-link");
  if (EMAIL.test(content.contactEmail)) {
    email.textContent = content.contactEmail;
    email.href = "mailto:" + encodeURIComponent(content.contactEmail).replace("%40", "@");
    email.hidden = false;
  }
  if (preview) {
    setFormStatus("Inquiry delivery is disabled in draft preview.");
  } else if (FORM_ID.test(content.formId || "")) {
    endpoint = "https://formspree.io/f/" + content.formId;
    send.disabled = false;
    setFormStatus("");
  } else {
    setFormStatus(email.hidden ? "Online inquiries will open soon." : "Online inquiries will open soon. You can email us directly.");
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!endpoint || send.disabled) return;
  send.disabled = true;
  setFormStatus("Sending your inquiry…");
  const data = new FormData(form);
  const gameId = gameSelect.value;
  data.set("game", gameId ? gameSelect.selectedOptions[0].text : "General licensing inquiry");
  data.set("subject", gameId ? "Licensing inquiry · " + gameSelect.selectedOptions[0].text : "Millennium Gaming licensing inquiry");
  try {
    const response = await fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body: data });
    if (!response.ok) throw new Error("Submission failed");
    form.reset();
    setFormStatus("Thanks. Your inquiry was sent.", "success");
  } catch {
    setFormStatus("Your inquiry couldn’t be sent. Please try again in a moment.", "error");
  } finally {
    send.disabled = false;
  }
});

get("year").textContent = String(new Date().getFullYear());
try {
  const draft = preview ? await draftStorage("./") : null;
  if (preview) {
    get("preview-note").hidden = false;
    if (!draft) get("preview-note").textContent = "No saved draft in this browser. Showing published content.";
  }
  render(draft?.content || await publicContent(), draft?.images);
} catch {
  get("catalog-status").textContent = "The game library couldn’t load. Please refresh to try again.";
  setFormStatus("Contact settings couldn’t load. Please refresh to try again.", "error");
}
