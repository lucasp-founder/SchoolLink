# SchoolLink website

A static site with no build step, plus one small server function that emails the district form. Open it through any web server, for example:

    python3 -m http.server 8000

Then visit http://localhost:8000.

## Going live at schoollink.work

The site is set up for Cloudflare Workers static assets (`wrangler.jsonc`).

1. `schoollink.work` is active in the Cloudflare account that hosts the site. Keep two-step sign-in on for that account.
2. The contact email is in the footer of `index.html`, in `districts/index.html` (three places), in the `privacy/`, `terms/` and `safety/` pages, and in `worker/index.js` and `wrangler.jsonc` for the form. A new address for the form must first be verified in Cloudflare under Email Service. Change all of them together.
3. In the SSL/TLS settings "Always Use HTTPS" is on. In DNS settings DNSSEC is on.
4. In Cloudflare, under Workers & Pages, connect this GitHub repository with the name `schoollink`, no build command, and `npx wrangler deploy` as the deploy command. That uploads the site and connects the domain. After that, every push to the main branch goes live by itself.
5. The site went live on December 28, 2026. `privacy/index.html` and `terms/index.html` each show the date they took effect, so update it whenever those rules change.
6. `www` has a proxied `A` record pointing to `192.0.2.0` (a placeholder) and a 301 redirect rule to `https://schoollink.work`.
7. Check: `curl -I http://schoollink.work/` should answer 301 to `https://`. `curl -I https://schoollink.work/` should show the headers from `_headers` and no `set-cookie`, because the page says it has no cookies. Leave Web Analytics and Bot Fight Mode off for the same reason.
8. The only mail the domain sends is the district form, from `form@schoollink.work`, through Cloudflare Email Sending. That uses the `cf-bounce` records and is signed with DKIM. DNS makes it hard for anyone else to send mail as the domain: a `TXT` record named `@` with `v=spf1 -all`, and a `TXT` record named `_dmarc` with `v=DMARC1; p=reject`. The domain has no mailbox. Change these first if it ever gets one.
9. Let AI tools read the site: in Security > Settings, filter by Bot traffic and open the AI crawler policies. Search and Agent should be on Allow. Then check that `https://schoollink.work/robots.txt` doesn't block `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Bingbot` or `Googlebot`.
10. Add the site to Google Search Console and Bing Webmaster Tools (both free), proving ownership with a DNS record so no tag goes on the page. Submit `https://schoollink.work/sitemap.xml` in both.

`_headers` sets caching and security headers. The security policy blocks inline scripts, inline styles and anything loaded from another site, so an analytics tag or an embedded widget won't work until it is allowed there. `.assetsignore` lists the only files that get uploaded, and `404.html` is the page for a wrong address.

## Where things are

- `index.html`: the home page, for students, with a short section for districts
- `districts/index.html`: the page for districts, with the prices, comparison, form and sample candidate. If a price changes, change it here and in the district section of `index.html`
- `worker/index.js`: receives the district form and emails it. It keeps nothing. Test it with `npx wrangler dev`
- `css/hire.css`: the district opening with the bus, used on both pages
- `classroom-aide-jobs/index.html`: the guide to local aide jobs, written so search engines and AI tools can quote it. It has facts with dates, so recheck the postings, pay and "Checked" date every few months. Styled by `css/guide.css`
- Student guides: the marketing agent (the `survival-agent` repository) publishes them at https://survival-agent-pssy.onrender.com/blog. The site links to that list, not to single guides, so new ones need no change here. If the address changes, change it in `index.html` (two places), `classroom-aide-jobs/index.html` and `privacy/index.html`
- `privacy/index.html`, `terms/index.html`, `safety/index.html`: the full privacy policy, the terms, and the safety and fair hiring page, styled by `css/guide.css`. They are promises, so change the way SchoolLink works and the page together. The privacy answers in `index.html` and the note by the district form have to agree with them
- `js/world.js`: the 3D canvas behind the whole page, and the opening where the board is built
- `js/friends.js`: the three characters. Backpack is the student, Chair is SchoolLink and the open job, Clipboard is the district
- `js/props.js`: their scenes (clock, planet, bus, seesaw, question mark). A scene appears wherever the page has `data-slot="its name"`
- `js/flow.js`: the background colour, blended from each section's `data-field`, and the wipe for far jumps
- `js/site.js`: the menu and the six pinned steps
- `css/base.css`: colours, type and buttons; each section has its own stylesheet
- `js/classroom.js`: the 3D classroom and its day
- `js/finale.js`: the 43 chairs at the end
- `js/students.js`: the week checker, including the pay figures and their source
- `js/districts.js`: the request form. If sending fails, it offers the message to copy or email
- `assets/vendor/`: three.js r160 (MIT licence). The only edit is in `RoundedBoxGeometry.js`, which imports three.js by its file name so the page needs no import map. Browsers keep these files for 30 days, so put a new version in a new folder

Without WebGL the page drops the 3D scenes. With reduced motion set, the characters hold still and nothing pins.

The district form is the only thing the site sends anywhere. Student sign-ups go to the Google Form, or to the guides site’s own form for people who sign up there.
