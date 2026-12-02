"use client";

import { useEffect } from "react";

/** Mémorise que le visiteur a déjà vu la page de découverte (6 mois). */
export function SeenMarker() {
  useEffect(() => {
    try {
      document.cookie = "av_seen=1; path=/; max-age=15552000; samesite=lax";
    } catch {
      /* ignoré */
    }
  }, []);
  return null;
}
