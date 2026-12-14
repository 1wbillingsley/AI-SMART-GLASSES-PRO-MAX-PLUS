import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { useCompanion } from '@/context/CompanionContext';
import { ActionButton, Card, Field, Notice, Page, SectionHeading, ToggleRow } from '@/components/CompanionUI';
import { useColors } from '@/hooks/useColors';
import { setBaseUrl, useHealthCheck } from '@workspace/api-client-react';

const ROADGUARDIAN_SECRET_KEY = 'eyevue.roadguardian.credential';

function normalizeOrigin(value: string): string {
  const origin = value.trim().replace(/\/+$/, '');
  if (!origin) throw new Error('Enter your API origin first.');
  const parsed = new URL(origin);
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('Use HTTPS for a hosted API.');
  }
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('Enter only the API origin, without a path or query.');
  }
  return origin;
}

export default function SettingsScreen() {
  const colors = useColors();
  const { settings, updateSettings, eraseLocalSettings, saveError } = useCompanion();
  const [backendResult, setBackendResult] = useState('');
  const [roadGuardianResult, setRoadGuardianResult] = useState('');
  const [credential, setCredential] = useState('');
  const [credentialSaved, setCredentialSaved] = useState(false);
  const [testingBackend, setTestingBackend] = useState(false);
  const [testingRoadGuardian, setTestingRoadGuardian] = useState(false);
  const [busy, setBusy] = useState(false);
  const health = useHealthCheck({ query: { enabled: false, retry: false } });

  useEffect(() => {
    SecureStore.getItemAsync(ROADGUARDIAN_SECRET_KEY)
      .then((value) => setCredentialSaved(!!value))
      .catch(() => setCredentialSaved(false));
  }, []);

  const testBackend = async () => {
    setBackendResult('');
    try {
      const origin = normalizeOrigin(settings.apiOrigin);
      setBaseUrl(origin);
      setTestingBackend(true);
      const response = await health.refetch();
      if (response.error) throw response.error;
      setBackendResult(`API returned status: ${response.data?.status ?? 'unknown'}.`);
    } catch (error) {
      setBackendResult(error instanceof Error ? error.message : 'API health check failed.');
    } finally {
      setTestingBackend(false);
    }
  };

  const saveCredential = async () => {
    try {
      if (credential.trim()) {
        await SecureStore.setItemAsync(ROADGUARDIAN_SECRET_KEY, credential.trim());
        setCredential('');
        setCredentialSaved(true);
      } else {
        await SecureStore.deleteItemAsync(ROADGUARDIAN_SECRET_KEY);
        setCredentialSaved(false);
      }
      Alert.alert('Credential updated', 'The optional connector credential is stored in this device’s secure storage.');
    } catch {
      Alert.alert('Could not save credential', 'Secure storage is not available on this device.');
    }
  };

  const testRoadGuardian = async () => {
    setRoadGuardianResult('');
    const url = settings.roadGuardianUrl.trim();
    if (!url) {
      setRoadGuardianResult('Not configured. Add the exact endpoint supplied by RoadGuardian.');
      return;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
        throw new Error('Use HTTPS for the RoadGuardian endpoint.');
      }
      setTestingRoadGuardian(true);
      const headers: Record<string, string> = {};
      if (settings.roadGuardianBody.trim()) headers['Content-Type'] = 'application/json';
      const storedCredential = await SecureStore.getItemAsync(ROADGUARDIAN_SECRET_KEY);
      if (storedCredential && settings.roadGuardianHeaderName.trim()) {
        headers[settings.roadGuardianHeaderName.trim()] = storedCredential;
      }
      const response = await fetch(url, {
        method: settings.roadGuardianMethod,
        headers,
        ...(settings.roadGuardianMethod === 'POST' && settings.roadGuardianBody.trim()
          ? { body: settings.roadGuardianBody }
          : {}),
        signal: AbortSignal.timeout(12000),
      });
      setRoadGuardianResult(`Received HTTP ${response.status} ${response.statusText || ''}. This confirms only an HTTP response, not RoadGuardian API compatibility.`);
    } catch (error) {
      setRoadGuardianResult(error instanceof Error ? error.message : 'The endpoint did not respond.');
    } finally {
      setTestingRoadGuardian(false);
    }
  };

  const eraseData = () => {
    Alert.alert(
      'Erase local app data?',
      'This removes saved settings, cloud consent choices, the last BLE device ID, and the stored RoadGuardian credential from this phone.',
      [
        { text: 'Keep data', style: 'cancel' },
        {
          text: 'Erase local data',
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            Promise.all([eraseLocalSettings(), SecureStore.deleteItemAsync(ROADGUARDIAN_SECRET_KEY)])
              .then(() => {
                setCredentialSaved(false);
                setCredential('');
                setBackendResult('');
                setRoadGuardianResult('');
              })
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  return (
    <Page eyebrow="Control & privacy" title="Settings" subtitle="Cloud services start off. Keep provider credentials on the server whenever possible." keyboard>
      <Card>
        <SectionHeading>Cloud consent</SectionHeading>
        <ToggleRow
          title="Allow cloud AI requests"
          description="Required before sending text to OpenAI."
          value={settings.cloudAIConsent}
          onValueChange={(cloudAIConsent) => updateSettings({ cloudAIConsent })}
          testID="consent-cloud-ai"
        />
        <ToggleRow
          title="Allow photo analysis"
          description="Photos are sent only after you select one and request analysis."
          value={settings.photoAnalysisConsent}
          onValueChange={(photoAnalysisConsent) => updateSettings({ photoAnalysisConsent })}
          testID="consent-photo-analysis"
        />
        <ToggleRow
          title="Allow generated voice"
          description="Text is sent to your configured ElevenLabs backend when you request speech."
          value={settings.voiceConsent}
          onValueChange={(voiceConsent) => updateSettings({ voiceConsent })}
          testID="consent-voice"
        />
        <Notice title="Data handling" tone="info">
          BLE logs and map preferences stay on this phone. AI text and selected photos are sent only after consent and a direct action. Provider API keys belong in the backend secret manager, never in this app.
        </Notice>
      </Card>

      <Card>
        <SectionHeading>Backend connection</SectionHeading>
        <Field
          label="HTTPS API origin"
          value={settings.apiOrigin}
          onChangeText={(apiOrigin) => updateSettings({ apiOrigin })}
          placeholder="https://your-service.onrender.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          hint="Use the base origin only. The app adds its documented /api routes."
          testID="backend-origin"
        />
        <ActionButton title="Test API health" icon={<Feather name="activity" size={16} color={colors.primaryForeground} />} onPress={testBackend} loading={testingBackend} testID="test-backend" />
        {backendResult ? <Text style={[styles.result, { color: colors.foreground }]}>{backendResult}</Text> : null}
      </Card>

      <Card>
        <SectionHeading>RoadGuardian connector</SectionHeading>
        <Notice title="No endpoint is assumed" tone="info">
          RoadGuardian has not supplied an endpoint or request format here. Add the exact URL and method they gave you. A successful HTTP response alone does not prove integration compatibility.
        </Notice>
        <Field
          label="Exact RoadGuardian endpoint"
          value={settings.roadGuardianUrl}
          onChangeText={(roadGuardianUrl) => updateSettings({ roadGuardianUrl })}
          placeholder="Paste the endpoint provided by RoadGuardian"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          testID="roadguardian-url"
        />
        <View style={styles.methodRow}>
          {(['GET', 'POST'] as const).map((method) => (
            <ActionButton
              key={method}
              title={method}
              variant={settings.roadGuardianMethod === method ? 'primary' : 'secondary'}
              onPress={() => updateSettings({ roadGuardianMethod: method })}
              testID={`roadguardian-method-${method.toLowerCase()}`}
            />
          ))}
        </View>
        {settings.roadGuardianMethod === 'POST' ? (
          <Field
            label="Optional JSON body"
            value={settings.roadGuardianBody}
            onChangeText={(roadGuardianBody) => updateSettings({ roadGuardianBody })}
            placeholder="Leave empty unless RoadGuardian provided a body"
            multiline
            autoCapitalize="none"
            testID="roadguardian-body"
          />
        ) : null}
        <Field
          label="Optional credential header name"
          value={settings.roadGuardianHeaderName}
          onChangeText={(roadGuardianHeaderName) => updateSettings({ roadGuardianHeaderName })}
          placeholder="Use the header name from RoadGuardian docs"
          autoCapitalize="none"
          autoCorrect={false}
          testID="roadguardian-header"
        />
        <Field
          label="Optional credential"
          value={credential}
          onChangeText={setCredential}
          placeholder={credentialSaved ? 'Saved securely; leave blank to keep it' : 'Enter only if RoadGuardian requires it'}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          testID="roadguardian-credential"
        />
        <ActionButton title="Save secure credential" icon={<Feather name="lock" size={16} color={colors.secondaryForeground} />} variant="secondary" onPress={saveCredential} testID="save-roadguardian-credential" />
        <ActionButton title="Test configured endpoint" icon={<Feather name="external-link" size={16} color={colors.primaryForeground} />} onPress={testRoadGuardian} loading={testingRoadGuardian} disabled={!settings.roadGuardianUrl.trim()} testID="test-roadguardian" />
        {roadGuardianResult ? <Text style={[styles.result, { color: colors.foreground }]}>{roadGuardianResult}</Text> : null}
      </Card>

      <Card>
        <SectionHeading>Camera test setup</SectionHeading>
        <Notice title="Only use verified safe camera bytes">
          The protocol length semantics and sample packets are not confirmed on this exact TK80121. Do not enter DFU, firmware update, factory reset, or destructive commands.
        </Notice>
        <Field
          label="Documented camera-test instruction byte"
          value={settings.cameraInstructionHex}
          onChangeText={(cameraInstructionHex) => updateSettings({ cameraInstructionHex })}
          placeholder="Empty until confirmed in the device protocol"
          autoCapitalize="characters"
          autoCorrect={false}
          testID="camera-instruction"
        />
        <Field
          label="Documented camera-test data bytes"
          value={settings.cameraDataHex}
          onChangeText={(cameraDataHex) => updateSettings({ cameraDataHex })}
          placeholder="Optional hexadecimal byte pairs"
          autoCapitalize="characters"
          autoCorrect={false}
          testID="camera-data"
        />
        <Text style={[styles.result, { color: colors.mutedForeground }]}>
          These bytes are saved on this phone. The app shows the full frame and asks again before sending it.
        </Text>
      </Card>

      <Card>
        <SectionHeading>Device and map compatibility</SectionHeading>
        <InfoLine label="Glasses" value="EYEVUE CY03-71AA · TK80121 · Hardware V2" />
        <InfoLine label="Firmware / companion" value="V1.5.7 · companion app 3.3.8" />
        <InfoLine label="Offline maps" value="Organic Maps downloads managed by you: USA, Barbados, Canada" />
        <Text style={[styles.result, { color: colors.mutedForeground }]}>
          Offline AI is not included. Bluetooth requires a native iOS build and the glasses still need physical testing.
        </Text>
      </Card>

      <Card>
        <SectionHeading>Local data</SectionHeading>
        {saveError ? <Text style={[styles.result, { color: colors.destructive }]}>{saveError}</Text> : null}
        <ActionButton title="Erase app settings and saved device" icon={<Feather name="trash-2" size={16} color={colors.destructiveForeground} />} variant="danger" onPress={eraseData} loading={busy} testID="erase-local-data" />
        <Text style={[styles.result, { color: colors.mutedForeground }]}>This does not erase or modify maps downloaded inside Organic Maps.</Text>
      </Card>
    </Page>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={[styles.infoRow, { borderColor: colors.border }]}>
      <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  result: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  methodRow: { flexDirection: 'row', gap: 9 },
  infoRow: { borderTopWidth: StyleSheet.hairlineWidth, gap: 4, paddingTop: 10 },
  infoLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'uppercase' },
  infoValue: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19 },
});
