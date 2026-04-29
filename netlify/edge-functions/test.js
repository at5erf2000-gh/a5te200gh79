const u = Netlify.env.get("T2V") || "";
const baseUrl = u.replace(/\/$/, "");

export default async function handler(req) {
  if (!baseUrl) return new Response("Config missing", {status: 500});

  try {
    const parsedUrl = new URL(req.url);
    const targetUrl = baseUrl + parsedUrl.pathname + parsedUrl.search;

    const outHeaders = new Headers();
    let forwarded = null;

    Array.from(req.headers.entries()).forEach(([key, val]) => {
      const lowerKey = key.toLowerCase();
      if (["host","connection","keep-alive","proxy-authenticate","proxy-authorization","te","trailer","transfer-encoding","upgrade","forwarded","x-forwarded-host","x-forwarded-proto","x-forwarded-port"].includes(lowerKey) ||
          lowerKey.startsWith("x-nf-") || lowerKey.startsWith("x-netlify-")) return;
      if (lowerKey === "x-real-ip") forwarded = val;
      else if (lowerKey === "x-forwarded-for" && !forwarded) forwarded = val;
      else outHeaders.set(key, val);
    });

    if (forwarded) outHeaders.set("x-forwarded-for", forwarded);

    const fetchOpts = { method: req.method, headers: outHeaders, redirect: "manual" };
    if (req.method !== "GET" && req.method !== "HEAD") fetchOpts.body = req.body;

    const upstreamResp = await fetch(targetUrl, fetchOpts);

    const responseHeaders = new Headers();
    for (const [k, v] of upstreamResp.headers) {
      if (k.toLowerCase() !== "transfer-encoding") responseHeaders.set(k, v);
    }

    return new Response(upstreamResp.body, { status: upstreamResp.status, headers: responseHeaders });
  } catch (err) {
    return new Response("Failed to process", { status: 502 });
  }
}