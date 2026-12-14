import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { ActionButton, Card, Field, Notice, Page, SectionHeading, StatusPill } from '@/components/CompanionUI';
import { buildOrganicMapsUrls, buildWazeUrls } from '@/src/navigation/urls';

export default function MapsScreen() {
  const colors = useColors();
  const [query, setQuery] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [handoff, setHandoff] = useState('');

  const getDestination = () => {
    const lat = latitude.trim() ? Number(latitude) : undefined;
    const lon = longitude.trim() ? Number(longitude) : undefined;
    if ((lat === undefined) !== (lon === undefined)) throw new Error('Enter both latitude and longitude, or leave both empty.');
    if (lat !== undefined && (lat < -90 || lat > 90)) throw new Error('Latitude must be between -90 and 90.');
    if (lon !== undefined && (lon < -180 || lon > 180)) throw new Error('Longitude must be between -180 and 180.');
    if (!query.trim() && lat === undefined) throw new Error('Enter a place name or coordinates first.');
    return { query, latitude: lat, longitude: lon };
  };

  const openLink = async (appUrl: string, webUrl: string, label: string) => {
    try {
      await Linking.openURL(appUrl);
      setHandoff(`${label} opened. Map coverage depends on that app and its own downloaded maps.`);
    } catch {
      try {
        await Linking.openURL(webUrl);
        setHandoff(`${label} link opened in the available app or browser.`);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'The navigation link could not be opened.';
        setHandoff(message);
        Alert.alert('Could not open navigation', message);
      }
    }
  };

  const openWaze = () => {
    try {
      const urls = buildWazeUrls(getDestination());
      void openLink(urls.app, urls.web, 'Waze');
    } catch (error) {
      Alert.alert('Destination needed', error instanceof Error ? error.message : 'Check the destination.');
    }
  };

  const openOrganicMaps = () => {
    try {
      const urls = buildOrganicMapsUrls(getDestination());
      void openLink(urls.app, urls.web, 'Organic Maps');
    } catch (error) {
      Alert.alert('Destination needed', error instanceof Error ? error.message : 'Check the destination.');
    }
  };

  return (
    <Page eyebrow="Navigation handoff" title="Choose a map" subtitle="Waze is for online traffic. Organic Maps uses maps you already downloaded in that app.">
      <Card>
        <SectionHeading>Destination</SectionHeading>
        <Field label="Place or address" value={query} onChangeText={setQuery} placeholder="Example: Bridgetown, Barbados" testID="destination-query" />
        <View style={styles.coordinates}>
          <View style={styles.coordinateField}><Field label="Latitude" value={latitude} onChangeText={setLatitude} placeholder="13.0975" keyboardType="decimal-pad" testID="destination-latitude" /></View>
          <View style={styles.coordinateField}><Field label="Longitude" value={longitude} onChangeText={setLongitude} placeholder="-59.6167" keyboardType="decimal-pad" testID="destination-longitude" /></View>
        </View>
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>Coordinates are optional for search. Organic Maps opens its documented destination search when you enter a place name.</Text>
      </Card>

      <Card>
        <View style={styles.mapHeading}>
          <View style={[styles.mapIcon, { backgroundColor: colors.accent }]}><Feather name="navigation" size={19} color={colors.accentForeground} /></View>
          <View style={styles.mapTitleGroup}>
            <Text style={[styles.mapTitle, { color: colors.foreground }]}>Waze</Text>
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>Online traffic and route updates</Text>
          </View>
          <StatusPill label="Online" good />
        </View>
        <ActionButton title="Open destination in Waze" icon={<Feather name="arrow-up-right" size={16} color={colors.primaryForeground} />} onPress={openWaze} testID="open-waze" />
      </Card>

      <Card>
        <View style={styles.mapHeading}>
          <View style={[styles.mapIcon, { backgroundColor: colors.accent }]}><Feather name="map" size={19} color={colors.accentForeground} /></View>
          <View style={styles.mapTitleGroup}>
            <Text style={[styles.mapTitle, { color: colors.foreground }]}>Organic Maps</Text>
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>Offline maps already downloaded by you</Text>
          </View>
          <StatusPill label="Offline-ready" />
        </View>
        <View style={styles.regionRow}>
          {['USA', 'Barbados', 'Canada'].map((region) => (
            <View key={region} style={[styles.regionChip, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.regionText, { color: colors.secondaryForeground }]}>{region}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>These are your existing downloads. EYEVUE Companion does not download maps or change them. Offline coverage depends on the maps present in Organic Maps.</Text>
        <ActionButton title="Open destination in Organic Maps" icon={<Feather name="arrow-up-right" size={16} color={colors.primaryForeground} />} onPress={openOrganicMaps} testID="open-organic-maps" />
      </Card>

      {handoff ? <Notice title="Navigation result" tone="info">{handoff}</Notice> : null}
      <Notice title="Navigation app required" tone="info">
        If a map app is not installed, iOS may open its web link instead. This app does not replace or copy either map application's routing or downloads.
      </Notice>
    </Page>
  );
}

const styles = StyleSheet.create({
  coordinates: { flexDirection: 'row', gap: 10 },
  coordinateField: { flex: 1 },
  helper: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  mapHeading: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  mapIcon: { alignItems: 'center', borderRadius: 14, height: 42, justifyContent: 'center', width: 42 },
  mapTitleGroup: { flex: 1, gap: 3 },
  mapTitle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  regionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  regionChip: { borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7 },
  regionText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
});
