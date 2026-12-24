"""Weight on another planet: GET /api/weight?kg=70&planet=mars

Example:  GET /api/weight?kg=70&planet=mars
  200 -> {"planet": "mars", "earth_kg": 70.0, "planet_kg": 26.43}

Rules:
  - planet_kg = kg * planet gravity / Earth gravity, rounded to 2 decimals
  - missing, non-numeric or negative kg -> 400
  - missing planet -> 400, unknown planet -> 404

The full spec is in tests/test_weight.py
"""
from flask import Blueprint, jsonify, request

from app.planets_data import PLANETS

bp = Blueprint("weight", __name__)


@bp.get("/api/weight")
def weight():
    kg = request.args.get("kg")

    if kg is None:
        return jsonify(error="kg is required"), 400

    try:
        kg = float(kg)
    except (ValueError, TypeError):
        return jsonify(error="kg must be a number"), 400

    if kg < 0:
        return jsonify(error="kg must be non-negative"), 400

    planet = request.args.get("planet")

    if not planet:
        return jsonify(error="planet is required"), 400

    planet = planet.lower()

    if planet not in PLANETS:
        return jsonify(error="unknown planet"), 404

    earth_gravity = PLANETS["earth"]["gravity_ms2"]
    planet_gravity = PLANETS[planet]["gravity_ms2"]

    planet_kg = round(kg * planet_gravity / earth_gravity, 2)

    return jsonify(
        planet=planet,
        earth_kg=kg,
        planet_kg=planet_kg
    ), 200


