"""Compare two planets: GET /api/compare?a=earth&b=mars

Example:  GET /api/compare?a=earth&b=mars
  200 -> {"a": "earth", "b": "mars", "distance_mkm": 78.4, "closer_to_sun": "earth"}

Rules:
  - distance_mkm = gap between their distances from the Sun (always positive), rounded to 2 decimals
  - closer_to_sun = the planet with the smaller distance from the Sun
  - missing a or b -> 400, unknown planet -> 404

The full spec is in tests/test_compare.py
"""
from flask import Blueprint, jsonify, request

from app.planets_data import PLANETS

bp = Blueprint("compare", __name__)


@bp.get("/api/compare")
def compare():
    a = request.args.get("a")
    b = request.args.get("b")

    if not a or not b:
        return jsonify(error="both a and b are required"), 400

    if a not in PLANETS or b not in PLANETS:
        return jsonify(error="unknown planet"), 404

    distance_a = PLANETS[a]["distance_from_sun_mkm"]
    distance_b = PLANETS[b]["distance_from_sun_mkm"]

    return jsonify(
        a=a,
        b=b,
        distance_mkm=round(abs(distance_a - distance_b), 2),
        closer_to_sun=a if distance_a < distance_b else b,
    )