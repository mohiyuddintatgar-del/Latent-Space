'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';

export interface MapMarkerPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  kind: 'user' | 'responder' | 'representative';
}

export interface MapTrail {
  id: string;
  points: [number, number][];
  color?: string;
}

interface LiveMapInnerProps {
  center: [number, number];
  markers: MapMarkerPoint[];
  trails?: MapTrail[];
  heightClassName?: string;
}

function createPinIcon(kind: MapMarkerPoint['kind'], label: string) {
  const bg =
    kind === 'user'
      ? '#D7263D'
      : kind === 'responder'
      ? '#D97706'
      : '#0B1F33';
  const ring =
    kind === 'user'
      ? 'rgba(215, 38, 61, 0.25)'
      : kind === 'responder'
      ? 'rgba(217, 119, 6, 0.25)'
      : 'rgba(11, 31, 51, 0.2)';
  const shortTag = label.slice(0, 12);

  return L.divIcon({
    className: 'safecircle-map-pin',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);position:relative;left:16px;top:16px;">
        <div style="width:26px;height:26px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 0 0 5px ${ring}, 0 2px 6px rgba(0,0,0,0.35);"></div>
        <span style="margin-top:4px;padding:1px 6px;border-radius:9999px;background:#0B1F33;color:#FAF9F6;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.25);">${shortTag}</span>
      </div>
    `,
  });
}

function FitMapToPoints({
  center,
  markers,
}: {
  center: [number, number];
  markers: MapMarkerPoint[];
}) {
  const map = useMap();
  const signature = markers
    .map((m) => `${m.id}:${m.lat.toFixed(4)},${m.lng.toFixed(4)}`)
    .join('|');

  useEffect(() => {
    if (markers.length === 0) {
      map.setView(center, 15, { animate: true });
      return;
    }
    if (markers.length === 1) {
      map.setView([markers[0].lat, markers[0].lng], 16, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: true });
  }, [map, center, signature, markers]);

  return null;
}

export default function LiveMapInner({
  center,
  markers,
  trails = [],
  heightClassName = 'h-64',
}: LiveMapInnerProps) {
  const icons = useMemo(() => {
    const map = new Map<string, L.DivIcon>();
    for (const m of markers) {
      map.set(`${m.id}-${m.kind}-${m.label}`, createPinIcon(m.kind, m.label));
    }
    return map;
  }, [markers]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border-2 border-[#0B1F33]/15 bg-[#E8ECEF] ${heightClassName}`}
    >
      <MapContainer
        center={center}
        zoom={15}
        scrollWheelZoom={false}
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitMapToPoints center={center} markers={markers} />

        {trails.map((trail) =>
          trail.points.length >= 2 ? (
            <Polyline
              key={trail.id}
              positions={trail.points}
              pathOptions={{
                color: trail.color ?? '#D7263D',
                weight: 4,
                opacity: 0.85,
              }}
            />
          ) : null
        )}

        {markers.map((m) => (
          <Marker
            key={m.id}
            position={[m.lat, m.lng]}
            icon={icons.get(`${m.id}-${m.kind}-${m.label}`)}
          >
            <Popup>
              <div className="text-sm font-bold text-[#0B1F33]">{m.label}</div>
              {m.sublabel ? (
                <div className="text-xs text-[#0B1F33]/75 mt-0.5">
                  {m.sublabel}
                </div>
              ) : null}
              <div className="text-[11px] text-[#0B1F33]/60 mt-1">
                {m.lat.toFixed(5)}, {m.lng.toFixed(5)}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
