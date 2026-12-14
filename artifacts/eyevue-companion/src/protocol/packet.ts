export interface CameraTestPacket {
  instruction: number;
  data: Uint8Array;
}

/**
 * Device framing described by the project brief.
 *
 * The length currently counts instruction + data + checksum. That convention
 * must be checked against the TK80121 protocol documentation before sending
 * anything to the glasses. No command is sent by this module on its own.
 */
export function encodePacket({ instruction, data }: CameraTestPacket): Uint8Array {
  if (!Number.isInteger(instruction) || instruction < 0 || instruction > 0xff) {
    throw new RangeError('Instruction must be one byte.');
  }
  const length = 1 + data.length + 1;
  if (length > 0xffff) throw new RangeError('Packet body is too large.');

  let checksum = instruction;
  for (const byte of data) checksum = (checksum + byte) & 0xff;

  const packet = new Uint8Array(4 + length);
  packet[0] = 0xac;
  packet[1] = 0x55;
  packet[2] = length & 0xff;
  packet[3] = (length >>> 8) & 0xff;
  packet[4] = instruction;
  packet.set(data, 5);
  packet[packet.length - 1] = checksum;
  return packet;
}

export function parseHexBytes(value: string): Uint8Array {
  const normalized = value.trim().replace(/[\s,:-]/g, '');
  if (normalized.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(normalized)) {
    throw new Error('Enter complete hexadecimal byte pairs, for example 0A FF.');
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(normalized.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ');
}

export function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    result += alphabet[first >> 2];
    result += alphabet[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    result += second === undefined ? '=' : alphabet[((second & 0x0f) << 2) | ((third ?? 0) >> 6)];
    result += third === undefined ? '=' : alphabet[third & 0x3f];
  }
  return result;
}

export function base64ToBytes(value: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const normalized = value.replace(/[^A-Za-z0-9+/=]/g, '');
  const output: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const character of normalized) {
    if (character === '=') break;
    const decoded = alphabet.indexOf(character);
    if (decoded < 0) continue;
    buffer = (buffer << 6) | decoded;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(output);
}
