import { ASPECTS, EMAIL, FORM_ID, demoUrl, draftStorage, publicContent, webUrl, youtubeId } from "../content.js";
import { githubClient } from "./github.js";

const get = id => document.getElementById(id);
const siteInputs = [...document.querySelectorAll("[data-site]")];
const gameInputs = [...document.querySelectorAll("[data-game]")];
const publishDialog = get("publish-dialog");
let content;
let baseline;
let images = {};
let selected = "";
let dirty = false;
let busy = false;

function status(message, state = "", id = "status") {
  const node = get(id);
  node.textContent = message;
  node.dataset.state = state;
}

function currentGame() {
  return content.games.find(game => game.id === selected);
}

function setBusy(value) {
  busy = value;
  for (const id of ["editor-fields", "publish-fields", "close-publish", "save", "open-publish"]) {
    get(id).disabled = value;
  }
}

function imagePreview(id, path) {
  const node = get(id);
  const image = images[path] || webUrl(path);
  node.hidden = !image;
  if (image) node.src = images[path] ? image : new URL(image, new URL("../", location.href)).href;
  else node.removeAttribute("src");
}

function listGames() {
  const list = get("game-list");
  get("site-tab").setAttribute("aria-current", String(!selected));
  list.replaceChildren();
  for (const game of content.games) {
    const item = document.createElement("button");
    item.className = "side-button";
    item.type = "button";
    item.textContent = game.title || "Untitled game";
    item.setAttribute("aria-current", String(game.id === selected));
    if (game.visible === false) {
      const note = document.createElement("small");
      note.textContent = "Hidden";
      item.append(note);
    }
    item.addEventListener("click", () => selectGame(game.id));
    list.append(item);
  }
}

function selectGame(id = "") {
  selected = id;
  const game = currentGame();
  get("settings-panel").hidden = Boolean(game);
  get("game-panel").hidden = !game;
  listGames();
  if (game) {
    for (const field of gameInputs) {
      const value = game[field.dataset.game];
      if (field.type === "checkbox") field.checked = value !== false;
      else field.value = value ?? "";
    }
    imagePreview("cover-preview", game.image);
    const index = content.games.indexOf(game);
    get("move-up").disabled = index === 0;
    get("move-down").disabled = index === content.games.length - 1;
  } else {
    for (const field of siteInputs) field.value = content[field.dataset.site] ?? "";
    imagePreview("banner-preview", content.banner);
  }
}

function markDirty() {
  if (!dirty) status("You have unsaved changes.");
  dirty = true;
}

function usedImages(snapshot = content) {
  const paths = new Set([snapshot.banner, ...snapshot.games.map(game => game.image)]);
  return Object.fromEntries(Object.entries(images).filter(([path]) => paths.has(path)));
}

async function saveDraft() {
  const draft = {
    content,
    baseline,
    images: usedImages(),
    repo: get("repo").value.trim(),
    branch: get("branch").value.trim()
  };
  await draftStorage("../", draft);
  images = draft.images;
  dirty = false;
}

async function action(callback, output = "status") {
  if (busy) return;
  setBusy(true);
  try {
    await callback();
  } catch (error) {
    const message = error instanceof TypeError
      ? "The request could not be completed. Check your connection or the file you selected and try again."
      : error.message;
    status(message || "The action could not be completed.", "error", output);
  } finally {
    setBusy(false);
  }
}

async function uploadImage(input, target, key, previewId, maxWidth) {
  const file = input.files[0];
  if (!file) return;
  input.value = "";
  await action(async () => {
    if (file.size > 20 * 1024 * 1024) throw new Error("Choose an image smaller than 20 MB.");
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    try {
      const scale = Math.min(1, maxWidth / bitmap.width, maxWidth / bitmap.height);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
      bitmap.close();
    }
    const data = canvas.toDataURL("image/webp", .9);
    if (!data.startsWith("data:image/webp;base64,")) throw new Error("This browser couldn’t save a WebP image. Try a current version of Chrome, Firefox, or Safari.");
    const path = "assets/uploads/" + crypto.randomUUID() + ".webp";
    images[path] = data;
    target[key] = path;
    document.querySelector('[data-' + (target === content ? 'site' : 'game') + '="' + key + '"]').value = path;
    imagePreview(previewId, path);
    markDirty();
    status("Image added. Save your draft or publish when you’re ready.");
  });
}

