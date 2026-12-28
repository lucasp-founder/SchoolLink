# SchoolLink website

A static site with no build step. Open it through any web server, for example:

    python3 -m http.server 8000

Then visit http://localhost:8000.

## Going live at schoollink.work

The site is set up for Cloudflare Workers static assets (`wrangler.jsonc`).

1. `schoollink.work` is active in the Cloudflare account that hosts the site. Keep two-step sign-in on for that account.
2. The contact email is in `index.html` in three places (`data-contact-email`, the note for people without JavaScript, and the privacy section) and in the `privacy/`, `terms/` and `safety/` pages. Change all of them together.
3. In the SSL/TLS settings "Always Use HTTPS" is on. In DNS settings DNSSEC is on.
4. In Cloudflare, under Workers & Pages, connect this GitHub repository with the name `schoollink`, no build command, and `npx wrangler deploy` as the deploy command. That uploads the site and connects the domain. After that, every push to the main branch goes live by itself.
5. The site went live on December 28, 2026. `privacy/index.html` and `terms/index.html` each show the date they took effect, so update it whenever those rules change.
6. `www` has a proxied `A` record pointing to `192.0.2.0` (a placeholder) and a 301 redirect rule to `https://schoollink.work`.
7. Check: `curl -I http://schoollink.work/` should answer 301 to `https://`. `curl -I https://schoollink.work/` should show the headers from `_headers` and no `set-cookie`, because the page says it has no cookies. Leave Web Analytics and Bot Fight Mode off for the same reason.
8. The domain sends no mail, and DNS says so, which makes it hard for others to send mail as it: a `TXT` record named `@` with `v=spf1 -all`, and a `TXT` record named `_dmarc` with `v=DMARC1; p=reject`. Change both first if the domain ever gets its own mailbox.
9. Let AI tools read the site: in Security > Settings, filter by Bot traffic and open the AI crawler policies. Search and Agent should be on Allow. Then check that `https://schoollink.work/robots.txt` doesn't block `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Bingbot` or `Googlebot`.
10. Add the site to Google Search Console and Bing Webmaster Tools (both free), proving ownership with a DNS record so no tag goes on the page. Submit `https://schoollink.work/sitemap.xml` in both.

`_headers` sets caching and security headers. The security policy blocks inline scripts, inline styles and anything loaded from another site, so an analytics tag or an embedded widget won't work until it is allowed there. `.assetsignore` lists the only files that get uploaded, and `404.html` is the page for a wrong address.

## Where things are

- `index.html`: every word on the page
- `classroom-aide-jobs/index.html`: the guide to local aide jobs, written so search engines and AI tools can quote it. It has facts with dates, so recheck the postings, pay and "Checked" date every few months. Styled by `css/guide.css`
- `privacy/index.html`, `terms/index.html`, `safety/index.html`: the full privacy policy, the terms, and the safety and fair hiring page, styled by `css/guide.css`. They are promises, so change the way SchoolLink works and the page together. The short privacy section in `index.html` has to agree with them
- `js/world.js`: the 3D canvas behind the whole page, and the opening where the board is built
- `js/friends.js`: the three characters. Backpack is the student, Chair is SchoolLink and the open job, Clipboard is the district
- `js/props.js`: their scenes (scoreboard, clock, planet, bus, seesaw, question mark). A scene appears wherever the page has `data-slot="its name"`
- `js/flow.js`: the background colour, blended from each section's `data-field`, and the wipe for far jumps
- `js/site.js`: the menu, the falling chairs and the six pinned steps
- `css/base.css`: colours, type and buttons; each section has its own stylesheet
- `js/classroom.js`: the 3D classroom and its day
- `js/finale.js`: the 43 chairs at the end
- `js/students.js`: the week checker, including the pay figures and their source
- `js/districts.js`: the request form
- `assets/vendor/`: three.js r160 (MIT licence). The only edit is in `RoundedBoxGeometry.js`, which imports three.js by its file name so the page needs no import map. Browsers keep these files for 30 days, so put a new version in a new folder

Without WebGL the page drops the 3D scenes. With reduced motion set, the characters hold still and nothing pins.

Nothing on the page is sent to a server. Student sign-ups go to the Google Form.
