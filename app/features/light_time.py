"""Light travel time: GET /api/light-time?km=384400

How long does light take to travel this distance?

Example:  GET /api/light-time?km=384400   (Earth -> Moon)
  200 -> {"km": 384400.0, "seconds": 1.28, "minutes": 0.02}

Rules:
  - use SPEED_OF_LIGHT_KM_S, round seconds and minutes to 2 decimals
  - missing, non-numeric or negative km -> 400

The full spec is in tests/test_light_time.py
"""
from flask import Blueprint, jsonify, request
import math
from app.planets_data import SPEED_OF_LIGHT_KM_S

bp = Blueprint("light_time", __name__)


@bp.get("/api/light-time")
def light_time():
  raw_km = request.args.get("km")
  if raw_km is None or raw_km.strip() == "":
    return jsonify(error="km query parameter is required"), 400

  try:
    km = float(raw_km)
  except ValueError:
    return jsonify(error="km must be a valid number"), 400

  if km < 0:
    return jsonify(error="km must be a non-negative finite number"), 400

  seconds = km / SPEED_OF_LIGHT_KM_S
  minutes = seconds / 60
  return jsonify(km=km,
    seconds=round(seconds, 2),
    minutes=round(minutes, 2),
  ), 200
