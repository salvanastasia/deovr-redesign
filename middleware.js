const COOKIE = "deovr_gate";

export const config = {
  matcher: "/:path*",
};

export default async function middleware(request) {
  const password = process.env.APP_PASSWORD;
  if (!password) return;

  const url = new URL(request.url);
  const expected = await token(password);
  const given = readCookie(request.headers.get("cookie"), COOKIE);
  if (given && (await same(given, expected))) return;

  if (request.method === "POST") {
    const body = await request.formData();
    const attempt = String(body.get("password") ?? "");
    const next = safeNext(body.get("next"));
    if (await same(attempt, password)) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: next,
          "Set-Cookie": `${COOKIE}=${expected}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=1209600`,
          "Cache-Control": "no-store",
        },
      });
    }
    return page(next, true);
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return page(safeNext(url.pathname + url.search), false);
}

async function token(password) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("deovr-gate"));
  return [...new Uint8Array(sig)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function same(a, b) {
  const [left, right] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

function digest(value) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)).then((buf) => new Uint8Array(buf));
}

function readCookie(header, name) {
  if (!header) return "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

function safeNext(value) {
  const next = String(value ?? "/");
  if (!next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

function page(next, wrong) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#070708" />
  <meta name="robots" content="noindex" />
  <title>DEOVR</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    html, body { margin: 0; height: 100%; background: #070708; color: #f2f1ec; }
    body {
      min-height: 100%;
      display: grid;
      place-items: center;
      font-family: "Inter Tight", "Helvetica Neue", Helvetica, Arial, sans-serif;
    }
    form { width: min(280px, calc(100% - 48px)); }
    input {
      width: 100%;
      height: 44px;
      border: 0;
      border-bottom: 1px solid rgba(242, 241, 236, 0.32);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 16px;
      text-align: center;
      letter-spacing: -0.011em;
      border-radius: 0;
    }
    input:focus { outline: none; border-bottom-color: ${wrong ? "#ff2a1f" : "#f2f1ec"}; }
  </style>
</head>
<body>
  <form method="post" action="/">
    <input type="hidden" name="next" value="${escapeAttr(next)}" />
    <input type="password" name="password" autocomplete="current-password" autofocus required aria-label="Password" />
  </form>
</body>
</html>`;
  return new Response(html, {
    status: wrong ? 401 : 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function escapeAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
