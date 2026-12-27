# SchoolLink website

A static site with no build step. Open it through any web server, for example:

    python3 -m http.server 8000

Then visit http://localhost:8000.

## Going live

The site is set up for Cloudflare Workers static assets (`wrangler.jsonc`). The web address, `robots.txt`, the sitemap and the full `https://` preview links are added once there is a domain.

Still to decide: the contact email. Put it in `data-contact-email` at the top of `index.html`. Until then the district form only lets people copy their message.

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
