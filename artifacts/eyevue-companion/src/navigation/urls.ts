export interface Destination {
  latitude?: number;
  longitude?: number;
  query?: string;
}

function assertCoordinate(value: number | undefined, label: string): number {
  if (value === undefined || !Number.isFinite(value)) {
    throw new Error(`${label} is required.`);
  }
  return value;
}

export function buildWazeUrls(destination: Destination): { app: string; web: string } {
  if (destination.query?.trim()) {
    const query = encodeURIComponent(destination.query.trim());
    return {
      app: `https://waze.com/ul?q=${query}`,
      web: `https://waze.com/ul?q=${query}&navigate=yes`,
    };
  }
  const latitude = assertCoordinate(destination.latitude, 'Latitude');
  const longitude = assertCoordinate(destination.longitude, 'Longitude');
  const coordinates = `${latitude},${longitude}`;
  return {
    app: `https://waze.com/ul?ll=${encodeURIComponent(coordinates)}&navigate=yes`,
    web: `https://waze.com/ul?ll=${encodeURIComponent(coordinates)}&navigate=yes`,
  };
}

export function buildOrganicMapsUrls(destination: Destination): { app: string; web: string } {
  const query = destination.query?.trim();
  if (query) {
    const coordinates = destination.latitude === undefined || destination.longitude === undefined
      ? ''
      : `&cll=${encodeURIComponent(`${assertCoordinate(destination.latitude, 'Latitude')},${assertCoordinate(destination.longitude, 'Longitude')}`)}`;
    return {
      app: `om://search?query=${encodeURIComponent(query)}${coordinates}`,
      web: `https://omaps.app/search?query=${encodeURIComponent(query)}${coordinates}`,
    };
  }
  const coordinates = `${assertCoordinate(destination.latitude, 'Latitude')},${assertCoordinate(destination.longitude, 'Longitude')}`;
  return {
    app: `om://v2/nav?destination=${encodeURIComponent(coordinates)}&mode=drive`,
    web: `https://omaps.app/v2/nav?destination=${encodeURIComponent(coordinates)}&mode=drive`,
  };
}
