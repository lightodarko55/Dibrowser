// GET /api/download?id=<id>  -> redirects to the APK
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[a-f0-9]{12}$/.test(id)) return new Response("Bad id", { status: 400 });
  const h = { Authorization: `Bearer ${env.GITHUB_TOKEN}`, "User-Agent": "apk-web-builder" };

  const rel = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/releases/tags/build-${id}`, { headers: { ...h, Accept: "application/vnd.github+json" } });
  if (!rel.ok) return new Response("Build not found", { status: 404 });
  const asset = (await rel.json()).assets.find((a) => a.name === "app-debug.apk");
  if (!asset) return new Response("APK not ready", { status: 404 });

  const f = await fetch(asset.url, { headers: { ...h, Accept: "application/octet-stream" }, redirect: "manual" });
  const loc = f.headers.get("location");
  if (loc) return Response.redirect(loc, 302);
  return new Response(f.body, { headers: { "content-type": "application/vnd.android.package-archive", "content-disposition": `attachment; filename="app-${id}.apk"` } });
}
