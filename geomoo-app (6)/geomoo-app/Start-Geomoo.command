#!/usr/bin/env bash
cd "$(dirname "$0")"
echo "Starting Geomoo Smart Cattle Tracking..."
python3 python/geomoo_engine.py --standalone --port 3000
