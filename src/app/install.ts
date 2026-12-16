const GH_API = "https://api.github.com";

export interface DeviceCode {
  device_code: string;
  user_code: string;
  verification_uri: string;
  interval: number;
  expires_in: number;
}

export class InstallError extends Error {}

export async function requestCode(): Promise<DeviceCode> {
  return {
    device_code: "gh-token-flow",
    user_code: "repo, workflow",
    verification_uri: "https://github.com/settings/tokens/new?scopes=repo,workflow&description=expressive-readme",
    interval: 2,
    expires_in: 900,
  };
}

let pendingTokenResolver: ((t: string) => void) | null = null;

export function submitToken(t: string) {
  if (pendingTokenResolver) {
    pendingTokenResolver(t);
    pendingTokenResolver = null;
  }
}

export async function waitForToken(_code: DeviceCode, signal: AbortSignal): Promise<string> {
  const saved = localStorage.getItem("ep:gh_token");
  if (saved) return saved;
  return new Promise((resolve, reject) => {
    pendingTokenResolver = (t: string) => {
      localStorage.setItem("ep:gh_token", t);
      resolve(t);
    };
    signal.addEventListener("abort", () => {
      pendingTokenResolver = null;
      reject(new InstallError("cancel"));
    });
  });
}

async function gh(token: string, path: string, init: RequestInit = {}) {
  const r = await fetch(`${GH_API}${path.startsWith("/") ? "" : "/"}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = r.status === 204 ? null : await r.json().catch(() => null);
  return { status: r.status, body };
}

function base64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export async function whoami(token: string) {
  const r = await gh(token, "/user");
  if (r.status !== 200 || !r.body?.login) {
    // A rejected token would otherwise be reused forever by waitForToken.
    localStorage.removeItem("ep:gh_token");
    throw new InstallError("auth");
  }
  return r.body.login as string;
}

// Organization profiles keep their files in profile/ of the <org>/.github repository.
export async function existingReadme(token: string, owner: string, name = owner, org = false, ownFile = "profile.json") {
  const dir = org ? "profile/" : "";
  const repo = await gh(token, `/repos/${owner}/${name}`);
  if (repo.status === 404) return false;
  const own = await gh(token, `/repos/${owner}/${name}/contents/${dir}${ownFile}`);
  if (own.status === 200) return false;
  const readme = await gh(token, `/repos/${owner}/${name}/contents/${dir}README.md`);
  return readme.status === 200;
}

export async function install(token: string, login: string, files: Record<string, string>, step: (n: number) => void, name = login, org = false, create = true) {
  step(0);
  const owner = encodeURIComponent(login);
  let repo = await gh(token, `/repos/${owner}/${name}`);
  if (!create && repo.status !== 200) throw new InstallError("noRepo");
  if (repo.status === 404) {
    repo = await gh(token, org ? `/orgs/${owner}/repos` : "/user/repos", {
      method: "POST",
      body: JSON.stringify({ name, private: false, auto_init: true, description: "My GitHub profile" }),
    });
    if (repo.status !== 201) throw new InstallError("repo");
  }

  step(1);
  const branch = repo.body?.default_branch || "main";

  // Get the latest commit SHA on the branch
  const branchRef = await gh(token, `/repos/${owner}/${name}/git/ref/heads/${branch}`);
  if (branchRef.status !== 200) throw new InstallError("branchRef");
  const latestCommitSha = branchRef.body?.object?.sha;

  // Get the base tree SHA from the latest commit
  const commit = await gh(token, `/repos/${owner}/${name}/git/commits/${latestCommitSha}`);
  if (commit.status !== 200) throw new InstallError("commit");
  const baseTreeSha = commit.body?.tree?.sha;

  // Create blobs for all files
  step(2);
  const blobs: Array<{ path: string; mode: string; type: string; sha: string }> = [];
  for (const [path, content] of Object.entries(files)) {
    const blob = await gh(token, `/repos/${owner}/${name}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content, encoding: "utf-8" }),
    });
    if (blob.status !== 201) throw new InstallError("blob");
    blobs.push({ path, mode: "100644", type: "blob", sha: blob.body.sha });
  }

  // Create a new tree with all files
  const tree = await gh(token, `/repos/${owner}/${name}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: baseTreeSha, tree: blobs }),
  });
  if (tree.status !== 201) throw new InstallError("tree");
  const newTreeSha = tree.body.sha;

  // Create a single commit with the new tree
  const newCommit = await gh(token, `/repos/${owner}/${name}/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message: "Added Expressive Readme",
      tree: newTreeSha,
      parents: [latestCommitSha],
    }),
  });
  if (newCommit.status !== 201) throw new InstallError("commit");
  const newCommitSha = newCommit.body.sha;

  // Update the branch reference to point to the new commit
  const updateRef = await gh(token, `/repos/${owner}/${name}/git/refs/heads/${branch}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: newCommitSha, force: false }),
  });
  if (updateRef.status !== 200) throw new InstallError("updateRef");

  step(3);
}
