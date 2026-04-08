const STORAGE_KEY = "wz:nearby-opps-first";
export const NEARBY_PREF_QUERY_KEY = ["preferences", "nearby-opps-first"];

export const getStoredNearbyPreference = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "1" || raw === "true";
  } catch (error) {
    return false;
  }
};

export const setStoredNearbyPreference = (value) => {
  const normalized = Boolean(value);
  try {
    localStorage.setItem(STORAGE_KEY, normalized ? "1" : "0");
  } catch (error) {
    // ignore storage errors (private mode, etc.)
  }
  return normalized;
};

export const syncNearbyPreferenceWithStorage = (queryClient) => {
  if (typeof window === "undefined" || !queryClient) return () => {};

  const handler = (event) => {
    if (event.key === STORAGE_KEY) {
      queryClient.setQueryData(NEARBY_PREF_QUERY_KEY, getStoredNearbyPreference());
    }
  };

  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
};

export const hasUserLocation = (user) =>
  Boolean(
    user &&
    user.location &&
    Array.isArray(user.location.coordinates) &&
    user.location.coordinates.length >= 2
  );

const haversine = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371e3; // metres
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) *
    Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const sortOpportunitiesByPreference = (opportunities, user, preferNearby) => {
  const raw = Array.isArray(opportunities) ? opportunities.slice() : [];
  if (!preferNearby) {
    const toTime = (item) => {
      const candidate = item?.createdAt || item?.created_at || item?.updatedAt;
      const ts = candidate ? new Date(candidate).getTime() : NaN;
      return Number.isNaN(ts) ? 0 : ts;
    };
    raw.sort((a, b) => toTime(b) - toTime(a));
    return raw;
  }
  if (!hasUserLocation(user)) return raw;

  const userLat = user.location.coordinates[1];
  const userLon = user.location.coordinates[0];

  const withDistances = raw.map((opp) => {
    const coords = opp?.location?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      const [lat, lon] = coords;
      try {
        const d = haversine(Number(userLat), Number(userLon), Number(lat), Number(lon));
        return { ...opp, __distance: d };
      } catch (error) {
        return { ...opp, __distance: Infinity };
      }
    }
    return { ...opp, __distance: Infinity };
  });

  withDistances.sort((a, b) => (a.__distance || Infinity) - (b.__distance || Infinity));
  return withDistances;
};
