# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versioning policy: see `../docs/VERSIONING-POLICY.md` in the PARSEC monorepo.

## [0.2.0] - 2027-01-01

First conscious release under the new versioning policy. Bundles two backward-compatible
fixes validated on real hardware during the 2026-12-31 satellite rollout.

### Fixed

- **Structured-response parsing in `TriggerBox13` info getters** (`1561ab9`).
  `_parseStructuredResponse()` returned `labelMatch.value`, which is always `undefined` for a
  named capture group, so every info getter (`getSequencerDelays`, `getFocusOutput`,
  `getShutterOutput`, `getBoxName`, ...) crashed with
  `Cannot read properties of undefined (reading 'split')`. Now returns the trimmed capture
  group (`labelMatch.groups.value`). This was the root cause of the HTTP 500s on
  `GET /boxes/:port/info` across all satellites.
  - Also fixed two defects this uncovered: `getSequencerDelays` used `map(parseInt)` (the radix
    argument receives the element index, yielding `[12, NaN, NaN, ...]`) — now
    `split(/\s+/).filter(Boolean).map(Number)`; and firmware space-padding (`"Mode:[ 0 ]"`,
    trailing spaces in arrays) broke exact Mode/Light comparisons and produced phantom empty
    array elements — now trimmed with whitespace-tolerant splits.
  - Added a `node:test` regression suite (`test/triggerBox13.test.js`) covering parsing against
    stubbed firmware responses, wired up to `npm test`.
- **Cold-connect serial stalls** (`b813354`). On some USB-serial setups (notably FTDI on
  Windows), serial traffic only progresses while the event loop is actively cycling via a
  repeating timer. With an otherwise idle loop, port open and validation's fire-and-forget
  commands could stall so the box never became ready, and ordinary response reads crawled
  (~6s per info getter instead of ~0.2s). Added a lightweight keep-alive interval that runs for
  the life of the connection and is cleared on `close()` or an open error, so it never outlives
  the box.

## [0.1.0] - 2026-12-30

Pre-policy baseline ("not yet released" marker). Initial library with `TriggerBox13` /
`TriggerBoxLowLevel` support, deployed to the PARSEC satellites.

[0.2.0]: https://github.com/UWStout/esper-photo-control/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/UWStout/esper-photo-control/releases/tag/v0.1.0