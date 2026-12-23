# Stephen Miller resume site

Plain HTML, CSS, and JavaScript. No build step; everything it needs is in this folder.

## Files

- `index.html` – all content
- `css/site.css` – all styles
- `js/site.js` – menu, current-section marker, image viewer, before-and-after picture
- `js/laptop.js` – the 3D laptop in the opening scene. With `prefers-reduced-motion`, or without WebGL, a still picture shows instead
- `js/screen.js` – what plays on the laptop screen: the notification, chat and ticket loop. Edit its text here
- `js/triage-demo.js` – the Teams Triage Bot demo. Word groups and made-up tickets are at the top of the file
- `js/aggro-demo.js` – the Aggro Meter driving demo. Scoring follows the mod's code
- `js/vendor/three.min.js` – three.js, trimmed to the parts used here (MIT, license beside it)
- `fonts/archivo.woff2` – the Archivo typeface (SIL Open Font License, beside it)
- `assets/Stephen-Miller-Resume.pdf` – the resume download
- `assets/share-card.png` – preview image shown when the site link is shared
- `resume-print/resume.html` – print-styled resume used to make the PDF. Open it in a browser, press Ctrl+P, choose **Save as PDF** with headers and footers off, and save over `assets/Stephen-Miller-Resume.pdf`. Keep its text in sync with `index.html`.

## Preview locally

The 3D scenes are JavaScript modules, which browsers block when a file is opened directly. Start a small local server in this folder instead, then visit http://localhost:8000:

```bash
python -m http.server 8000
```

## Publish with GitHub Pages

1. Create a public repository named `<username>.github.io` (your GitHub username).
2. Upload or push these files to the `main` branch, with `index.html` at the repository root.
3. In the repository, go to **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then Save.
4. After a minute or two the site is live at `https://<username>.github.io/`.

## Update content through Git

```bash
git add .
git commit -m "Update resume content"
git push
```

Edit text in `index.html`, and make the same change in `resume-print/resume.html`. Replace `assets/Stephen-Miller-Resume.pdf` with a new file of the same name to update the download.
