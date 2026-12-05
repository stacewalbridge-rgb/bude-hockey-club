# Bude Hockey Club website

Live site: https://www.budehockeyclub.co.uk/ — everything the site serves lives in `public/`.

## Updating the site (no coding)

Edit these files on GitHub (open the file, tap the pencil, change the text, commit). Changes go live within a minute or two.

| To change… | Edit this file | Notes |
|---|---|---|
| Club news stories | `public/data/news.json` | Newest first. Copy an existing post and change it. `[text](https://link)` makes a link. |
| Scrolling news bar | `public/data/news.json` | The `ticker` line on each post. |
| Our Sponsors (home page) | `public/data/sponsors.json` → `club` | Add a logo link or just a text name. |
| Match day sponsors | `public/data/sponsors.json` → `matchDays` | One line per home match day, keyed by date `YYYY-MM-DD`. |
| Training times | `public/data/training.json` | |
| Socials / fundraisers / events | `public/data/events.json` | Add an event; it disappears by itself after its date. |
| Committee and coaches | `public/data/committee.json` | Photo is optional. Upload new photos to `public/assets/` (small `.webp` or `.jpg`, about 600px wide). |

Everything else is automatic:

- **Fixtures and results** are pulled from England Hockey twice a day (`public/fixtures.json`, workflow *Update England Hockey fixtures*). Home/away, "next home game", directions and add-to-calendar are worked out from it. A game drops off the list a few hours after kick-off.
- **Instagram** posts are pulled into the news section every 3 hours (workflow *Sync club social posts*), once the secret below is set.

## Turning on the Instagram feed

1. @bude.hockey must be a Professional (Business or Creator) Instagram account.
2. At developers.facebook.com create an app and add **Instagram API with Instagram Login**.
3. In the app dashboard add the Instagram account and click **Generate token**.
4. In this repo: Settings → Secrets and variables → Actions → New secret named `INSTAGRAM_ACCESS_TOKEN`.

The sync keeps the token alive by itself. If it ever stops working, GitHub emails a failed run; generate a new token and replace the secret. Check junior photos are fine to show publicly before enabling.

## Files

- `public/index.html` – home page; other pages are in `public/*.html`
- `public/site.js` – fixtures, results, sponsorship dates
- `public/content.js` – renders the data files above
- `public/styles.css` – look and feel
- `scripts/` and `.github/workflows/` – the automatic updates
