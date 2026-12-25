// The page of one plan: /in/<token>, and its poster under the same name with .jpg. The rest of the site is plain files.
const SERVER = "https://zoitztdnreninyyyrrhm.supabase.co";
// Public by design, the same one as in the app.
const KEY = "sb_publishable_IK9x4Pw8vjgtQ_YQ05Eo1w_ZcAiNMcL";
const IDEAS = {"dinner": "Cook dinner together", "party": "Come to my party", "study": "Study side by side", "run": "Easy run", "coffee": "Coffee and a walk", "language": "Practise Dutch", "games": "Board games", "museum": "See some art", "film": "Film night"};

const ask = (path, body) => fetch(SERVER + path, { method: body ? "POST" : "GET", headers: { apikey: KEY, "Content-Type": "application/json" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(4000) });
const about = token => ask("/rest/v1/rpc/sc_plan_card", { p_token: token }).then(r => r.ok ? r.json() : null).catch(() => null);
const safe = words => String(words).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const when = card => {
  const say = o => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", ...o }).format(new Date(card.starts * 1000));
  return (card.isWeekly ? "Every " + say({ weekday: "long" }) : say({ weekday: "short", day: "numeric", month: "short" })) + ", " + say({ hour: "2-digit", minute: "2-digit" });
};

export function dressed(page, card, address) {
  const name = safe(card.name || IDEAS[card.idea] || "Are you in?"), line = safe(when(card));
  const put = (from, to) => { page = page.replace(from, () => to); };
  put(/<title>.*?<\/title>/, `<title>${name} · Student Compass</title>`);
  put(/(?<=property="og:title" content=")[^"]*/, name);
  put(/(?<=property="og:description" content=")[^"]*/, line);
  put(/(?<=property="og:url" content=")[^"]*/, address);
  put(/<h1>.*?<\/h1>/, `<h1>${name}</h1>`);
  put(/(<\/h1>)<p>.*?<\/p>/, `</h1><p>${line}</p>`);
  if (card.poster) {
    const image = `${address}.jpg?v=${Number(card.poster)}`;
    put('<meta name="twitter:card" content="summary">', `<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`);
    put(/(<div class="mid">)<img [^>]*>/, `<div class="mid"><img class="photo" src="${image}" width="1200" height="630" alt="">`);
  }
  return page;
}

export async function onRequestGet({ request, params, env, next }) {
  const { origin } = new URL(request.url), [, token, isPoster] = /^([A-Za-z0-9]{10})(\.jpg)?$/.exec(params.token) || [];
  if (!token) return next();
  if (isPoster) {
    // Only while the plan is on.
    const version = (await about(token))?.poster, found = version && await ask(`/storage/v1/object/public/sc-posters/${token}.jpg?v=${Number(version)}`).catch(() => null);
    if (!found?.ok) return new Response(null, { status: 404 });
    return new Response(found.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
  }
  const page = await env.ASSETS.fetch(new URL("/in/", origin));
  if (!page.ok) return page;
  // Without an answer it is the page that fits every plan.
  const card = await about(token);
  const html = (await page.text()).replace('"studentcompass://in/"', `"studentcompass://in/${token}"`);
  return new Response(card ? dressed(html, card, `${origin}/in/${token}`) : html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60", "Referrer-Policy": "no-referrer" } });
}
export const onRequestHead = onRequestGet;
