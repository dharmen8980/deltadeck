"""Limits of folder switching: the native folder dialog and RootGate's JSON bodies."""

from __future__ import annotations

from ..core.units import KB

PICK_TIMEOUT = 600.0  # seconds a native folder dialog may stay open
PICK_PROMPT = "Choose a folder to view"
ROOTS_JSON_MAX = 64 * KB  # RootGate's limit below /api/roots and /api/hiding