function snapshotForPublish() {
  const snapshot = structuredClone(content);
  for (const key of Object.keys(snapshot)) {
    if (typeof snapshot[key] === "string") snapshot[key] = snapshot[key].trim();
  }
  for (const [key, label] of Object.entries({
    siteName: "site name", headline: "homepage headline", intro: "homepage introduction",
    banner: "banner image", bannerAlt: "banner description", catalogHeading: "library heading",
    contactHeading: "contact heading", contactIntro: "contact introduction"
  })) {
    if (!snapshot[key]) throw new Error("Enter a " + label + " in Site settings.");
  }
  if (!webUrl(snapshot.banner)) throw new Error("The banner needs an HTTPS image URL or a path in this site.");
  if (snapshot.contactEmail && !EMAIL.test(snapshot.contactEmail)) throw new Error("Enter a valid contact email or leave it blank.");
  snapshot.formId = (snapshot.formId || "").replace(/^https:\/\/formspree\.io\/f\//i, "").replace(/\/$/, "");
  if (snapshot.formId && !FORM_ID.test(snapshot.formId)) throw new Error("Enter a Formspree form ID or its https://formspree.io/f/… URL.");
  for (const game of snapshot.games) {
    for (const key of Object.keys(game)) {
      if (typeof game[key] === "string") game[key] = game[key].trim();
    }
    if (!game.title) throw new Error("Enter a title for every game.");
    for (const key of ["image", "playUrl"]) {
      if (game[key] && !webUrl(game[key])) throw new Error(game.title + " needs a valid HTTPS " + (key === "image" ? "cover image" : "external play") + " URL or a site path.");
    }
    if (game.demoUrl) {
      const normalized = demoUrl(game.demoUrl);
      if (!normalized) throw new Error(game.title + " needs a playable embed URL. Put a regular itch.io game page in External play link.");
      game.demoUrl = normalized;
    }
    if (game.videoUrl && !youtubeId(game.videoUrl)) throw new Error(game.title + " needs a valid YouTube gameplay URL.");
    if (!ASPECTS[game.aspect]) game.aspect = "16:9";
  }
  return snapshot;
}

for (const field of siteInputs) {
  field.addEventListener("input", () => {
    content[field.dataset.site] = field.value;
    if (field.dataset.site === "banner") imagePreview("banner-preview", field.value);
    markDirty();
  });
}
for (const field of gameInputs) {
  field.addEventListener("input", () => {
    const game = currentGame();
    game[field.dataset.game] = field.type === "checkbox" ? field.checked : field.value;
    if (["title", "visible"].includes(field.dataset.game)) listGames();
    if (field.dataset.game === "image") imagePreview("cover-preview", field.value);
    markDirty();
  });
}
get("site-tab").addEventListener("click", () => selectGame());
get("add-game").addEventListener("click", () => {
  const id = crypto.randomUUID();
  content.games.push({
    id, title: "", category: "", description: "", image: "", demoUrl: "",
    playUrl: "", videoUrl: "", aspect: "16:9", visible: true, licensing: true
  });
  selectGame(id);
  document.querySelector('[data-game="title"]').focus();
  markDirty();
});
for (const [id, offset] of [["move-up", -1], ["move-down", 1]]) {
  get(id).addEventListener("click", () => {
    const index = content.games.indexOf(currentGame());
    const other = index + offset;
    if (other < 0 || other >= content.games.length) return;
    [content.games[index], content.games[other]] = [content.games[other], content.games[index]];
    selectGame(selected);
    markDirty();
  });
}
get("remove-game").addEventListener("click", () => {
  const game = currentGame();
  if (!confirm("Remove " + (game.title || "this game") + " from the draft?")) return;
  content.games = content.games.filter(item => item !== game);
  selectGame();
  markDirty();
});

get("upload-banner").addEventListener("change", event => uploadImage(event.target, content, "banner", "banner-preview", 2000));
get("upload-cover").addEventListener("change", event => uploadImage(event.target, currentGame(), "image", "cover-preview", 1280));

get("save").addEventListener("click", () => action(async () => {
  await saveDraft();
  status("Draft saved in this browser.", "success");
}));
get("preview").addEventListener("click", event => {
  if (busy || !content) {
    event.preventDefault();
    return;
  }
  if (!dirty) return;
  event.preventDefault();
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  const url = event.currentTarget.href;
  action(async () => {
    try {
      await saveDraft();
    } catch (error) {
      tab?.close();
      throw error;
    }
    status("Draft saved in this browser.", "success");
    if (tab) tab.location.href = url;
    else location.href = url;
  });
});
window.addEventListener("beforeunload", event => {
  if (dirty) event.preventDefault();
});

get("open-publish").addEventListener("click", () => {
  get("commit-link").hidden = true;
  status("", "", "publish-status");
  publishDialog.showModal();
});
get("close-publish").addEventListener("click", () => publishDialog.close());
publishDialog.addEventListener("cancel", event => {
  if (busy) event.preventDefault();
});
publishDialog.addEventListener("close", () => {
  get("token").value = "";
});

function github() {
  return githubClient(get("repo").value, get("branch").value, get("token").value.trim());
}

get("publish-form").addEventListener("submit", event => {
  event.preventDefault();
  action(async () => {
    get("commit-link").hidden = true;
    const snapshot = snapshotForPublish();
    const client = github();
    status("Publishing to GitHub…", "", "publish-status");
    const result = await client.publish(snapshot, usedImages(snapshot), baseline);
    content = snapshot;
    baseline = JSON.stringify(snapshot);
    images = {};
    selectGame(selected);
    dirty = false;
    const link = get("commit-link");
    link.href = "https://github.com/" + client.repo + "/commit/" + result.sha;
    link.hidden = false;
    const message = result.changed ? "Published to GitHub. Pages may take a few minutes to update." : "GitHub already has these changes.";
    try {
      await saveDraft();
    } catch {
      status(message + " This browser could not refresh its local draft.", "error", "publish-status");
      return;
    }
    status(message, "success", "publish-status");
    status(message, "success");
  }, "publish-status");
});

get("load-remote").addEventListener("click", () => {
  if (!get("publish-form").reportValidity()) return;
  if (JSON.stringify(content) !== baseline && !confirm("Replace this browser’s current draft with the GitHub version?")) return;
  action(async () => {
    get("commit-link").hidden = true;
    status("Loading GitHub content…", "", "publish-status");
    const remote = await github().latest();
    content = remote.content;
    baseline = JSON.stringify(content);
    images = {};
    dirty = true;
    selectGame();
    await saveDraft();
    status("Latest GitHub content loaded into your draft.", "success", "publish-status");
    status("Latest GitHub content loaded.", "success");
  }, "publish-status");
});

try {
  const [published, draft] = await Promise.all([
    publicContent("../"),
    draftStorage("../").catch(() => null)
  ]);
  content = draft?.content || published;
  baseline = draft?.baseline || JSON.stringify(published);
  images = draft?.images || {};
  get("repo").value = draft?.repo || "";
  get("branch").value = draft?.branch || "main";
  selectGame();
  setBusy(false);
  status(draft ? "Saved draft loaded." : "Ready to edit.");
} catch (error) {
  status(error.message, "error");
}
