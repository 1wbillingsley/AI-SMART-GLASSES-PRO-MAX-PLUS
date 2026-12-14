import type { Device } from 'react-native-ble-plx';
import type { EventHandler } from './ble';

export const GLASSES_SERVICE = '0000aa12-0000-1000-8000-00805f9b34fb';
export const COMMAND_CHARACTERISTIC = '0000aa13-0000-1000-8000-00805f9b34fb';
export const REPLY_CHARACTERISTIC = '0000aa14-0000-1000-8000-00805f9b34fb';
export const IMAGE_CHARACTERISTIC = '0000aa15-0000-1000-8000-00805f9b34fb';
export const BATTERY_SERVICE = '0000180f-0000-1000-8000-00805f9b34fb';
export const BATTERY_CHARACTERISTIC = '00002a19-0000-1000-8000-00805f9b34fb';

function nativeRequired(): Error {
  return new Error('Bluetooth is unavailable in the browser preview. Use the native iPhone build for BLE.');
}

export function isEyEvueCandidate(device: Pick<Device, 'name' | 'localName'>): boolean {
  const label = `${device.name ?? ''} ${device.localName ?? ''}`.toLowerCase();
  return label.includes('eyevue') || label.includes('cy03-71aa') || label.includes('tk80121');
}

export async function scanForDevices(_onDevice: (device: Device) => void, _onEvent: EventHandler): Promise<void> {
  throw nativeRequired();
}

export async function stopScanning(_onEvent?: EventHandler): Promise<void> {}

export async function connectToDevice(
  _device: Device | string,
  _onEvent: EventHandler,
  _onBattery: (value: number | null) => void,
  _onDisconnected?: () => void,
): Promise<Device> {
  throw nativeRequired();
}

export async function reconnectToLastDevice(
  _onEvent: EventHandler,
  _onBattery: (value: number | null) => void,
  _onDisconnected?: () => void,
): Promise<Device> {
  throw nativeRequired();
}

export async function sendConfirmedCameraTest(
  _instruction: number,
  _data: Uint8Array,
  _onEvent: EventHandler,
): Promise<void> {
  throw nativeRequired();
}

export async function disconnectDevice(_onEvent: EventHandler): Promise<void> {}

export async function getSavedDeviceId(): Promise<string | null> {
  return null;
}
