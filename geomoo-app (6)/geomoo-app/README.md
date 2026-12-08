# Geomoo — Smart Cattle Tracking & Health Monitoring

Geomoo is an installable Progressive Web App (PWA) and full-stack livestock telemetry platform built with **Python 3**, **JavaScript / TypeScript**, and **HTML5**.

## Open Immediately After Downloading (`geomoo-app.zip`)
Unzip `geomoo-app.zip` and open directly with **Python 3** (no Node.js build step required):
- **Windows**: Double-click `Start-Geomoo.bat`
- **macOS / Linux**: Double-click `Start-Geomoo.command` (or run `python3 python/geomoo_engine.py --standalone --port 3000`)

This launches the local Python telemetry server + SQLite database and automatically opens Geomoo at `http://127.0.0.1:3000`.

## Install as Desktop / Mobile App (PWA)
Open Geomoo in Chrome, Edge, or Safari and click **Install App** in the top Install Bar (or **Share -> Add to Home Screen** on iOS). Once installed, Geomoo opens in its own standalone window and continues working offline with cached herd telemetry.

## Build & Publish with Node / Docker
```bash
npm install
npm run build
npm start
```
Or via Docker:
```bash
docker build -t geomoo .
docker run -p 3000:3000 geomoo
```
