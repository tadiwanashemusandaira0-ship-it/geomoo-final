import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from python.geomoo_engine import GeomooHandler


class handler(GeomooHandler):
    """Vercel Python Serverless Function entrypoint for Geomoo /api/* routes."""

    standalone_mode = False
