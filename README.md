# Profile Archive & Account Audit Ledger

A zero-build, pure frontend web application (`HTML`, `CSS`, `ES Modules`) for browsing an immutable account audit log and inspecting archived profile media plates.

## Project Structure

```text
.
├── index.html                        # Entry document
├── public/
│   └── profile-archive/              # Archived avatars, banners, and audit plates
└── src/
    ├── data/
    │   └── profile-history.json      # Account audit revisions, snapshots, and media index
    ├── js/
    │   ├── auditEngine.js            # Filtering, formatting, and snapshot diff logic
    │   ├── main.js                   # App state, JSON loading, and event wiring
    │   └── renderers.js              # DOM rendering for ledger, contact sheet, and modals
    └── styles/
        ├── tokens.css                # Editorial archive color, type, and spacing tokens
        └── main.css                  # Layout, timeline rail, diff cards, and modal styles
```

## Running Locally

Because browsers restrict `fetch()` and ES module imports on `file://` URLs, serve the root folder with any static HTTP server:

```powershell
npx serve .
```

or with Python:

```powershell
python -m http.server 8080
```

Then open the served `http://localhost:...` URL in your browser.
