#!/usr/bin/env python3
"""
Geomoo Python Telemetry, Geofencing & Herd Health Engine.
Provides SQLite persistence, ray-casting geofence verification, Haversine
distance math, bovine physiological anomaly scoring, and an HTTP JSON API.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import mimetypes
import os
import random
import sqlite3
import sys
import threading
import webbrowser
import zipfile
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import urlparse

APP_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_DEFAULT_DB_DIR = os.path.dirname(os.path.abspath(__file__))
if os.environ.get("VERCEL") or not os.access(_DEFAULT_DB_DIR, os.W_OK):
    DB_PATH = "/tmp/geomoo.db"
else:
    DB_PATH = os.path.join(_DEFAULT_DB_DIR, "geomoo.db")
DB_LOCK = threading.Lock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance in meters between two WGS84 coordinates."""
    r = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(r * c, 1)


def is_point_in_polygon(lat: float, lng: float, polygon: list[list[float]]) -> bool:
    """Ray-casting point-in-polygon check for [lat, lng] boundary vertices."""
    inside = False
    n = len(polygon)
    if n < 3:
        return True
    j = n - 1
    for i in range(n):
        yi, xi = polygon[i][0], polygon[i][1]
        yj, xj = polygon[j][0], polygon[j][1]
        intersect = ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) if (yj - yi) != 0 else 1e-12) + xi
        )
        if intersect:
            inside = not inside
        j = i
    return inside


def polygon_centroid(polygon: list[list[float]]) -> tuple[float, float]:
    if not polygon:
        return (-20.1470, 28.5760)
    lat_sum = sum(p[0] for p in polygon)
    lng_sum = sum(p[1] for p in polygon)
    return (round(lat_sum / len(polygon), 6), round(lng_sum / len(polygon), 6))


def distance_to_polygon_meters(
    lat: float, lng: float, polygon: list[list[float]]
) -> float:
    """Approximate minimum distance from an outside point to polygon edges."""
    if is_point_in_polygon(lat, lng, polygon):
        return 0.0
    min_dist = float("inf")
    n = len(polygon)
    for i in range(n):
        p1 = polygon[i]
        p2 = polygon[(i + 1) % n]
        # Sample 10 segments along each edge for accurate Haversine proximity
        for step in range(11):
            t = step / 10.0
            elat = p1[0] + (p2[0] - p1[0]) * t
            elng = p1[1] + (p2[1] - p1[1]) * t
            d = haversine_meters(lat, lng, elat, elng)
            if d < min_dist:
                min_dist = d
    return round(min_dist, 1) if min_dist != float("inf") else 0.0


