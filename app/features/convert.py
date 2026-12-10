"""Distance converter: GET /api/convert?value=1&from=au&to=km

Example:  GET /api/convert?value=1&from=au&to=km
  200 -> {"value": 1.0, "from": "au", "to": "km", "result": 149597870.7}

Rules:
  - supported units: km, au (astronomical unit), ly (light year)
  - result rounded to 2 decimals
  - missing or non-numeric value -> 400
  - missing or unknown unit -> 400

The full spec is in tests/test_convert.py
"""
import math

from flask import Blueprint, jsonify, request

from app.planets_data import KM_PER_AU, KM_PER_LIGHT_YEAR

bp = Blueprint("convert", __name__)

# Combien de km vaut 1 unité
KM_PER_UNIT = {
    "km": 1,
    "au": KM_PER_AU,
    "ly": KM_PER_LIGHT_YEAR,
}


@bp.get("/api/convert")
def convert():
    raw_value = request.args.get("value")
    from_unit = request.args.get("from")
    to_unit = request.args.get("to")

    # value : obligatoire et numérique
    if raw_value is None:
        return jsonify(error="missing value"), 400
    try:
        value = float(raw_value)
    except ValueError:
        return jsonify(error="value must be a number"), 400
    if not math.isfinite(value):
        return jsonify(error="value must be a finite number"), 400

    # unités : obligatoires et connues
    if from_unit not in KM_PER_UNIT or to_unit not in KM_PER_UNIT:
        return jsonify(error="unknown or missing unit (use km, au or ly)"), 400

    # conversion : source -> km -> cible
    result = round(value * KM_PER_UNIT[from_unit] / KM_PER_UNIT[to_unit], 2)

    return jsonify(value=value, **{"from": from_unit}, to=to_unit, result=result), 200