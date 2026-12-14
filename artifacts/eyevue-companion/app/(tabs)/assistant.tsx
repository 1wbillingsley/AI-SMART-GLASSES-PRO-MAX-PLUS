import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { createAudioPlayer } from 'expo-audio';
import { useCompanion } from '@/context/CompanionContext';
import { ActionButton, Card, Field, Notice, Page, SectionHeading, StatusPill } from '@/components/CompanionUI';
import { useColors } from '@/hooks/useColors';
import {
  useCompanionAnalyzePhoto,
  useCompanionChat,
  useCompanionSynthesizeVoice,
  useCompanionTranslate,
} from '@workspace/api-client-react';

export default function AssistantScreen() {
  const colors = useColors();
  const { settings, updateSettings } = useCompanion();
  const [input, setInput] = useState('');
  const [targetLanguage, setTargetLanguage] = useState(settings.targetLanguage);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [voiceState, setVoiceState] = useState('');
  const player = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const chat = useCompanionChat();
  const translate = useCompanionTranslate();
  const analyzePhoto = useCompanionAnalyzePhoto();
  const synthesizeVoice = useCompanionSynthesizeVoice();

  const requireConsent = (kind: 'cloud' | 'photo' | 'voice') => {
    const allowed = settings.cloudAIConsent && (kind === 'cloud' || (kind === 'photo' ? settings.photoAnalysisConsent : settings.voiceConsent));
    if (!allowed) {
      Alert.alert(
        'Consent needed',
        kind === 'photo'
          ? 'Enable cloud AI and photo-analysis consent in Settings before sending a selected photo.'
          : kind === 'voice'
            ? 'Enable cloud AI and voice consent in Settings before requesting speech.'
            : 'Enable cloud AI consent in Settings before sending text.',
      );
      return false;
    }
    if (!settings.apiOrigin.trim()) {
      setError('Add your HTTPS API origin in Settings before using cloud features.');
      return false;
    }
    return true;
  };

  const ask = async () => {
    setError('');
    if (!input.trim() || !requireConsent('cloud')) return;
    try {
      const response = await chat.mutateAsync({ data: { message: input.trim() } });
      setResult(response.text);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'The assistant request failed.');
    }
  };

  const translateText = async () => {
    setError('');
    if (!input.trim() || !requireConsent('cloud')) return;
    try {
      await updateSettings({ targetLanguage });
      const response = await translate.mutateAsync({ data: { text: input.trim(), targetLanguage: targetLanguage.trim() || 'English' } });
      setResult(response.text);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Translation failed.');
    }
  };

  const analyzeSelectedPhoto = async () => {
    setError('');
    if (!requireConsent('photo')) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Photo library permission was not granted. You can enable it in iPhone Settings.');
        return;
      }
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.65,
        allowsEditing: false,
      });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      if (!asset?.base64) throw new Error('The selected photo could not be read.');
      if (asset.base64.length > 7_000_000) throw new Error('Choose a smaller photo before uploading.');
      const mediaType = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
      const response = await analyzePhoto.mutateAsync({ data: { imageBase64: asset.base64, mediaType } });
      setResult(response.text);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Photo analysis failed.');
    }
  };

  const speak = async () => {
    setError('');
    if (!input.trim() || !requireConsent('voice')) return;
    try {
      setVoiceState('Generating speech…');
      const audio = await synthesizeVoice.mutateAsync({ data: { text: input.trim() } });
      const directory = FileSystem.cacheDirectory;
      if (!directory) throw new Error('A temporary audio directory is unavailable on this device.');
      const uri = `${directory}eyevue-voice-${Date.now()}.mp3`;
      await FileSystem.writeAsStringAsync(uri, audio.audioBase64, { encoding: FileSystem.EncodingType.Base64 });
      player.current?.remove();
      player.current = createAudioPlayer({ uri });
      player.current.play();
      setVoiceState('Speech generated and playing.');
    } catch (issue) {
      setVoiceState('');
      setError(issue instanceof Error ? issue.message : 'Speech generation failed.');
    }
  };

  const busy = chat.isPending || translate.isPending || analyzePhoto.isPending || synthesizeVoice.isPending;
  const hasConsent = settings.cloudAIConsent;

  return (
    <Page eyebrow="Assist / private by default" title="AI tools" subtitle="Text, photos, and speech leave this phone only after you enable the matching consent and choose an action." keyboard>
      <Card>
        <SectionHeading>Cloud AI consent <StatusPill label={hasConsent ? 'Enabled' : 'Off'} good={hasConsent} /></SectionHeading>
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>
          All cloud actions require the master consent in Settings. Photo analysis and voice also require their own separate consent. Providers receive only the content you submit for that action.
        </Text>
        {!hasConsent ? (
          <Notice title="Cloud actions are off">Open Settings to enable consent before sending text, photos, or speech requests.</Notice>
        ) : null}
      </Card>

      <Card>
        <SectionHeading>Ask or translate</SectionHeading>
        <Field
          label="Text"
          value={input}
          onChangeText={setInput}
          placeholder="Write a question or text to translate"
          multiline
          maxLength={4000}
          testID="assistant-input"
        />
        <Field
          label="Translate to"
          value={targetLanguage}
          onChangeText={setTargetLanguage}
          onBlur={() => updateSettings({ targetLanguage })}
          placeholder="English"
          testID="target-language"
        />
        <ActionButton title="Ask assistant" icon={<Feather name="message-circle" size={16} color={colors.primaryForeground} />} onPress={ask} loading={chat.isPending} disabled={busy || !input.trim()} testID="ask-assistant" />
        <ActionButton title="Translate text" icon={<Feather name="globe" size={16} color={colors.secondaryForeground} />} variant="secondary" onPress={translateText} loading={translate.isPending} disabled={busy || !input.trim()} testID="translate-text" />
        <ActionButton title="Create spoken audio" icon={<Feather name="volume-2" size={16} color={colors.secondaryForeground} />} variant="secondary" onPress={speak} loading={synthesizeVoice.isPending} disabled={busy || !input.trim()} testID="synthesize-voice" />
        {voiceState ? <Text style={[styles.helper, { color: colors.primary }]}>{voiceState}</Text> : null}
      </Card>

      <Card>
        <SectionHeading>Photo analysis</SectionHeading>
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>Choose a photo from your library only when you tap the button. The image is sent to OpenAI for a brief description and is not stored by this API.</Text>
        <ActionButton title="Choose a photo to analyze" icon={<Feather name="image" size={16} color={colors.secondaryForeground} />} variant="secondary" onPress={analyzeSelectedPhoto} loading={analyzePhoto.isPending} disabled={busy} testID="analyze-photo" />
      </Card>

      {result ? (
        <Card>
          <SectionHeading>Response</SectionHeading>
          <Text selectable style={[styles.resultText, { color: colors.foreground }]}>{result}</Text>
        </Card>
      ) : null}
      {error ? <Notice title="Request did not complete">{error}</Notice> : null}
      <Notice title="No offline AI claim" tone="info">
        AI, translation, photo analysis, and ElevenLabs speech need internet access and a configured backend. BLE diagnostics and navigation links are separate from these cloud services.
      </Notice>
    </Page>
  );
}

const styles = StyleSheet.create({
  helper: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  resultText: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 23 },
});
