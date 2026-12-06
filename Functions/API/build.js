// POST /api/build?rust=1   body = project .zip   header x-access-code
export async function onRequestPost({ request, env }) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  if (!env.ACCESS_CODE || request.headers.get("x-access-code") !== env.ACCESS_CODE) return json({ error: "Wrong access code" }, 401);

  const repo = env.GITHUB_REPO;
  const gh = (url, init = {}) => fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "apk-web-builder",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.headers || {}),
    },
  });

  const rust = new URL(request.url).searchParams.get("rust") === "1";
  const zip = await request.arrayBuffer();
  if (zip.byteLength < 100) return json({ error: "Empty upload" }, 400);

  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const branch = env.GITHUB_BRANCH || "main";

  const rel = await gh(`https://api.github.com/repos/${repo}/releases`, {
    method: "POST",
    body: JSON.stringify({ tag_name: `build-${id}`, name: `Build ${id}`, target_commitish: branch, prerelease: true, body: "APK build" }),
  });
  if (!rel.ok) return json({ error: "Create release failed: " + (await rel.text()) }, 502);
  const release = await rel.json();

  const up = await gh(release.upload_url.replace(/\{.*\}$/, "") + "?name=project.zip", {
    method: "POST",
    headers: { "Content-Type": "application/zip" },
    body: zip,
  });
  if (!up.ok) return json({ error: "Upload failed: " + (await up.text()) }, 502);

  const run = await gh(`https://api.github.com/repos/${repo}/actions/workflows/main.yml/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: branch, inputs: { id, with_rust: rust ? "true" : "false" } }),
  });
  if (run.status !== 204) return json({ error: "Start build failed: " + (await run.text()) }, 502);

  return json({ id });
                                                                                                }
