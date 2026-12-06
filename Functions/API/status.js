// GET /api/status?id=<id>
export async function onRequestGet({ request, env }) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[a-f0-9]{12}$/.test(id)) return json({ error: "Bad id" }, 400);

  const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/main.yml/runs?event=workflow_dispatch&per_page=30`, {
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "apk-web-builder" },
  });
  if (!r.ok) return json({ error: "GitHub error " + r.status }, 502);
  const run = (await r.json()).workflow_runs.find((x) => x.display_title === `Build ${id}`);
  if (!run) return json({ state: "queued" });
  if (run.status !== "completed") return json({ state: "building", run_url: run.html_url });
  return json({ state: run.conclusion === "success" ? "done" : "failed", run_url: run.html_url });
}
