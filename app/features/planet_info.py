"""Planet info: GET /api/planets/<name>

Example:  GET /api/planets/mars
  200 -> {"name": "mars", "gravity_ms2": 3.7, "orbit_days": 687.0, "distance_from_sun_mkm": 228.0}

Rules:
  - the name is not case-sensitive (MARS, Mars and mars all work)
  - unknown planet -> 404

The full spec is in tests/test_planet_info.py
"""
from urllib import request

from flask import Blueprint, jsonify

from app.planets_data import PLANETS

bp = Blueprint("planet_info", __name__)


@bp.get("/api/planets/<name>")
def planet_info(name):
    planet = name.lower()
    if planet not in PLANETS:
        return jsonify(error="planet not found"), 404
    return jsonify(name=planet,**PLANETS[planet])
