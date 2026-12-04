# Phase 17 remaining verification
TRANSPORT_ROUTING_URL: approved private HTTPS OSRM-compatible endpoint. Coordinates are sent only when configured. No public routing service is selected by default. Road ETA unavailable when service is missing or fails. No traffic guarantee. At most 20 stops per request.
Run scripts/communication-check.sh for full backend regression and both browser scenarios.
Native background GPS and persistent offline queue are not included in this change; existing foreground tracking remains available. Physical device acceptance requires an authorized connected Android device.
