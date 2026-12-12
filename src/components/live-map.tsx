// Leaflet Live Map component (dynamic import with ssr:false)
'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export function LiveMap({
  userLat,
  userLng,
  responders = [],
  representativeLat,
  representativeLng,
  sharing = true,
}: {
  userLat: number;
  userLng: number;
  responders?: Array<{ lat?: number; lng?: number; name: string; status: string }>;
  representativeLat?: number;
  representativeLng?: number;
  sharing?: boolean;
}) {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([userLat, userLng], 15);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
      }).addTo(mapRef.current);
    } else {
      mapRef.current.setView([userLat, userLng]);
    }
  }, [userLat, userLng]);

  return (
    <div className="relative w-full h-full min-h-[280px] rounded-2xl overflow-hidden border border-white/10 shadow-inner">
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      {!sharing && (
        <div className="absolute inset-0 bg-[#0B1020]/90 backdrop-blur-md z-10 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mb-3">
            🔒
          </div>
          <h4 className="text-white font-bold text-base mb-1">Location Hidden</h4>
          <p className="text-slate-400 text-xs max-w-[220px]">
            User has stopped sharing location coordinates with responders.
          </p>
        </div>
      )}
    </div>
  );
}
