'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export function LiveMap({ userLat, userLng, sharing }: {
  userLat?: number | null;
  userLng?: number | null;
  sharing: boolean;
}) {
  if (!sharing || userLat == null || userLng == null) {
    return <div className="grid h-full place-items-center rounded-2xl bg-slate-900 text-slate-100">
      {sharing ? 'Location unavailable' : 'Location hidden'}
    </div>;
  }
  return <LocationMap lat={userLat} lng={userLng} />;
}

function LocationMap({ lat, lng }: { lat: number; lng: number }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  useEffect(() => {
    const instance = L.map(host.current!, { zoomControl: false });
    map.current = instance;
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    }).addTo(instance);
    return () => {
      instance.remove();
      marker.current = null;
      map.current = null;
    };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    map.current.setView([lat, lng], 15);
    if (marker.current) marker.current.setLatLng([lat, lng]);
    else marker.current = L.circleMarker([lat, lng], {
      radius: 9, color: '#fff', fillColor: '#e11d48', fillOpacity: 1,
    }).addTo(map.current);
  }, [lat, lng]);
  return <div ref={host} className="relative z-0 h-full min-h-56 overflow-hidden rounded-2xl" />;
}
