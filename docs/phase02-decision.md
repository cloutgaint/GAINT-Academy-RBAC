# Current architecture decision ? 2026-12-07

The user selected Capacitor for completing mobile parity because the legacy Expo
app has a larger functionality gap. `native-app` shares the full React interface;
`native-poc` contains its native bridge sources. Expo is retained unchanged.
This supersedes the production-target decision below. Android/iOS hardware,
provider and signing acceptance remain open; this decision is not release approval.

## Historical decision (superseded)

# Phase 02 architecture decision

Expo SDK 58 / React Native is the approved production architecture. Capacitor
is retained only as an isolated proof of concept for React UI reuse and native
camera/notification experiments. It must keep its `.poc` application ID.

The complete decision, implementation matrix, automated evidence, and remaining
physical-device/macOS gates are recorded in
[phase02-04-acceptance.md](phase02-04-acceptance.md).
