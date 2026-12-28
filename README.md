# SchoolLink website

A static site with no build step. Open it through any web server, for example:

    python3 -m http.server 8000

Then visit http://localhost:8000.

## Going live at schoollink.work

The site is set up for Cloudflare Workers static assets (`wrangler.jsonc`).

1. Buy `schoollink.work` in the Cloudflare account that will host the site, and wait until it shows as active. Turn on two-step sign-in for that account.
2. Contact email: apply the change that puts it in `index.html` (`data-contact-email`, the note for people without JavaScript, and the privacy section). It is kept out of this public code until the site opens.
3. In the SSL/TLS settings turn on "Always Use HTTPS". In DNS settings turn on DNSSEC.
4. In `index.html`, change "These rules take effect the day the site opens" to "These rules took effect on" and the date.
5. From this folder run `npx wrangler deploy`, signed in to that account. This uploads the site and connects the domain.
6. For `www`: add a proxied `A` record named `www` pointing to `192.0.2.0`, and a redirect rule from `http*://www.schoollink.work/*` to `https://schoollink.work/${2}` (301, keep the query string).
7. Check: `curl -I http://schoollink.work/` should answer 301 to `https://`. `curl -I https://schoollink.work/` should show the headers from `_headers` and no `set-cookie`, because the page says it has no cookies. Leave Web Analytics and Bot Fight Mode off for the same reason.
8. The domain sends and receives no mail, so say so in DNS, which makes it hard for others to send mail as it: a `TXT` record named `@` with `v=spf1 -all`, and a `TXT` record named `_dmarc` with `v=DMARC1; p=reject`. Change both first if the domain ever gets its own mailbox.
9. Let AI tools read the site: in Security > Settings, filter by Bot traffic and open the AI crawler policies. Search and Agent should be on Allow. Then check that `https://schoollink.work/robots.txt` doesn't block `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Bingbot` or `Googlebot`.
10. Add the site to Google Search Console and Bing Webmaster Tools (both free), proving ownership with a DNS record so no tag goes on the page. Submit `https://schoollink.work/sitemap.xml` in both.

`_headers` sets caching and security headers. The security policy blocks inline scripts, inline styles and anything loaded from another site, so an analytics tag or an embedded widget won't work until it is allowed there. `.assetsignore` lists the only files that get uploaded, and `404.html` is the page for a wrong address.

## Where things are

- `index.html`: every word on the page
- `classroom-aide-jobs/index.html`: the guide to local aide jobs, written so search engines and AI tools can quote it. It has facts with dates, so recheck the postings, pay and "Checked" date every few months. Styled by `css/guide.css`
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
