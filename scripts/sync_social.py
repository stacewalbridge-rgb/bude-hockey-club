import os, json, re, sys, urllib.request, urllib.error, datetime, pathlib
from urllib.parse import urlencode

ROOT = pathlib.Path("public")
OUT = ROOT / "social-posts.json"
IG_FIELDS = "id,caption,timestamp,permalink,media_url,thumbnail_url,media_type"


def get(url, token=None):
    headers = {"Authorization": "Bearer " + token} if token else {}
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        # Print Meta's own error message (never the URL, which can contain a token).
        try:
            detail = json.load(e)
        except Exception:
            detail = {}
        sys.exit("Meta API error %s: %s" % (e.code, (detail.get("error") or {}).get("message", e.reason)))


def classify(s):
    s = s.lower()
    if re.search(r"\b(u8|under 8|u10|under 10|u12|under 12|u14|under 14|junior|festival)\b", s): return "Juniors"
    if re.search(r"ladies.{0,12}(1st|first|m1|1s)", s): return "Ladies 1st Team"
    if re.search(r"ladies.{0,15}(dev|development)", s): return "Ladies Development"
    if re.search(r"men.{0,12}(2nd|second|m2|2s)", s): return "Mens 2nd Team"
    if re.search(r"men.{0,12}(1st|first|m1|1s)", s): return "Mens 1st Team"
    if re.search(r"fixture|result|match|goal|league", s): return "Match reports"
    return "Club news"


def iso(ts):
    # Meta returns "2026-12-05T10:00:00+0000"; Safari's Date() needs "+00:00".
    return re.sub(r"([+-]\d{2})(\d{2})$", r"\1:\2", ts or "")


def post(item, source):
    msg = item.get("message") or item.get("caption") or ""
    if item.get("media_type") == "VIDEO":
        # media_url is the video file itself; show the cover frame instead.
        media = item.get("thumbnail_url")
    else:
        media = item.get("full_picture") or item.get("media_url") or item.get("thumbnail_url")
    link = item.get("permalink_url") or item.get("permalink") or ""
    if not msg.strip() and not media:
        return None
    return dict(
        id=source + ":" + str(item["id"]), source=source, text=msg[:8000],
        date=iso(item.get("created_time") or item.get("timestamp")),
        category=classify(msg), url=link, image=media,
    )


existing = []
if OUT.exists():
    try:
        existing = json.loads(OUT.read_text()).get("posts", [])
    except Exception:
        pass
posts = {p["id"]: p for p in existing}

fb = os.getenv("FACEBOOK_PAGE_TOKEN")
page = os.getenv("FACEBOOK_PAGE_ID")
ig_token = os.getenv("INSTAGRAM_ACCESS_TOKEN")
ig_id = os.getenv("INSTAGRAM_USER_ID")
configured = False

if fb and page:
    configured = True
    u = "https://graph.facebook.com/v24.0/" + page + "/posts?" + urlencode(
        {"fields": "id,message,created_time,permalink_url,full_picture", "limit": 30})
    for item in get(u, fb).get("data", []):
        p = post(item, "facebook")
        if p:
            posts[p["id"]] = p

if ig_token and ig_id:
    # Instagram account linked to a Facebook Page (Facebook Login route).
    configured = True
    u = "https://graph.facebook.com/v24.0/" + ig_id + "/media?" + urlencode({"fields": IG_FIELDS, "limit": 30})
    for item in get(u, ig_token).get("data", []):
        p = post(item, "instagram")
        if p:
            posts[p["id"]] = p
elif ig_token:
    # Instagram-only route (no Facebook Page needed): long-lived token generated in
    # the Meta app dashboard for the club's own Instagram professional account.
    configured = True
    # Keep the 60-day token alive. Only works once the token is 24h old, so a
    # failure here is not an error.
    try:
        get("https://graph.instagram.com/refresh_access_token?" + urlencode(
            {"grant_type": "ig_refresh_token", "access_token": ig_token}))
    except SystemExit:
        pass
    u = "https://graph.instagram.com/v24.0/me/media?" + urlencode(
        {"fields": IG_FIELDS, "limit": 30, "access_token": ig_token})
    for item in get(u).get("data", []):
        p = post(item, "instagram")
        if p:
            posts[p["id"]] = p

if not configured:
    print("No Meta credentials configured; leaving existing feed unchanged.")
else:
    ordered = sorted(posts.values(), key=lambda p: p["date"], reverse=True)[:100]
    OUT.write_text(json.dumps(
        {"updated": datetime.datetime.now(datetime.timezone.utc).isoformat(), "posts": ordered},
        ensure_ascii=False, indent=2) + "\n")
    print("Saved", len(ordered), "social posts")
