# SchoolLink website

A static site with no build step. Open it through any web server, for example:

    python3 -m http.server 8000

Then visit http://localhost:8000.

## Before launch

- Put the SchoolLink email address in `data-contact-email` at the top of `index.html`. Until then the district form only lets people copy their message.
- Make the `og:image` link in `index.html` a full `https://` address once there is a domain.

## Where things are

- `index.html`: every word on the page
- `css/base.css`: colours, type and buttons; each section has its own stylesheet
- `js/classroom.js`: the 3D classroom and its day
- `js/finale.js`: the 43 chairs at the end
- `js/students.js`: the week checker, including the pay figures and their source
- `js/districts.js`: the request form
- `assets/vendor/`: three.js r160 (MIT licence)

Nothing on the page is sent to a server. Student sign-ups go to the Google Form.
