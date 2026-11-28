import { CONTENT_PATH } from "../content.js";

export function githubClient(repository, branch, token) {
  const repo = repository.trim();
  const ref = branch.trim();
  if (!/^[a-z\d-]+\/[a-z\d._-]+$/i.test(repo) || /\/(?:\.|\.\.)$/.test(repo)) {
    throw new Error("Enter a repository in owner/repository format.");
  }
  if (!/^[a-z\d_][a-z\d._/-]*$/i.test(ref) || ref.includes("..") ||
      ref.split("/").some(part => !part || part.startsWith(".") || part.endsWith(".lock"))) {
    throw new Error("Enter a valid branch name, such as main.");
  }
  const branchPath = ref.split("/").map(encodeURIComponent).join("/");
  const origin = "https://api.github.com/repos/" + repo;

  async function request(path, { method = "GET", body, raw = false } = {}) {
    const response = await fetch(origin + path, {
      method,
      redirect: "error",
      headers: {
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        Authorization: "Bearer " + token,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (response.ok) return response.json();
    if (response.status === 401) throw new Error("GitHub rejected the token. Check that it is valid.");
    if (response.status === 403) throw new Error("GitHub denied access. Check the token’s repository access and Contents permissions, and any branch rules.");
    if (response.status === 404) throw new Error("GitHub couldn’t find that repository, branch, or site content. Check the repository, branch, token access, and that the starter files are in the branch root.");
    if (response.status === 409 || response.status === 422) throw new Error("GitHub couldn’t update the branch. Check branch rules or load its latest content if it changed while you were publishing.");
    throw new Error("GitHub returned an error (" + response.status + "). Please try again.");
  }

  async function latest() {
    const head = await request("/git/ref/heads/" + branchPath);
    const sha = head.object.sha;
    const content = await request("/contents/" + CONTENT_PATH + "?ref=" + sha, { raw: true });
    return { sha, content };
  }

  async function publish(content, images, baseline) {
    const head = await latest();
    const current = JSON.stringify(head.content);
    const next = JSON.stringify(content);
    if (current === next) return { sha: head.sha, changed: false };
    if (current !== baseline) {
      throw new Error("The GitHub content changed since you opened this draft. Keep a copy of your changes and use Load from GitHub to start from the latest version.");
    }
    const parent = await request("/git/commits/" + head.sha);
    const tree = [{ path: CONTENT_PATH, mode: "100644", type: "blob", content: JSON.stringify(content, null, 2) + "\n" }];
    for (const [path, image] of Object.entries(images)) {
      const blob = await request("/git/blobs", {
        method: "POST", body: { content: image.split(",")[1], encoding: "base64" }
      });
      tree.push({ path, mode: "100644", type: "blob", sha: blob.sha });
    }
    const nextTree = await request("/git/trees", { method: "POST", body: { base_tree: parent.tree.sha, tree } });
    const commit = await request("/git/commits", {
      method: "POST", body: { message: "Update Millennium Gaming site content", tree: nextTree.sha, parents: [head.sha] }
    });
    await request("/git/refs/heads/" + branchPath, { method: "PATCH", body: { sha: commit.sha, force: false } });
    return { sha: commit.sha, changed: true };
  }

  return { repo, branch: ref, latest, publish };
}
