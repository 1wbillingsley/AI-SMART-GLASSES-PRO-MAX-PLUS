import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { BleManager, Device, Subscription } from 'react-native-ble-plx';
import { base64ToBytes, bytesToBase64, bytesToHex, encodePacket } from '@/src/protocol/packet';

export const GLASSES_SERVICE = '0000aa12-0000-1000-8000-00805f9b34fb';
export const COMMAND_CHARACTERISTIC = '0000aa13-0000-1000-8000-00805f9b34fb';
export const REPLY_CHARACTERISTIC = '0000aa14-0000-1000-8000-00805f9b34fb';
export const IMAGE_CHARACTERISTIC = '0000aa15-0000-1000-8000-00805f9b34fb';
export const BATTERY_SERVICE = '0000180f-0000-1000-8000-00805f9b34fb';
export const BATTERY_CHARACTERISTIC = '00002a19-0000-1000-8000-00805f9b34fb';

export interface BleEvent {
  at: string;
  label: string;
  raw?: string;
}

export type EventHandler = (event: BleEvent) => void;

let manager: BleManager | null = null;
let subscriptions: Subscription[] = [];
let disconnectSubscription: Subscription | null = null;
let connected: Device | null = null;

function log(handler: EventHandler, label: string, raw?: string) {
  handler({ at: new Date().toLocaleTimeString(), label, raw });
}

async function getManager(): Promise<BleManager> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    throw new Error('Bluetooth diagnostics require the native iOS or Android app.');
  }
  try {
    if (!manager) {
      const module = await import('react-native-ble-plx');
      manager = new module.BleManager();
    }
    return manager;
  } catch {
    throw new Error('This preview does not include the native Bluetooth module. Install a cloud-built native app to use BLE.');
  }
}

export function isEyEvueCandidate(device: Pick<Device, 'name' | 'localName'>): boolean {
  const label = `${device.name ?? ''} ${device.localName ?? ''}`.toLowerCase();
  return label.includes('eyevue') || label.includes('cy03-71aa') || label.includes('tk80121');
}

export async function scanForDevices(
  onDevice: (device: Device) => void,
  onEvent: EventHandler,
): Promise<void> {
  const ble = await getManager();
  log(onEvent, 'BLE scan started (all nearby advertisements; no command sent)');
  ble.startDeviceScan(null, { allowDuplicates: false }, (error, device) => {
    if (error) {
      log(onEvent, 'BLE scan error', error.message);
      return;
    }
    if (device) {
      const advertisement = [
        `id=${device.id}`,
        `name=${device.localName ?? device.name ?? '(unnamed)'}`,
        `rssi=${device.rssi ?? 'unknown'}`,
        `services=${(device.serviceUUIDs ?? []).join(',') || 'none advertised'}`,
        `manufacturerData(base64)=${device.manufacturerData ?? 'none'}`,
      ].join(' | ');
      log(onEvent, 'RAW advertisement', advertisement);
      onDevice(device);
    }
  });
}

export async function stopScanning(onEvent?: EventHandler): Promise<void> {
  if (!manager) return;
  manager.stopDeviceScan();
  if (onEvent) log(onEvent, 'BLE scan stopped');
}

