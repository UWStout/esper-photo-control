// Automated tests for TriggerBox13 response parsing. These run entirely
// against stubbed serial responses (no hardware, no ports opened): the box
// object is built from the prototype with sendCommand replaced by a lookup
// table of the exact strings the firmware prints (per the command comments
// in lib/boxes/TriggerBox13.js).
//
// Regression coverage for the /info parsing bugs found 2027-01:
//  - _parseStructuredResponse returned `labelMatch.value` (always undefined)
//    instead of `labelMatch.groups.value`, crashing every structured getter.
//  - getSequencerDelays used map(parseInt), whose radix argument receives the
//    element index -> [12, NaN, NaN, ...].
//  - Firmware pads fields with spaces ("Mode:[ 0 ]", trailing space in arrays),
//    which broke exact comparisons and produced phantom empty array elements.

import test from 'node:test'
import assert from 'node:assert/strict'

import TriggerBox13 from '../lib/boxes/TriggerBox13.js'

// Builds a TriggerBox13 without touching hardware: prototype-derived object
// whose sendCommand resolves canned responses keyed by command character.
function makeBox (responses) {
  const box = Object.create(TriggerBox13.prototype)
  box.sendCommand = async (command) => {
    if (!Object.hasOwn(responses, command)) {
      throw new Error(`unexpected command sent to box: ${command}`)
    }
    return responses[command]
  }
  return box
}

test('_parseStructuredResponse returns the trimmed capture group', () => {
  const parse = TriggerBox13.prototype._parseStructuredResponse
  assert.equal(parse.call({}, 'Delays:[10 20 30 ]', 'Delays'), '10 20 30')
  assert.equal(parse.call({}, 'Mode:[ 0 ]', 'Mode'), '0')
  assert.equal(parse.call({}, 'BoxName:[North Box]', 'BoxName'), 'North Box')
})

test('_parseStructuredResponse throws on an unexpected format', () => {
  const parse = TriggerBox13.prototype._parseStructuredResponse
  assert.throws(() => parse.call({}, 'garbage response', 'Delays'), /Unexpected response format/)
})

test('getSequencerDelays parses the padded delay array into numbers', async () => {
  // Documented firmware output has a trailing space inside the brackets.
  const box = makeBox({ D: 'Delays:[12 23 34 45 56 67 ]' })
  assert.deepEqual(await box.getSequencerDelays(), [12, 23, 34, 45, 56, 67])
})

test('getSequencerDelays works without trailing padding', async () => {
  const box = makeBox({ D: 'Delays:[1 2 3 4 5 6]' })
  assert.deepEqual(await box.getSequencerDelays(), [1, 2, 3, 4, 5, 6])
})

test('getFocusOutput maps EN/DIS flags with no phantom element', async () => {
  const box = makeBox({ V: 'FocusArray:[EN EN EN DIS DIS DIS ]' })
  assert.deepEqual(await box.getFocusOutput(), [true, true, true, false, false, false])
})

test('getShutterOutput maps EN/DIS flags with no phantom element', async () => {
  const box = makeBox({ G: 'ShutterArray:[DIS DIS DIS EN EN EN ]' })
  assert.deepEqual(await box.getShutterOutput(), [false, false, false, true, true, true])
})

test('isSimpleMode / isSequencerMode handle padded Mode responses', async () => {
  const simple = makeBox({ M: 'Mode:[ 0 ]' })
  assert.equal(await simple.isSimpleMode(), true)
  assert.equal(await simple.isSequencerMode(), false)

  const sequencer = makeBox({ M: 'Mode:[2]' })
  assert.equal(await sequencer.isSequencerMode(), true)
  assert.equal(await sequencer.isSimpleMode(), false)
})

test('isFrontLightEnabled / isLinkEnabled parse padded EN/DIS', async () => {
  const light = makeBox({ L: 'Light:[EN ]' })
  assert.equal(await light.isFrontLightEnabled(), true)

  const noLight = makeBox({ L: 'Light:[DIS]' })
  assert.equal(await noLight.isFrontLightEnabled(), false)

  const link = makeBox({ K: 'chainEnable:[EN ]' })
  assert.equal(await link.isLinkEnabled(), true)
})

test('getBoxName / getBoxId / getBulbTime return trimmed strings', async () => {
  const box = makeBox({ N: 'BoxName:[North Box ]', I: 'BoxID:[34]', B: 'BulbTime:[0100 ]' })
  assert.equal(await box.getBoxName(), 'North Box')
  assert.equal(await box.getBoxId(), '34')
  assert.equal(await box.getBulbTime(), '0100')
})

test('getFreeMemory / getInputDelay / getLinkDelay parse padded numbers', async () => {
  const box = makeBox({ E: 'freeMemory():[815 ]', Z: 'InDelayMils:[0 ]', X: 'LinkDelayMils:[897 ]' })
  assert.equal(await box.getFreeMemory(), 815)
  assert.equal(await box.getInputDelay(), 0)
  assert.equal(await box.getLinkDelay(), 897)
})

test('getFirmwareVersion parses the version string', async () => {
  const box = makeBox({ p: 'Version 1.3' })
  assert.equal(await box.getFirmwareVersion(), '1.3')
})
