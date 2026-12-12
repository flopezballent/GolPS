import type { GeoFix, LocationError, LocationSource } from "@golps/core";

/** Implementación web de LocationSource sobre navigator.geolocation. */
export const browserLocationSource: LocationSource = {
  watch(onFix, onError) {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      onError({ code: "unsupported" });
      return () => {};
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const fix: GeoFix = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyM: pos.coords.accuracy,
          timestamp: pos.timestamp,
        };
        onFix(fix);
      },
      (err) => {
        const code: LocationError["code"] =
          err.code === err.PERMISSION_DENIED ? "permission_denied" : err.code === err.TIMEOUT ? "timeout" : "unavailable";
        onError({ code, message: err.message });
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  },
};
