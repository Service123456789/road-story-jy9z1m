Everywhere Mom aka Nana Found Us - static site (no build step needed to host; upload this whole folder).
- Text constants: config.js (TITLE, SUBTITLE, EYEBROW, FOOTER). index.html <title>/og tags are static copies:
  edit them too, or run  /workspace/mom-photo-site/.venv/bin/python /workspace/mom-photo-site/site_build/build_site.py
  after editing site_build/config.json (set "siteUrl" there once hosted so og:image is an absolute URL).
- Stops/notes: site_build/stops_def.py (then rerun build_images.py + build_site.py). data.js is generated.
- Needs internet only for Leaflet (unpkg CDN) and OpenStreetMap map tiles; no API calls.
- Test locally:  cd site && python3 -m http.server 8765
- Privacy: index.html has <meta name="robots" content="noindex, nofollow"> and robots.txt disallows all crawlers.
- Stops can have several visits (site_build/stops_def.py "visits"); thumbnails are grouped under visit headings.
- No pin fan-out: each pin sits at its true coordinates.