def evaluate_health(
    body_temp_c: float,
    heart_rate_bpm: int,
    rumination_min: int,
    activity_steps_hr: int,
    inside_geofence: bool,
    battery_pct: int,
) -> dict[str, Any]:
    """
    Evaluate bovine physiological parameters and location compliance.
    Normal adult cattle ranges:
      - Body temperature: 38.0 - 39.2 C
      - Heart rate: 55 - 82 bpm
      - Rumination: 400 - 580 min/day
    """
    flags: list[str] = []
    severity = "Healthy"

    if body_temp_c >= 40.0:
        flags.append(f"High fever ({body_temp_c:.1f} °C)")
        severity = "Critical"
    elif body_temp_c >= 39.4:
        flags.append(f"Elevated temperature ({body_temp_c:.1f} °C)")
        if severity != "Critical":
            severity = "Attention"
    elif body_temp_c <= 37.4:
        flags.append(f"Hypothermia risk ({body_temp_c:.1f} °C)")
        severity = "Critical"

    if heart_rate_bpm >= 92:
        flags.append(f"Tachycardia ({heart_rate_bpm} bpm)")
        severity = "Critical"
    elif heart_rate_bpm >= 84 or heart_rate_bpm <= 46:
        flags.append(f"Irregular heart rate ({heart_rate_bpm} bpm)")
        if severity != "Critical":
            severity = "Attention"

    if rumination_min < 300:
        flags.append(f"Severely low rumination ({rumination_min} min/d)")
        severity = "Critical"
    elif rumination_min < 380:
        flags.append(f"Reduced rumination ({rumination_min} min/d)")
        if severity != "Critical":
            severity = "Attention"

    if activity_steps_hr < 90:
        flags.append(f"Lethargy detected ({activity_steps_hr} steps/hr)")
        if severity != "Critical":
            severity = "Attention"

    if not inside_geofence:
        flags.append("Outside assigned pasture geofence")
        severity = "Critical"

    if battery_pct <= 15:
        flags.append(f"Collar battery low ({battery_pct}%)")
        if severity == "Healthy":
            severity = "Attention"

    recommendation = "Routine grazing telemetry normal."
    if severity == "Critical":
        if not inside_geofence:
            recommendation = "Dispatch rider to herd animal back inside paddock boundary and inspect fence line."
        elif body_temp_c >= 40.0 or heart_rate_bpm >= 92:
            recommendation = "Isolate animal in shade, check hydration, and schedule immediate veterinary fever workup."
        else:
            recommendation = "Immediate veterinary inspection required."
    elif severity == "Attention":
        recommendation = "Monitor rumination and temperature trend over the next 4 hours."

    return {
        "status": severity,
        "flags": flags,
        "summary": "; ".join(flags) if flags else "All vitals within normal bovine baseline",
        "recommendation": recommendation,
    }


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS pastures (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            acres INTEGER NOT NULL,
            capacity INTEGER NOT NULL,
            status TEXT NOT NULL,
            water_lat REAL NOT NULL,
            water_lng REAL NOT NULL,
            polygon_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS cattle (
            id TEXT PRIMARY KEY,
            tag_id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            breed TEXT NOT NULL,
            age_years REAL NOT NULL,
            weight_kg INTEGER NOT NULL,
            pasture_id TEXT NOT NULL,
            collar_id TEXT NOT NULL,
            battery_pct INTEGER NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            body_temp_c REAL NOT NULL,
            heart_rate_bpm INTEGER NOT NULL,
            rumination_min INTEGER NOT NULL,
            activity_steps_hr INTEGER NOT NULL,
            inside_geofence INTEGER NOT NULL,
            breach_distance_m REAL NOT NULL,
            status TEXT NOT NULL,
            status_summary TEXT NOT NULL,
            recommendation TEXT NOT NULL,
            last_ping_at TEXT NOT NULL,
            FOREIGN KEY (pasture_id) REFERENCES pastures(id)
        );

        CREATE TABLE IF NOT EXISTS telemetry_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cow_id TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            body_temp_c REAL NOT NULL,
            heart_rate_bpm INTEGER NOT NULL,
            rumination_min INTEGER NOT NULL,
            activity_steps_hr INTEGER NOT NULL,
            inside_geofence INTEGER NOT NULL,
            recorded_at TEXT NOT NULL,
            FOREIGN KEY (cow_id) REFERENCES cattle(id)
        );

        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cow_id TEXT NOT NULL,
            tag_id TEXT NOT NULL,
            cow_name TEXT NOT NULL,
            alert_type TEXT NOT NULL,
            severity TEXT NOT NULL,
            message TEXT NOT NULL,
            acknowledged INTEGER NOT NULL DEFAULT 0,
            vet_note TEXT DEFAULT '',
            created_at TEXT NOT NULL,
            acknowledged_at TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS vet_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cow_id TEXT NOT NULL,
            clinician TEXT NOT NULL,
            action TEXT NOT NULL,
            notes TEXT NOT NULL,
            logged_at TEXT NOT NULL
        );
        """
    )
    conn.commit()

    count = cur.execute("SELECT COUNT(*) FROM pastures").fetchone()[0]
    if count == 0:
        seed_data(conn)


def seed_data(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    pastures = [
        (
            "P-01",
            "North Meadow",
            145,
            25,
            "Active Grazing",
            -20.1442,
            28.5724,
            json.dumps(
                [
                    [-20.1416, 28.5688],
                    [-20.1416, 28.5760],
                    [-20.1466, 28.5758],
                    [-20.1466, 28.5688],
                ]
            ),
        ),
        (
            "P-02",
            "Acacia Ridge",
            160,
            28,
            "Active Grazing",
            -20.1441,
            28.5798,
            json.dumps(
                [
                    [-20.1416, 28.5768],
                    [-20.1418, 28.5832],
                    [-20.1466, 28.5832],
                    [-20.1466, 28.5766],
                ]
            ),
        ),
        (
            "P-03",
            "Riverbend Paddock",
            130,
            22,
            "Active Grazing",
            -20.1497,
            28.5724,
            json.dumps(
                [
                    [-20.1474, 28.5688],
                    [-20.1474, 28.5758],
                    [-20.1524, 28.5756],
                    [-20.1524, 28.5690],
                ]
            ),
        ),
        (
            "P-04",
            "South Borehole",
            120,
            20,
            "Rest & Recovery",
            -20.1496,
            28.5798,
            json.dumps(
                [
                    [-20.1474, 28.5766],
                    [-20.1474, 28.5832],
                    [-20.1524, 28.5830],
                    [-20.1524, 28.5764],
                ]
            ),
        ),
    ]
    cur.executemany(
        """
        INSERT INTO pastures (id, name, acres, capacity, status, water_lat, water_lng, polygon_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        pastures,
    )

    pasture_polys = {p[0]: json.loads(p[7]) for p in pastures}

    initial_herd = [
        # (id, tag_id, name, breed, age, weight, pasture_id, collar_id, bat, lat, lng, temp, hr, rum, steps)
        ("cow-101", "GM-101", "Marigold", "Angus", 4.2, 540, "P-01", "CLR-881", 92, -20.1434, 28.5712, 38.5, 64, 510, 320),
        ("cow-102", "GM-102", "Atlas", "Brahman", 5.0, 680, "P-01", "CLR-882", 87, -20.1451, 28.5738, 38.6, 61, 495, 295),
        ("cow-103", "GM-103", "Daisy", "Holstein", 3.5, 585, "P-01", "CLR-883", 95, -20.1427, 28.5743, 38.4, 67, 535, 340),
        ("cow-104", "GM-104", "Bessie", "Brahman", 4.8, 520, "P-02", "CLR-884", 78, -20.1438, 28.5784, 39.7, 81, 330, 140),
        ("cow-105", "GM-105", "Juniper", "Angus", 2.9, 470, "P-02", "CLR-885", 89, -20.1452, 28.5812, 38.7, 66, 480, 310),
        ("cow-106", "GM-106", "Willow", "Holstein", 4.1, 600, "P-02", "CLR-886", 91, -20.1426, 28.5809, 38.5, 63, 520, 355),
        ("cow-107", "GM-107", "Sienna", "Brahman", 3.8, 510, "P-03", "CLR-887", 84, -20.1489, 28.5711, 38.6, 65, 505, 305),
        ("cow-108", "GM-108", "Brutus", "Angus", 6.1, 710, "P-03", "CLR-888", 74, -20.1508, 28.5739, 38.8, 60, 470, 275),
        # Outside North Meadow perimeter (just north of -20.1416)
        ("cow-109", "GM-109", "Titan", "Angus", 4.5, 665, "P-01", "CLR-889", 81, -20.1407, 28.5726, 38.9, 76, 445, 420),
        ("cow-110", "GM-110", "Clover", "Holstein", 3.2, 560, "P-03", "CLR-890", 90, -20.1502, 28.5703, 38.4, 68, 515, 330),
        ("cow-111", "GM-111", "Saffron", "Brahman", 5.4, 545, "P-02", "CLR-891", 63, -20.1449, 28.5778, 38.5, 62, 490, 288),
        # Critical fever + elevated HR
        ("cow-112", "GM-112", "Maple", "Holstein", 4.6, 590, "P-03", "CLR-892", 86, -20.1486, 28.5742, 40.3, 95, 275, 82),
    ]

    now = datetime.now(timezone.utc)
    rng = random.Random(42)

    for item in initial_herd:
        (
            cid,
            tag_id,
            name,
            breed,
            age,
            weight,
            pasture_id,
            collar_id,
            bat,
            lat,
            lng,
            temp,
            hr,
            rum,
            steps,
        ) = item
        poly = pasture_polys[pasture_id]
        inside = is_point_in_polygon(lat, lng, poly)
        breach_m = distance_to_polygon_meters(lat, lng, poly)
        eval_res = evaluate_health(temp, hr, rum, steps, inside, bat)

        cur.execute(
            """
            INSERT INTO cattle (
                id, tag_id, name, breed, age_years, weight_kg, pasture_id, collar_id,
                battery_pct, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
                activity_steps_hr, inside_geofence, breach_distance_m, status,
                status_summary, recommendation, last_ping_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cid,
                tag_id,
                name,
                breed,
                age,
                weight,
                pasture_id,
                collar_id,
                bat,
                lat,
                lng,
                temp,
                hr,
                rum,
                steps,
                1 if inside else 0,
                breach_m,
                eval_res["status"],
                eval_res["summary"],
                eval_res["recommendation"],
                now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            ),
        )

        # Seed 12 historical telemetry readings (every 2 hours over past 24h)
        hist_lat, hist_lng = lat, lng
        for h_idx in range(11, -1, -1):
            ts = (now - timedelta(hours=h_idx * 2)).strftime("%Y-%m-%dT%H:%M:%SZ")
            if h_idx == 0:
                p_lat, p_lng, p_temp, p_hr, p_rum, p_steps = lat, lng, temp, hr, rum, steps
            else:
                drift_lat = rng.uniform(-0.0005, 0.0005)
                drift_lng = rng.uniform(-0.0006, 0.0006)
                # Keep historical points mostly anchored near current zone
                p_lat = round(lat + drift_lat * (h_idx * 0.25), 6)
                p_lng = round(lng + drift_lng * (h_idx * 0.25), 6)
                # Gradually ramp up anomalies for GM-104 and GM-112
                if cid == "cow-112":
                    p_temp = round(38.6 + (40.3 - 38.6) * ((12 - h_idx) / 12.0), 1)
                    p_hr = int(66 + (95 - 66) * ((12 - h_idx) / 12.0))
                    p_rum = int(500 - (500 - 275) * ((12 - h_idx) / 12.0))
                    p_steps = int(280 - (280 - 82) * ((12 - h_idx) / 12.0))
                elif cid == "cow-104":
                    p_temp = round(38.6 + (39.7 - 38.6) * ((12 - h_idx) / 12.0), 1)
                    p_hr = int(65 + (81 - 65) * ((12 - h_idx) / 12.0))
                    p_rum = int(490 - (490 - 330) * ((12 - h_idx) / 12.0))
                    p_steps = int(290 - (290 - 140) * ((12 - h_idx) / 12.0))
                else:
                    p_temp = round(temp + rng.uniform(-0.2, 0.2), 1)
                    p_hr = max(52, min(80, hr + rng.randint(-4, 4)))
                    p_rum = max(410, min(570, rum + rng.randint(-25, 25)))
                    p_steps = max(180, min(420, steps + rng.randint(-40, 40)))
            p_inside = 1 if is_point_in_polygon(p_lat, p_lng, poly) else 0
            cur.execute(
                """
                INSERT INTO telemetry_logs (
                    cow_id, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
                    activity_steps_hr, inside_geofence, recorded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (cid, p_lat, p_lng, p_temp, p_hr, p_rum, p_steps, p_inside, ts),
            )

        if eval_res["status"] in ("Attention", "Critical"):
            alert_type = "Geofence Breach" if not inside else "Health Anomaly"
            cur.execute(
                """
                INSERT INTO alerts (
                    cow_id, tag_id, cow_name, alert_type, severity, message, acknowledged, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    cid,
                    tag_id,
                    name,
                    alert_type,
                    eval_res["status"],
                    eval_res["summary"],
                    now.strftime("%Y-%m-%dT%H:%M:%SZ"),
                ),
            )

    conn.commit()


def fetch_dashboard(conn: sqlite3.Connection) -> dict[str, Any]:
    cur = conn.cursor()
    pastures_rows = cur.execute("SELECT * FROM pastures ORDER BY id").fetchall()
    pasture_map: dict[str, dict[str, Any]] = {}
    pastures_list: list[dict[str, Any]] = []
    for r in pastures_rows:
        p = {
            "id": r["id"],
            "name": r["name"],
            "acres": r["acres"],
            "capacity": r["capacity"],
            "status": r["status"],
            "water_lat": r["water_lat"],
            "water_lng": r["water_lng"],
            "polygon": json.loads(r["polygon_json"]),
            "herd_count": 0,
            "inside_count": 0,
        }
        pasture_map[p["id"]] = p
        pastures_list.append(p)

    cattle_rows = cur.execute("SELECT * FROM cattle ORDER BY tag_id").fetchall()
    cattle_list: list[dict[str, Any]] = []

    for r in cattle_rows:
        pid = r["pasture_id"]
        p_info = pasture_map.get(pid)
        trough_dist = (
            haversine_meters(r["lat"], r["lng"], p_info["water_lat"], p_info["water_lng"])
            if p_info
            else 0.0
        )
        if p_info:
            p_info["herd_count"] += 1
            if r["inside_geofence"]:
                p_info["inside_count"] += 1

        history_rows = cur.execute(
            """
            SELECT lat, lng, body_temp_c, heart_rate_bpm, rumination_min, activity_steps_hr,
                   inside_geofence, recorded_at
            FROM telemetry_logs
            WHERE cow_id = ?
            ORDER BY id DESC
            LIMIT 12
            """,
            (r["id"],),
        ).fetchall()
        history = [dict(h) for h in reversed(history_rows)]

        vet_rows = cur.execute(
            """
            SELECT clinician, action, notes, logged_at
            FROM vet_logs
            WHERE cow_id = ?
            ORDER BY id DESC
            LIMIT 5
            """,
            (r["id"],),
        ).fetchall()

        cattle_list.append(
            {
                "id": r["id"],
                "tag_id": r["tag_id"],
                "name": r["name"],
                "breed": r["breed"],
                "age_years": r["age_years"],
                "weight_kg": r["weight_kg"],
                "pasture_id": pid,
                "pasture_name": p_info["name"] if p_info else pid,
                "collar_id": r["collar_id"],
                "battery_pct": r["battery_pct"],
                "lat": r["lat"],
                "lng": r["lng"],
                "body_temp_c": r["body_temp_c"],
                "heart_rate_bpm": r["heart_rate_bpm"],
                "rumination_min": r["rumination_min"],
                "activity_steps_hr": r["activity_steps_hr"],
                "inside_geofence": bool(r["inside_geofence"]),
                "breach_distance_m": r["breach_distance_m"],
                "water_distance_m": trough_dist,
                "status": r["status"],
                "status_summary": r["status_summary"],
                "recommendation": r["recommendation"],
                "last_ping_at": r["last_ping_at"],
                "history": history,
                "vet_logs": [dict(v) for v in vet_rows],
            }
        )

    alert_rows = cur.execute(
        "SELECT * FROM alerts ORDER BY acknowledged ASC, id DESC LIMIT 40"
    ).fetchall()
    alerts_list = [
        {
            "id": a["id"],
            "cow_id": a["cow_id"],
            "tag_id": a["tag_id"],
            "cow_name": a["cow_name"],
            "alert_type": a["alert_type"],
            "severity": a["severity"],
            "message": a["message"],
            "acknowledged": bool(a["acknowledged"]),
            "vet_note": a["vet_note"] or "",
            "created_at": a["created_at"],
            "acknowledged_at": a["acknowledged_at"] or "",
        }
        for a in alert_rows
    ]

    total = len(cattle_list)
    healthy = sum(1 for c in cattle_list if c["status"] == "Healthy")
    attention = sum(1 for c in cattle_list if c["status"] == "Attention")
    critical = sum(1 for c in cattle_list if c["status"] == "Critical")
    inside_count = sum(1 for c in cattle_list if c["inside_geofence"])
    avg_temp = round(sum(c["body_temp_c"] for c in cattle_list) / total, 1) if total else 0.0
    avg_rum = int(round(sum(c["rumination_min"] for c in cattle_list) / total)) if total else 0
    unack_alerts = sum(1 for a in alerts_list if not a["acknowledged"])

    return {
        "ranch": {
            "name": "Kalahari Ridge Ranch",
            "total_acres": sum(p["acres"] for p in pastures_list),
            "engine": "Python 3.11 Telemetry Engine",
            "updated_at": utc_now_iso(),
        },
        "summary": {
            "total_herd": total,
            "healthy_count": healthy,
            "attention_count": attention,
            "critical_count": critical,
            "inside_geofence_count": inside_count,
            "outside_geofence_count": total - inside_count,
            "avg_temp_c": avg_temp,
            "avg_rumination_min": avg_rum,
            "active_alerts": unack_alerts,
        },
        "pastures": pastures_list,
        "cattle": cattle_list,
        "alerts": alerts_list,
    }


def simulate_tick(conn: sqlite3.Connection, scenario: str = "normal") -> dict[str, Any]:
    cur = conn.cursor()
    now = utc_now_iso()
    pastures = {
        r["id"]: json.loads(r["polygon_json"])
        for r in cur.execute("SELECT id, polygon_json FROM pastures").fetchall()
    }
    rows = cur.execute("SELECT * FROM cattle ORDER BY id").fetchall()
    if not rows:
        return fetch_dashboard(conn)

    target_anomaly_id = None
    if scenario in ("fever_spike", "geofence_breach"):
        healthy_rows = [r for r in rows if r["status"] == "Healthy"]
        pool = healthy_rows if healthy_rows else rows
        target_anomaly_id = random.choice(pool)["id"]

    for r in rows:
        cid = r["id"]
        poly = pastures.get(r["pasture_id"], [])
        c_lat, c_lng = polygon_centroid(poly)
        new_lat = r["lat"]
        new_lng = r["lng"]
        new_temp = r["body_temp_c"]
        new_hr = r["heart_rate_bpm"]
        new_rum = r["rumination_min"]
        new_steps = r["activity_steps_hr"]
        new_bat = max(10, r["battery_pct"] - (1 if random.random() < 0.15 else 0))

        if scenario == "geofence_breach" and cid == target_anomaly_id and poly:
            # Push outside north edge of assigned pasture
            north_lat = max(p[0] for p in poly)
            new_lat = round(north_lat + 0.0009, 6)
            new_lng = round(c_lng + random.uniform(-0.0008, 0.0008), 6)
            new_steps = min(490, r["activity_steps_hr"] + 95)
        elif scenario == "fever_spike" and cid == target_anomaly_id:
            new_temp = round(random.uniform(39.9, 40.4), 1)
            new_hr = random.randint(90, 98)
            new_rum = random.randint(260, 325)
            new_steps = random.randint(75, 115)
        else:
            # Gentle grazing walk; gently pull healthy cattle toward pasture centroid
            step_lat = random.uniform(-0.00035, 0.00035)
            step_lng = random.uniform(-0.00040, 0.00040)
            if r["inside_geofence"]:
                cand_lat = round(r["lat"] + step_lat + (c_lat - r["lat"]) * 0.08, 6)
                cand_lng = round(r["lng"] + step_lng + (c_lng - r["lng"]) * 0.08, 6)
                if is_point_in_polygon(cand_lat, cand_lng, poly):
                    new_lat, new_lng = cand_lat, cand_lng
            else:
                new_lat = round(r["lat"] + random.uniform(-0.00015, 0.00015), 6)
                new_lng = round(r["lng"] + random.uniform(-0.00015, 0.00015), 6)

            if r["status"] == "Healthy":
                new_temp = round(max(38.1, min(39.1, r["body_temp_c"] + random.uniform(-0.15, 0.15))), 1)
                new_hr = max(56, min(78, r["heart_rate_bpm"] + random.randint(-3, 3)))
                new_rum = max(430, min(565, r["rumination_min"] + random.randint(-15, 15)))
                new_steps = max(210, min(410, r["activity_steps_hr"] + random.randint(-25, 25)))
            else:
                new_temp = round(max(37.5, min(40.8, r["body_temp_c"] + random.uniform(-0.1, 0.1))), 1)
                new_hr = max(50, min(105, r["heart_rate_bpm"] + random.randint(-2, 2)))
                new_rum = max(220, min(550, r["rumination_min"] + random.randint(-10, 10)))
                new_steps = max(60, min(460, r["activity_steps_hr"] + random.randint(-15, 15)))

        inside = is_point_in_polygon(new_lat, new_lng, poly)
        breach_m = distance_to_polygon_meters(new_lat, new_lng, poly)
        eval_res = evaluate_health(new_temp, new_hr, new_rum, new_steps, inside, new_bat)

        cur.execute(
            """
            UPDATE cattle SET
                battery_pct = ?, lat = ?, lng = ?, body_temp_c = ?, heart_rate_bpm = ?,
                rumination_min = ?, activity_steps_hr = ?, inside_geofence = ?,
                breach_distance_m = ?, status = ?, status_summary = ?,
                recommendation = ?, last_ping_at = ?
            WHERE id = ?
            """,
            (
                new_bat,
                new_lat,
                new_lng,
                new_temp,
                new_hr,
                new_rum,
                new_steps,
                1 if inside else 0,
                breach_m,
                eval_res["status"],
                eval_res["summary"],
                eval_res["recommendation"],
                now,
                cid,
            ),
        )

        cur.execute(
            """
            INSERT INTO telemetry_logs (
                cow_id, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
                activity_steps_hr, inside_geofence, recorded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (cid, new_lat, new_lng, new_temp, new_hr, new_rum, new_steps, 1 if inside else 0, now),
        )

        if eval_res["status"] in ("Attention", "Critical"):
            existing = cur.execute(
                "SELECT id FROM alerts WHERE cow_id = ? AND acknowledged = 0",
                (cid,),
            ).fetchone()
            alert_type = "Geofence Breach" if not inside else "Health Anomaly"
            if not existing:
                cur.execute(
                    """
                    INSERT INTO alerts (
                        cow_id, tag_id, cow_name, alert_type, severity, message, acknowledged, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                    """,
                    (
                        cid,
                        r["tag_id"],
                        r["name"],
                        alert_type,
                        eval_res["status"],
                        eval_res["summary"],
                        now,
                    ),
                )

    conn.commit()
    return fetch_dashboard(conn)


def register_cow(conn: sqlite3.Connection, payload: dict[str, Any]) -> dict[str, Any]:
    cur = conn.cursor()
    name = str(payload.get("name", "")).strip()
    tag_id = str(payload.get("tag_id", "")).strip().upper()
    breed = str(payload.get("breed", "Angus")).strip() or "Angus"
    pasture_id = str(payload.get("pasture_id", "P-01")).strip() or "P-01"
    age_years = float(payload.get("age_years", 3.0))
    weight_kg = int(payload.get("weight_kg", 520))

    if not name or not tag_id:
        raise ValueError("Both ear tag ID and animal name are required.")

    existing = cur.execute("SELECT id FROM cattle WHERE tag_id = ?", (tag_id,)).fetchone()
    if existing:
        raise ValueError(f"Ear tag {tag_id} is already registered.")

    pasture = cur.execute("SELECT polygon_json FROM pastures WHERE id = ?", (pasture_id,)).fetchone()
    if not pasture:
        raise ValueError(f"Pasture {pasture_id} does not exist.")

    poly = json.loads(pasture["polygon_json"])
    c_lat, c_lng = polygon_centroid(poly)
    lat = round(c_lat + random.uniform(-0.0008, 0.0008), 6)
    lng = round(c_lng + random.uniform(-0.0008, 0.0008), 6)
    if not is_point_in_polygon(lat, lng, poly):
        lat, lng = c_lat, c_lng

    now = utc_now_iso()
    cid = f"cow-{tag_id.lower().replace('-', '')}-{int(datetime.now(timezone.utc).timestamp()) % 10000}"
    collar_id = f"CLR-{random.randint(900, 999)}"
    temp = 38.5
    hr = 64
    rum = 505
    steps = 310
    bat = 100
    eval_res = evaluate_health(temp, hr, rum, steps, True, bat)

    cur.execute(
        """
        INSERT INTO cattle (
            id, tag_id, name, breed, age_years, weight_kg, pasture_id, collar_id,
            battery_pct, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
            activity_steps_hr, inside_geofence, breach_distance_m, status,
            status_summary, recommendation, last_ping_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0.0, ?, ?, ?, ?)
        """,
        (
            cid,
            tag_id,
            name,
            breed,
            age_years,
            weight_kg,
            pasture_id,
            collar_id,
            bat,
            lat,
            lng,
            temp,
            hr,
            rum,
            steps,
            eval_res["status"],
            eval_res["summary"],
            eval_res["recommendation"],
            now,
        ),
    )

    cur.execute(
        """
        INSERT INTO telemetry_logs (
            cow_id, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
            activity_steps_hr, inside_geofence, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (cid, lat, lng, temp, hr, rum, steps, now),
    )
    conn.commit()
    return fetch_dashboard(conn)


def log_vet_check(conn: sqlite3.Connection, cow_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    cur = conn.cursor()
    cow = cur.execute("SELECT * FROM cattle WHERE id = ?", (cow_id,)).fetchone()
    if not cow:
        raise ValueError("Animal not found.")

    clinician = str(payload.get("clinician", "Dr. M. Sibanda")).strip() or "Dr. M. Sibanda"
    action = str(payload.get("action", "Clinical Examination")).strip() or "Clinical Examination"
    notes = str(payload.get("notes", "")).strip() or "Routine vitals check logged."
    normalize_vitals = bool(payload.get("normalize_vitals", True))
    now = utc_now_iso()

    cur.execute(
        "INSERT INTO vet_logs (cow_id, clinician, action, notes, logged_at) VALUES (?, ?, ?, ?, ?)",
        (cow_id, clinician, action, notes, now),
    )

    if normalize_vitals:
        new_temp = 38.6
        new_hr = 65
        new_rum = 495
        new_steps = 290
        eval_res = evaluate_health(
            new_temp, new_hr, new_rum, new_steps, bool(cow["inside_geofence"]), cow["battery_pct"]
        )
        cur.execute(
            """
            UPDATE cattle SET
                body_temp_c = ?, heart_rate_bpm = ?, rumination_min = ?, activity_steps_hr = ?,
                status = ?, status_summary = ?, recommendation = ?, last_ping_at = ?
            WHERE id = ?
            """,
            (
                new_temp,
                new_hr,
                new_rum,
                new_steps,
                eval_res["status"],
                eval_res["summary"],
                eval_res["recommendation"],
                now,
                cow_id,
            ),
        )
        cur.execute(
            """
            INSERT INTO telemetry_logs (
                cow_id, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
                activity_steps_hr, inside_geofence, recorded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cow_id,
                cow["lat"],
                cow["lng"],
                new_temp,
                new_hr,
                new_rum,
                new_steps,
                cow["inside_geofence"],
                now,
            ),
        )
        cur.execute(
            """
            UPDATE alerts SET acknowledged = 1, vet_note = ?, acknowledged_at = ?
            WHERE cow_id = ? AND alert_type = 'Health Anomaly' AND acknowledged = 0
            """,
            (f"{clinician}: {notes}", now, cow_id),
        )

    conn.commit()
    return fetch_dashboard(conn)


def return_to_paddock(conn: sqlite3.Connection, cow_id: str) -> dict[str, Any]:
    cur = conn.cursor()
    cow = cur.execute("SELECT * FROM cattle WHERE id = ?", (cow_id,)).fetchone()
    if not cow:
        raise ValueError("Animal not found.")
    pasture = cur.execute(
        "SELECT polygon_json FROM pastures WHERE id = ?", (cow["pasture_id"],)
    ).fetchone()
    if not pasture:
        raise ValueError("Assigned pasture not found.")

    poly = json.loads(pasture["polygon_json"])
    c_lat, c_lng = polygon_centroid(poly)
    now = utc_now_iso()
    eval_res = evaluate_health(
        cow["body_temp_c"],
        cow["heart_rate_bpm"],
        cow["rumination_min"],
        cow["activity_steps_hr"],
        True,
        cow["battery_pct"],
    )

    cur.execute(
        """
        UPDATE cattle SET
            lat = ?, lng = ?, inside_geofence = 1, breach_distance_m = 0.0,
            status = ?, status_summary = ?, recommendation = ?, last_ping_at = ?
        WHERE id = ?
        """,
        (
            c_lat,
            c_lng,
            eval_res["status"],
            eval_res["summary"],
            eval_res["recommendation"],
            now,
            cow_id,
        ),
    )
    cur.execute(
        """
        INSERT INTO telemetry_logs (
            cow_id, lat, lng, body_temp_c, heart_rate_bpm, rumination_min,
            activity_steps_hr, inside_geofence, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (
            cow_id,
            c_lat,
            c_lng,
            cow["body_temp_c"],
            cow["heart_rate_bpm"],
            cow["rumination_min"],
            cow["activity_steps_hr"],
            now,
        ),
    )
    cur.execute(
        """
        UPDATE alerts SET acknowledged = 1, vet_note = 'Returned to pasture geofence', acknowledged_at = ?
        WHERE cow_id = ? AND alert_type = 'Geofence Breach' AND acknowledged = 0
        """,
        (now, cow_id),
    )
    conn.commit()
    return fetch_dashboard(conn)


def acknowledge_alert(conn: sqlite3.Connection, alert_id: int, note: str = "") -> dict[str, Any]:
    cur = conn.cursor()
    now = utc_now_iso()
    cur.execute(
        "UPDATE alerts SET acknowledged = 1, vet_note = ?, acknowledged_at = ? WHERE id = ?",
        (note or "Acknowledged by ranch operator", now, alert_id),
    )
    conn.commit()
    return fetch_dashboard(conn)


def update_pasture(conn: sqlite3.Connection, pasture_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    cur = conn.cursor()
    existing = cur.execute("SELECT * FROM pastures WHERE id = ?", (pasture_id,)).fetchone()
    if not existing:
        raise ValueError("Pasture not found.")
    status = str(payload.get("status", existing["status"]))
    capacity = int(payload.get("capacity", existing["capacity"]))
    cur.execute(
        "UPDATE pastures SET status = ?, capacity = ? WHERE id = ?",
        (status, max(5, capacity), pasture_id),
    )
    conn.commit()
    return fetch_dashboard(conn)


def export_csv(conn: sqlite3.Connection) -> str:
    data = fetch_dashboard(conn)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Tag ID",
            "Name",
            "Breed",
            "Pasture",
            "Status",
            "Body Temp (C)",
            "Heart Rate (bpm)",
            "Rumination (min/day)",
            "Activity (steps/hr)",
            "Inside Geofence",
            "Breach Distance (m)",
            "Latitude",
            "Longitude",
            "Collar Battery (%)",
            "Last Ping (UTC)",
        ]
    )
    for c in data["cattle"]:
        writer.writerow(
            [
                c["tag_id"],
                c["name"],
                c["breed"],
                c["pasture_name"],
                c["status"],
                f"{c['body_temp_c']:.1f}",
                c["heart_rate_bpm"],
                c["rumination_min"],
                c["activity_steps_hr"],
                "Yes" if c["inside_geofence"] else "No",
                c["breach_distance_m"],
                f"{c['lat']:.6f}",
                f"{c['lng']:.6f}",
                c["battery_pct"],
                c["last_ping_at"],
            ]
        )
    return buf.getvalue()


def build_portable_bundle_zip() -> bytes:
    """Package the runnable Python + JavaScript + HTML Geomoo source & built app into a zip archive."""
    buf = io.BytesIO()
    include_roots = [
        "python/geomoo_engine.py",
        "api/index.py",
        "vercel.json",
        "server.ts",
        "index.html",
        "package.json",
        "tsconfig.json",
        "vite.config.ts",
        "Dockerfile",
        "README.md",
        "metadata.json",
        ".env.example",
    ]
    include_dirs = ["src", "public", "dist"]

    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in include_roots:
            full = os.path.join(APP_ROOT, rel)
            if os.path.isfile(full):
                zf.write(full, arcname=os.path.join("geomoo-app", rel))

        for dname in include_dirs:
            base_dir = os.path.join(APP_ROOT, dname)
            if not os.path.isdir(base_dir):
                continue
            for root, dirs, files in os.walk(base_dir):
                dirs[:] = [d for d in dirs if d not in ("node_modules", "__pycache__")]
                for fname in files:
                    if fname.endswith((".db", ".pyc")):
                        continue
                    full = os.path.join(root, fname)
                    rel = os.path.relpath(full, APP_ROOT)
                    zf.write(full, arcname=os.path.join("geomoo-app", rel))

        standalone_html = os.path.join(APP_ROOT, "dist", "Open-Geomoo.html")
        if os.path.isfile(standalone_html):
            zf.write(standalone_html, arcname="geomoo-app/Open-Geomoo.html")

        win_bat = (
            "@echo off\r\n"
            "cd /d \"%~dp0\"\r\n"
            "echo Starting Geomoo Smart Cattle Tracking...\r\n"
            "python python\\geomoo_engine.py --standalone --port 3000\r\n"
            "if errorlevel 1 (\r\n"
            "  python3 python\\geomoo_engine.py --standalone --port 3000\r\n"
            ")\r\n"
            "pause\r\n"
        )
        zf.writestr("geomoo-app/Start-Geomoo.bat", win_bat)

        mac_cmd = (
            "#!/usr/bin/env bash\n"
            "cd \"$(dirname \"$0\")\"\n"
            "echo \"Starting Geomoo Smart Cattle Tracking...\"\n"
            "python3 python/geomoo_engine.py --standalone --port 3000\n"
        )
        cmd_info = zipfile.ZipInfo("geomoo-app/Start-Geomoo.command")
        cmd_info.external_attr = (0o755 & 0xFFFF) << 16
        zf.writestr(cmd_info, mac_cmd)

    return buf.getvalue()


class GeomooHandler(BaseHTTPRequestHandler):
    db_conn: sqlite3.Connection | None = None
    standalone_mode: bool = False

    def _get_db(self) -> sqlite3.Connection:
        conn = getattr(GeomooHandler, "db_conn", None)
        if conn is None:
            conn = get_connection()
            init_db(conn)
            GeomooHandler.db_conn = conn
        return conn

    def log_message(self, format: str, *args: Any) -> None:
        # Keep stdout clean; errors still surface via HTTP status
        return

    def _send_json(self, status_code: int, payload: Any) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw.strip() else {}

    def _serve_static(self, req_path: str) -> bool:
        dist_dir = os.path.join(APP_ROOT, "dist")
        if not os.path.isdir(dist_dir):
            return False

        clean_path = req_path.lstrip("/") or "index.html"
        target = os.path.normpath(os.path.join(dist_dir, clean_path))
        if not target.startswith(dist_dir) or not os.path.isfile(target):
            target = os.path.join(dist_dir, "index.html")
            if not os.path.isfile(target):
                return False

        ctype, _ = mimetypes.guess_type(target)
        with open(target, "rb") as f:
            data = f.read()

        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
        return True

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if self.standalone_mode and not path.startswith("/api/") and path != "/health":
            if self._serve_static(path):
                return

        if path.startswith("/api/"):
            path = path[4:]

        if path == "/health":
            self._send_json(200, {"ok": True, "engine": "python-3.11"})
            return

        if path == "/bundle.zip":
            bundle_bytes = build_portable_bundle_zip()
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Disposition", 'attachment; filename="geomoo-app.zip"')
            self.send_header("Content-Length", str(len(bundle_bytes)))
            self.end_headers()
            self.wfile.write(bundle_bytes)
            return

        with DB_LOCK:
            conn = self._get_db()
            if path == "/dashboard":
                self._send_json(200, fetch_dashboard(conn))
                return
            if path == "/export.csv":
                csv_text = export_csv(conn).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header(
                    "Content-Disposition", 'attachment; filename="geomoo_herd_telemetry.csv"'
                )
                self.send_header("Content-Length", str(len(csv_text)))
                self.end_headers()
                self.wfile.write(csv_text)
                return

        self._send_json(404, {"error": "Endpoint not found"})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        if path.startswith("/api/"):
            path = path[4:]

        try:
            body = self._read_json_body()
            with DB_LOCK:
                conn = self._get_db()
                if path == "/simulate":
                    scenario = str(body.get("scenario", "normal"))
                    self._send_json(200, simulate_tick(conn, scenario))
                    return
                if path == "/cattle":
                    self._send_json(201, register_cow(conn, body))
                    return
                if path.startswith("/cattle/") and path.endswith("/vet-check"):
                    cow_id = path.split("/")[2]
                    self._send_json(200, log_vet_check(conn, cow_id, body))
                    return
                if path.startswith("/cattle/") and path.endswith("/return-paddock"):
                    cow_id = path.split("/")[2]
                    self._send_json(200, return_to_paddock(conn, cow_id))
                    return
                if path.startswith("/alerts/") and path.endswith("/acknowledge"):
                    alert_id = int(path.split("/")[2])
                    note = str(body.get("note", ""))
                    self._send_json(200, acknowledge_alert(conn, alert_id, note))
                    return
                if path.startswith("/pastures/"):
                    pasture_id = path.split("/")[2]
                    self._send_json(200, update_pasture(conn, pasture_id, body))
                    return
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
            return
        except Exception as exc:
            self._send_json(500, {"error": f"Python engine error: {exc}"})
            return

        self._send_json(404, {"error": "Endpoint not found"})


def main() -> None:
    parser = argparse.ArgumentParser(description="Geomoo Python Telemetry Engine")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--check", action="store_true", help="Initialize DB and print summary")
    parser.add_argument(
        "--standalone",
        action="store_true",
        help="Serve compiled HTML/JS/CSS frontend + API directly and open browser",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Do not open a browser window automatically in standalone mode",
    )
    args = parser.parse_args()

    conn = get_connection()
    init_db(conn)

    if args.check:
        data = fetch_dashboard(conn)
        print(json.dumps(data["summary"], indent=2))
        sys.exit(0)

    GeomooHandler.db_conn = conn
    GeomooHandler.standalone_mode = args.standalone
    server = ThreadingHTTPServer(("127.0.0.1", args.port), GeomooHandler)
    url = f"http://127.0.0.1:{args.port}"
    print(f"Geomoo Python engine listening on {url}", flush=True)

    if args.standalone and not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        conn.close()


if __name__ == "__main__":
    main()
