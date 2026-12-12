'use client';

import dynamic from 'next/dynamic';
import type { MapMarkerPoint, MapTrail } from './live-map-inner';

const LiveMapInner = dynamic(() => import('./live-map-inner'), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center rounded-2xl border-2 border-[#0B1F33]/15 bg-[#E9ECEF] text-sm font-bold text-[#0B1F33]/70">
      Loading OpenStreetMap view…
    </div>
  ),
});

export type { MapMarkerPoint, MapTrail };

export function LiveMap(props: {
  center: [number, number];
  markers: MapMarkerPoint[];
  trails?: MapTrail[];
  heightClassName?: string;
}) {
  return <LiveMapInner {...props} />;
}