async function attachTelemetry(device: Device, onEvent: EventHandler, onBattery: (value: number | null) => void) {
  try {
    const battery = await device.readCharacteristicForService(BATTERY_SERVICE, BATTERY_CHARACTERISTIC);
    if (battery.value) {
      const raw = base64ToBytes(battery.value);
      log(onEvent, 'Battery read', bytesToHex(raw));
      onBattery(raw.length ? raw[0] : null);
    } else {
      log(onEvent, 'Battery characteristic returned no value');
    }
  } catch (error) {
    log(onEvent, 'Battery read unavailable', error instanceof Error ? error.message : String(error));
  }
  const batterySubscription = device.monitorCharacteristicForService(
    BATTERY_SERVICE,
    BATTERY_CHARACTERISTIC,
    (error, value) => {
      if (error) {
        log(onEvent, 'Battery notification unavailable', error.message);
        return;
      }
      const raw = value?.value ? base64ToBytes(value.value) : new Uint8Array();
      log(onEvent, 'RAW battery notification', bytesToHex(raw) || '(empty)');
      onBattery(raw.length ? raw[0] : null);
    },
  );
  subscriptions.push(batterySubscription);
  for (const [characteristic, name] of [
    [REPLY_CHARACTERISTIC, 'AA14 reply'],
    [IMAGE_CHARACTERISTIC, 'AA15 image data'],
  ] as const) {
    const subscription = device.monitorCharacteristicForService(
      GLASSES_SERVICE,
      characteristic,
      (error, value) => {
        if (error) {
          log(onEvent, `${name} notification error`, error.message);
          return;
        }
        const bytes = value?.value ? base64ToBytes(value.value) : new Uint8Array();
        log(onEvent, `RAW ${name} notification`, bytesToHex(bytes) || '(empty)');
      },
    );
    subscriptions.push(subscription);
  }
}

export async function connectToDevice(
  device: Device | string,
  onEvent: EventHandler,
  onBattery: (value: number | null) => void,
  onDisconnected?: () => void,
): Promise<Device> {
  const ble = await getManager();
  await stopScanning(onEvent);
  const id = typeof device === 'string' ? device : device.id;
  log(onEvent, 'Connection requested by user', `device=${id}`);
  const connectedDevice = await ble.connectToDevice(id, { timeout: 12000 });
  connected = await connectedDevice.discoverAllServicesAndCharacteristics();
  disconnectSubscription?.remove();
  disconnectSubscription = ble.onDeviceDisconnected(connected.id, (error) => {
    const deviceId = connected?.id ?? id;
    connected = null;
    for (const subscription of subscriptions) subscription.remove();
    subscriptions = [];
    log(onEvent, error ? 'Unexpected BLE disconnect' : 'BLE connection ended', error?.message ?? `device=${deviceId}`);
    onDisconnected?.();
  });
  await AsyncStorage.setItem('eyevue.lastDeviceId', connected.id);
  log(onEvent, 'Connected; services and characteristics discovered', `device=${connected.id}`);
  await attachTelemetry(connected, onEvent, onBattery);
  return connected;
}

export async function reconnectToLastDevice(
  onEvent: EventHandler,
  onBattery: (value: number | null) => void,
  onDisconnected?: () => void,
): Promise<Device> {
  const id = await AsyncStorage.getItem('eyevue.lastDeviceId');
  if (!id) throw new Error('No previously connected glasses are saved on this phone.');
  log(onEvent, 'Reconnect requested by user', `device=${id}`);
  return connectToDevice(id, onEvent, onBattery, onDisconnected);
}

export async function sendConfirmedCameraTest(
  instruction: number,
  data: Uint8Array,
  onEvent: EventHandler,
): Promise<void> {
  if (!connected) throw new Error('Connect to the glasses before running a camera test.');
  const packet = encodePacket({ instruction, data });
  log(onEvent, 'User confirmed camera test frame', bytesToHex(packet));
  await connected.writeCharacteristicWithResponseForService(
    GLASSES_SERVICE,
    COMMAND_CHARACTERISTIC,
    bytesToBase64(packet),
  );
  log(onEvent, 'Camera test frame written; response is unverified until tested on TK80121.');
}

export async function disconnectDevice(onEvent: EventHandler): Promise<void> {
  for (const subscription of subscriptions) subscription.remove();
  subscriptions = [];
  disconnectSubscription?.remove();
  disconnectSubscription = null;
  if (connected) {
    const id = connected.id;
    await connected.cancelConnection().catch(() => undefined);
    connected = null;
    log(onEvent, 'Disconnected by user', `device=${id}`);
  }
}

export async function getSavedDeviceId(): Promise<string | null> {
  return AsyncStorage.getItem('eyevue.lastDeviceId');
}
