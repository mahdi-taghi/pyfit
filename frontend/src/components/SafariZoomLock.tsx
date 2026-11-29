"use client";

import { useEffect } from "react";

export default function SafariZoomLock() {
  useEffect(() => {
    // WebKit can allow pinch zoom even when the viewport has a fixed scale.
    const preventZoom = (event: Event) => event.preventDefault();
    document.addEventListener("gesturestart", preventZoom, { passive: false });
    document.addEventListener("gesturechange", preventZoom, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", preventZoom);
      document.removeEventListener("gesturechange", preventZoom);
    };
  }, []);

  return null;
}
