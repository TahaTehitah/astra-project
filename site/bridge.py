"""Runs in the visitor's browser (with Pyodide), not on a server.

The page unpacks the app/ folder from main next to this file, then sends each
request through call(). Flask's test client answers it exactly as the real
server would, so the page always shows what the code on main really does.
"""
import json

from app import create_app

app = create_app()
client = app.test_client()


def call(method, url, body=None):
    """Send one request to the app. Returns {"status": ..., "body": ...} as JSON text."""
    if body is None:
        response = client.open(url, method=method)
    else:
        response = client.open(url, method=method, data=body, content_type="application/json")

    text = response.get_data(as_text=True)
    try:
        data = json.loads(text)
    except ValueError:
        data = text  # not JSON, for example Flask's HTML error page

    return json.dumps({"status": response.status_code, "body": data})
