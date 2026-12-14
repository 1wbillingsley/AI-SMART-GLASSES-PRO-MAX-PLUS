import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { Device } from 'react-native-ble-plx';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { ActionButton, Card, Notice, Page, SectionHeading, StatusPill } from '@/components/CompanionUI';
import {
  connectToDevice,
  disconnectDevice,
  getSavedDeviceId,
  isEyEvueCandidate,
  reconnectToLastDevice,
  scanForDevices,
  sendConfirmedCameraTest,
  stopScanning,
  type BleEvent,
} from '@/src/device/ble';
import { bytesToHex, encodePacket, parseHexBytes } from '@/src/protocol/packet';
import { useCompanion } from '@/context/CompanionContext';

export default function GlassesScreen() {
  const colors = useColors();
  const router = useRouter();
  const { settings } = useCompanion();
  const [devices, setDevices] = useState<Device[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<Device | null>(null);
  const [battery, setBattery] = useState<number | null>(null);
  const [savedDeviceId, setSavedDeviceId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [working, setWorking] = useState(false);
  const [logs, setLogs] = useState<BleEvent[]>([]);

  const addLog = useCallback((event: BleEvent) => {
    setLogs((current) => [event, ...current].slice(0, 80));
  }, []);

  useEffect(() => {
    getSavedDeviceId().then(setSavedDeviceId).catch(() => setSavedDeviceId(null));
    return () => {
      stopScanning();
    };
  }, []);

  const beginScan = async () => {
    setDevices([]);
    setScanning(true);
    try {
      await scanForDevices((device) => {
        setDevices((current) => current.some((item) => item.id === device.id) ? current : [...current, device]);
      }, addLog);
      setTimeout(() => {
        stopScanning(addLog).catch(() => undefined);
        setScanning(false);
      }, 12000);
    } catch (error) {
      setScanning(false);
      addLog({ at: new Date().toLocaleTimeString(), label: 'Scan unavailable', raw: error instanceof Error ? error.message : String(error) });
      Alert.alert('Bluetooth unavailable', error instanceof Error ? error.message : 'The native BLE service is unavailable.');
    }
  };

  const connect = async (device: Device) => {
    const perform = async () => {
      setWorking(true);
      try {
        const linked = await connectToDevice(device, addLog, setBattery, () => {
          setConnectedDevice(null);
          setBattery(null);
        });
        setConnectedDevice(linked);
        setSavedDeviceId(linked.id);
      } catch (error) {
        addLog({ at: new Date().toLocaleTimeString(), label: 'Connection failed', raw: error instanceof Error ? error.message : String(error) });
        Alert.alert('Connection failed', error instanceof Error ? error.message : 'The device could not be connected.');
      } finally {
        setWorking(false);
      }
    };
    Alert.alert(
      isEyEvueCandidate(device) ? 'Connect to glasses?' : 'Device name not verified',
      'Connection only reads battery information and subscribes to diagnostic notifications. No camera or control command is sent.',
      [{ text: 'Not now', style: 'cancel' }, { text: 'Connect', onPress: () => { void perform(); } }],
    );
  };

  const reconnect = async () => {
    setWorking(true);
    try {
      const linked = await reconnectToLastDevice(addLog, setBattery, () => {
        setConnectedDevice(null);
        setBattery(null);
      });
      setConnectedDevice(linked);
    } catch (error) {
      addLog({ at: new Date().toLocaleTimeString(), label: 'Reconnect failed', raw: error instanceof Error ? error.message : String(error) });
      Alert.alert('Reconnect unavailable', error instanceof Error ? error.message : 'Could not reconnect.');
    } finally {
      setWorking(false);
    }
  };

  const disconnect = async () => {
    await disconnectDevice(addLog);
    setConnectedDevice(null);
    setBattery(null);
  };

  const cameraTest = () => {
    try {
      const instruction = parseHexBytes(settings.cameraInstructionHex);
      const data = parseHexBytes(settings.cameraDataHex);
      if (instruction.length !== 1) throw new Error('Add exactly one documented instruction byte in Settings first.');
      const frame = bytesToHex(encodePacket({ instruction: instruction[0]!, data }));
      Alert.alert(
        'Confirm camera test',
        `This will send the configured bytes to AA13 now. The packet format and command are unverified for this exact TK80121 unit.\n\nFrame: ${frame}\n\nContinue only with a documented, non-destructive camera test.`,
        [
          { text: 'Do not send', style: 'cancel' },
          {
            text: 'Send test frame',
            style: 'destructive',
            onPress: () => {
              sendConfirmedCameraTest(instruction[0]!, data, addLog)
                .catch((error: unknown) => Alert.alert('Camera test failed', error instanceof Error ? error.message : String(error)));
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert('Camera test not configured', error instanceof Error ? error.message : 'Check the test bytes in Settings.');
    }
  };

  const candidateName = (device: Device) => device.localName ?? device.name ?? 'Unnamed BLE device';
  const compatibilityLabel = (device: Device) => isEyEvueCandidate(device) ? 'Name matches' : 'Unverified device';

  return (
    <Page eyebrow="EYEVUE / CY03-71AA" title="Glasses" subtitle="Connect only when you are ready. Diagnostics never trigger a camera action.">
      <Notice title="Compatibility has not been confirmed">
        Built for device type TK80121, hardware V2, firmware/Bluetooth V1.5.7, companion app 3.3.8. The exact unit and packet framing still need physical-device testing.
      </Notice>

      <Card>
        <SectionHeading trailing={<StatusPill label={connectedDevice ? 'Connected' : 'Not connected'} good={!!connectedDevice} />}>
          Device link
        </SectionHeading>
        <Text style={[styles.deviceModel, { color: colors.foreground }]}>{connectedDevice?.name ?? 'EYEVUE CY03-71AA'}</Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          {connectedDevice ? `Bluetooth ID ${connectedDevice.id}` : 'Battery and notification monitoring start only after you connect.'}
        </Text>
        {connectedDevice ? (
          <View style={styles.batteryLine}>
            <Feather name="battery" size={18} color={colors.primary} />
            <Text style={[styles.batteryText, { color: colors.foreground }]}>
              {battery === null ? 'Battery level unavailable' : `${battery}% battery`}
            </Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <ActionButton title={scanning ? 'Scanning nearby' : 'Scan for glasses'} icon={<Feather name="radio" size={17} color={colors.primaryForeground} />} onPress={beginScan} loading={scanning} disabled={!!connectedDevice} testID="scan-glasses" />
          {savedDeviceId && !connectedDevice ? (
            <ActionButton title="Reconnect to last device" icon={<Feather name="rotate-cw" size={16} color={colors.secondaryForeground} />} variant="secondary" onPress={reconnect} loading={working} testID="reconnect-glasses" />
          ) : null}
          {connectedDevice ? (
            <ActionButton title="Disconnect" icon={<Feather name="x-circle" size={16} color={colors.destructiveForeground} />} variant="danger" onPress={disconnect} testID="disconnect-glasses" />
          ) : null}
        </View>
      </Card>

      {devices.length ? (
        <Card>
          <SectionHeading>Nearby devices</SectionHeading>
          {devices.map((device) => (
            <Pressable
              key={device.id}
              accessibilityRole="button"
              testID={`ble-device-${device.id}`}
              disabled={working}
              onPress={() => connect(device)}
              style={({ pressed }) => [styles.deviceRow, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.deviceCopy}>
                <Text style={[styles.deviceName, { color: colors.foreground }]}>{candidateName(device)}</Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>{device.id} · {compatibilityLabel(device)}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Card>
        <SectionHeading trailing={<StatusPill label="User confirmation required" />}>Camera test</SectionHeading>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          No test command is preloaded. Enter only the documented safe test bytes in Settings, then confirm before sending.
        </Text>
        <ActionButton title="Review and confirm test" icon={<Feather name="camera" size={16} color={colors.primaryForeground} />} onPress={cameraTest} disabled={!connectedDevice} testID="camera-test" />
      </Card>

      <Card>
        <SectionHeading trailing={<Pressable testID="clear-ble-logs" onPress={() => setLogs([])}><Text style={[styles.clearText, { color: colors.primary }]}>Clear</Text></Pressable>}>
          Raw BLE log
        </SectionHeading>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>Session-only diagnostics. No logs are uploaded.</Text>
        {logs.length === 0 ? (
          <Text style={[styles.logLine, { color: colors.mutedForeground }]}>No BLE events yet. Start a scan to record raw advertisements.</Text>
        ) : logs.slice(0, 14).map((event, index) => (
          <View key={`${event.at}-${index}`} style={[styles.logEvent, { borderColor: colors.border }]}>
            <Text style={[styles.logMeta, { color: colors.primary }]}>{event.at} · {event.label}</Text>
            {event.raw ? <Text selectable style={[styles.logLine, { color: colors.foreground }]}>{event.raw}</Text> : null}
          </View>
        ))}
      </Card>

      <Pressable onPress={() => router.push('/settings')} style={styles.linkRow}>
        <Text style={[styles.linkText, { color: colors.primary }]}>Set up documented camera-test bytes in Settings</Text>
        <Feather name="arrow-up-right" size={15} color={colors.primary} />
      </Pressable>
    </Page>
  );
}

const styles = StyleSheet.create({
  deviceModel: { fontFamily: 'Inter_700Bold', fontSize: 21, marginTop: 2 },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  actions: { gap: 9, marginTop: 2 },
  batteryLine: { alignItems: 'center', flexDirection: 'row', gap: 8, paddingVertical: 2 },
  batteryText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  deviceRow: { alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 12, justifyContent: 'space-between', paddingVertical: 13 },
  deviceCopy: { flex: 1, gap: 4 },
  deviceName: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  clearText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  logEvent: { borderTopWidth: StyleSheet.hairlineWidth, gap: 4, paddingTop: 9 },
  logMeta: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  logLine: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 10, lineHeight: 15 },
  linkRow: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 7, paddingVertical: 4 },
  linkText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
