import assert from 'node:assert/strict';
import test from 'node:test';
import { bytesToHex, encodePacket, parseHexBytes } from '../src/protocol/packet';
import { buildOrganicMapsUrls, buildWazeUrls } from '../src/navigation/urls';

test('packet uses AC 55 header, little-endian body length, and instruction + data checksum', () => {
  const packet = encodePacket({ instruction: 0x12, data: new Uint8Array([0x01, 0x02]) });
  assert.equal(bytesToHex(packet), 'AC 55 04 00 12 01 02 15');
});

test('packet length grows across the low-byte boundary as little-endian', () => {
  const packet = encodePacket({ instruction: 0x10, data: new Uint8Array(254).fill(1) });
  assert.equal(packet[2], 0x00);
  assert.equal(packet[3], 0x01);
  assert.equal(packet[packet.length - 1], (0x10 + 254) & 0xff);
});

test('hex parser accepts separated bytes and rejects incomplete values', () => {
  assert.deepEqual([...parseHexBytes('0A FF:10')], [0x0a, 0xff, 0x10]);
  assert.throws(() => parseHexBytes('0A F'), /complete hexadecimal/);
});

test('Waze URL encodes a destination search for online navigation handoff', () => {
  assert.deepEqual(buildWazeUrls({ query: 'Bridgetown, Barbados' }), {
    app: 'https://waze.com/ul?q=Bridgetown%2C%20Barbados',
    web: 'https://waze.com/ul?q=Bridgetown%2C%20Barbados&navigate=yes',
  });
});

test('Organic Maps creates a documented coordinate navigation link', () => {
  const urls = buildOrganicMapsUrls({ latitude: 13.1, longitude: -59.6 });
  assert.equal(urls.app, 'om://v2/nav?destination=13.1%2C-59.6&mode=drive');
  assert.equal(urls.web, 'https://omaps.app/v2/nav?destination=13.1%2C-59.6&mode=drive');
});

test('Organic Maps search link works without requiring app-managed map downloads', () => {
  assert.equal(
    buildOrganicMapsUrls({ query: 'Bridgetown' }).web,
    'https://omaps.app/search?query=Bridgetown',
  );
});
