<p align="center">
  <img src="assets/crest.png" alt="Gladiators FC crest" width="140">
</p>

# Gladiators FC Newtown

The website of Gladiators Football Club, a football academy for boys and girls aged 3 to 18 in Newtown, Kolkata.

It is a single-page static site with:

- a 3D kick-off intro built with [three.js](https://threejs.org)
- the club's age-group pathway, from U5 to U18
- training and match-day videos
- a free-trial form that opens WhatsApp with the message ready to send; the site itself stores nothing
- a map and contact details

## View it on your computer

**On a Mac:** double-click `Open Gladiators FC.command`. It starts a local server and opens the site in your browser. Keep the Terminal window open while you browse.

**From a terminal** (needs Python 3):

```bash
python3 local-server.py 5174 127.0.0.1
```

Then open <http://127.0.0.1:5174>.

Use `local-server.py` rather than Python's built-in `http.server`, which doesn't support the partial downloads Safari needs to play the videos.

## What's in the repo

| Path | Contents |
| --- | --- |
| `index.html` | The page: text, layout and styles |
| `intro.css` | Styles for the intro |
| `intro.js` | The built intro; don't edit it by hand |
| `assets/` | Images, fonts, videos and the 3D player model |
| `intro-src/` | Source for the intro, plus photo and model tools |
| `local-server.py` | Local preview server |

## Change the intro

Edit the files in `intro-src/`, then rebuild `intro.js`. You need [Node.js](https://nodejs.org):

```bash
npm install --no-save --no-package-lock three esbuild
bash intro-src/build.sh
```

The three.js version isn't pinned, so check the intro in a browser after rebuilding.

To test the intro on a device where it is skipped, add `?intro=force-all` to the address. This turns off its device and performance checks.

## Publish the site

No build step is needed. Upload these to any static web host, keeping the folder structure:

- `index.html`
- `intro.css`
- `intro.js`
- `favicon.ico`
- `assets/`

## Contact

- **Phone and WhatsApp:** 9903757262
- **Instagram:** [the_gladiators.fc](https://www.instagram.com/the_gladiators.fc)
- **Training ground:** Street No. 314, DF Block, Action Area I, Newtown, Kolkata, West Bengal 700156

© 2026 Gladiators Football Club, Newtown. All rights reserved.
