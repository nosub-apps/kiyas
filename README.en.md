# Kıyas

[Türkçe](README.md)

Kıyas compares car rental prices from Turkey's major rental companies on one page. You enter the place and dates once; Kıyas reads each company's own search results and lists them together. You book on the company's site.

It's free, has no ads and needs no account. Your searches are not stored.

## Supported companies

| Company | Status | Notes |
|---|---|---|
| Sixt | Working | Sixt's site currently has no prices for return dates after 30 Dec 2026, so those searches show "no cars". |
| Europcar | Working | "Open at the firm" takes you straight to the same search. |
| Enterprise | Working | "Open at the firm" takes you straight to the same search. |
| Hertz | Partly | Its site lists only a few offices: Istanbul, Istanbul Airport, Izmir, Çorlu, Tekirdağ. |
| Ziraat Filo | Working | 31 branches. "Open the firm's site" opens the home page. |
| WindyCar | Working | 26 branches. "Open at the firm" takes you straight to the same search. |
| Praticar | Working | 27 branches. "Open at the firm" takes you straight to the same search. |
| Green Motion | Working | 30 branches. "Open the firm's site" opens the home page. |
| Auto Home | Working | 7 branches. Shows the campaign price the site offers every visitor with one click. Add-on fees come from the first car's page; they were the same for every car class tried. |
| Zenta Mobility | Working | 2 branches in Ankara. "Open at the firm" takes you straight to the same search. |
| Pandora | Working | 28 airports. The site prices only in euros; the price is converted to lira at that day's Central Bank selling rate, and the euro price is shown on the card. |
| Garenta | Link | Its prices can't be read (its API blocks automated requests), but **Open this search at Garenta** opens Garenta's results for the same place and dates. |
| Avis | Not working | Its site blocks automated requests with a verification page; a link to its site is shown. |
| Budget | Not working | Same reason. |
| Rentgo | Not working | Same reason. |
| Everyday | Missing | No official website could be found. |

"Working" means it was tested with a real search on 23 Dec 2026. Companies change their sites, so a source can break. When that happens only that company shows "Not available right now"; the rest keep working.

## About the prices

- The amount shown is the lowest total price anyone can see on the company's site, usually including its pay-now discount. If the company also shows the undiscounted price, it appears struck through.
- Discounts that need a credit card, a membership or a promo code are not included: they're personal and need a login, so they can't be read.
- Deposit, excess, minimum driver age, years of licence, mileage limit and what is or isn't included are shown when the company's results page gives them. Otherwise you'll see "Not shown by the firm".
- Additional driver, young driver and extra cover fees are listed under **Terms** on the card for Ziraat Filo, Green Motion, Auto Home and Zenta Mobility, as a total for the rental and per day; the additional driver fee also shows at the top of the card. These firms give the fees with the car list or on the page that opens when a car is picked. Kıyas reads that page and never makes a booking.
- Sixt shows its cover packages on a separate page for each car, and Europcar and Praticar only after a car is added to the basket, so Kıyas doesn't read them. The other firms don't give these fees in their search results. Those cards say "Not shown by the firm".

## How to use it

1. In **Pick-up and return**, type a city, an airport or a branch and pick it from the list. You can pick more than one:
   - **Ankara (whole city)** searches each company's main branch in that city.
   - Stations, malls and districts such as **Ankara YHT Gar** or **İstanbul Kadıköy**: every spot where more than one company has a branch is a single choice that searches all of them, even when companies spell it differently (YHT Gar, Tren Garı, Yüksek Hızlı Tren Garı).
   - **Ankara: every branch** searches every branch of every company in the city (offered for cities with up to 25 branches).
   - Single branches, such as Enterprise **Ankara YHT Gar**.
   The car goes back to the branch you picked it up from. One search covers up to 25 branches.
2. Pick the pick-up and return date and time. If you like, add the **Driver's age** and how long the licence has been held; cars you can't rent are hidden.
3. Press **Get prices**. Each branch's cars are added as soon as they arrive.
4. Narrow the list under **Filter and sort** by gear, highest total price, highest deposit, daily mileage, car class, fuel, company and branch. A car whose company doesn't state a value isn't hidden by that filter; its card says "Not shown by the firm".
5. Press **Open at the firm** on the car you like. For Sixt, Hertz, Ziraat Filo, Green Motion, Auto Home and Pandora the button reads **Open the firm's site** and opens the company's home page, where you'll need to search once more.

Change the language and theme at the top right. Your choice is saved only in your browser.

## Privacy

- No cookies, analytics or tracking. Your language and theme choice is kept in your browser's local storage.
- When you search, your browser sends only the place and dates to the price server (Cloudflare Workers). The server doesn't store them anywhere.
- The price server contacts `www.sixt.com.tr`, `www.europcar.com.tr`, `www.enterprise.com.tr`, `www.hertz.com.tr`, `api.ziraatfilo.com.tr`, `www.windycar.com.tr`, `apigw.praticar.com`, `greenmotion.com.tr`, `booking.greenmotion.com.tr`, `www.autohome.com.tr`, `www.zentamobility.com` and `www.pandorarentacar.com`, plus `www.tcmb.gov.tr` for the euro rate used for Pandora. The companies see a search coming from a Cloudflare server, not your IP address or browser details.
- Car photos load straight from the companies' servers: `www.sixt.com.tr`, `rentocloud.ams3.digitaloceanspaces.com` (Europcar), `website-car-images.enterprise.com.tr` `static.hertz.com.tr`, `cdn.ziraatfilo.com.tr`, `www.windycar.com.tr`, `s3.garenta.com.tr` (Praticar), `gmvrl.fusemetrix.com` (Green Motion), `cdn.garajlar.com` (Auto Home), `www.zentamobility.com` and `www.pandorarentacar.com`. Those servers see your IP address; this site's address isn't sent.
- **Open at the firm** takes you to the company's own site; from there its privacy terms apply.
- The server only answers requests from this site's address. That doesn't fully stop non-browser tools from calling it; it keeps other websites from using it.

## Assumptions

- "Whole city" searches each company's main branch in that city. Another branch may be priced differently; every card names its branch.
- Garenta's branch list was taken from its site on 20 Dec 2026 (`data/snapshots/garenta-branches.json`); a newly opened Garenta branch has to be added by hand.
- One-way rentals aren't supported yet.
- Times are Turkey time.

## Building from source

You need Node.js 22.

```bash
npm ci
npm run check
```

To run the price server and the site locally, use two terminals:

```bash
npm run worker:dev
```

```bash
npm run dev
```

The site opens at `http://localhost:5173`. To refresh the branch list from the companies' sites:

```bash
npm run locations:update
```

### Deploying

Every commit on `main` runs the **Deploy** workflow, which uploads the price server to Cloudflare Workers and the site to GitHub Pages. It needs:

- Repository secrets `CLOUDFLARE_API_TOKEN` (a token made from the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`. Without them the server step is skipped with a warning.
- Settings → Pages → Source: **GitHub Actions**.
- Optional repository variable `KIYAS_API_URL`, if the server address can't be detected or you want a different one.
- If the site is served from another address, add it to `ALLOWED_ORIGINS` in `wrangler.toml`.

## Licence

[GPLv3](LICENSE). Kıyas isn't affiliated with any of these companies; their names are shown only to say whose price it is.
