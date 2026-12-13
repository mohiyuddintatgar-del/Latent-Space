import { useEffect, useRef, useState } from "react";
import type { Map as LeafMap, Marker, Polyline } from "leaflet";
import { LocateFixed, Minus, Plus, Layers } from "lucide-react";
import { useDemo } from "@/lib/store";
import { coords, LocationPoint } from "@/lib/engine";

const base: [number, number] = [12.9784, 77.6408];
const street =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200">
<defs><pattern id="blocks" width="94" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(-17)">
<rect width="94" height="72" fill="#43526b"/><rect x="2" y="2" width="90" height="68" rx="4" fill="#26354c"/>
<path d="M32 0v72M62 0v72M0 36h94" stroke="#33445f" stroke-width="2"/></pattern></defs>
<rect width="1200" height="1200" fill="url(#blocks)"/>
<path d="M400 460l96-28 27 84-96 28zM660 730l125-40 25 80-125 40zM290 700l78-26 20 65-78 26z" fill="#245f56"/>
<path id="roads" d="M0 810L1200 442M428 0L798 1200M0 575L1200 223M178 0L548 1200M653 0L1023 1200" stroke="#172338" stroke-width="14"/>
<use href="#roads" style="stroke:#71839b"/>
<path d="M0 810L1200 442M428 0L798 1200M0 575L1200 223M178 0L548 1200M653 0L1023 1200" stroke="#75859c" stroke-width="8"/>
<text x="600" y="528" fill="#d9deec" text-anchor="middle" font-family="sans-serif" font-size="13" letter-spacing="3">INDIRANAGAR</text></svg>`);

export function MapView({
  point,
  route = false,
}: {
  point?: LocationPoint | null;
  route?: boolean;
}) {
  const { m, online } = useDemo();
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<LeafMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const line = useRef<Polyline | null>(null);
  const [sat, setSat] = useState(true);
  const [status, setStatus] = useState("");
  const [selected, select] = useState("");
  const names = JSON.stringify(
    m.contacts.filter((c) => c.verified).map((c) => c.name),
  );
  const lat = point?.lat,
    lng = point?.lng;
  const current = useRef(base);
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    current.current = [lat, lng];
    marker.current?.setLatLng(current.current);

    if (line.current)
      line.current.setLatLngs([
        line.current.getLatLngs()[0] as import("leaflet").LatLng,
        current.current,
      ]);
  }, [lat, lng]);
  const enabled = !!point;
  useEffect(() => {
    const el = host.current;
    if (!enabled || !el) return;
    let disposed = false,
      cleanup = () => {};
    import("leaflet").then((L) => {
      if (disposed) return;
      const bounds = L.latLngBounds([12.966, 77.628], [12.991, 77.654]);
      const view = L.map(el, {
        zoomControl: false,
        attributionControl: false,
        minZoom: 14,
        maxZoom: 18,
        maxBounds: bounds,
        maxBoundsViscosity: 1,
        scrollWheelZoom: false,
      }).setView(current.current, 15);
      map.current = view;
      const resize = new ResizeObserver(() => view.invalidateSize());
      resize.observe(el);
      L.imageOverlay(
        street,
        [
          [12.9534, 77.6152],
          [13.0034, 77.6664],
        ],
        { zIndex: 0, pane: "tilePane" },
      ).addTo(view);
      let timer: ReturnType<typeof setTimeout> | undefined;
      if (sat && online) {
        setStatus("Loading imagery…");
        const layer = L.tileLayer(
          "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          { zIndex: 2, opacity: 0 },
        );
        let failed = false;
        const fallback = () => {
          if (disposed || failed) return;
          failed = true;
          clearTimeout(timer);
          view.removeLayer(layer);
          setSat(false);
          setStatus("Imagery unavailable · illustrated map");
        };
        timer = setTimeout(fallback, 9000);
        layer
          .on("tileerror", fallback)
          .on("load", () => {
            if (!failed && !disposed) {
              clearTimeout(timer);
              layer.setOpacity(1);
              setStatus("");
            }
          })
          .addTo(view);
      } else {
        setStatus((previous) =>
          previous.startsWith("Imagery unavailable")
            ? previous
            : "Illustrated map",
        );
        for (const [label, lat, lng] of [
          ["Police", 12.9827, 77.636],
          ["Hospital", 12.975, 77.645],
          ["Fire", 12.9749, 77.64],
        ] as const) {
          L.marker([lat, lng], {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: "facility",
              html: label,
              iconSize: [58, 20],
            }),
          }).addTo(view);
        }
      }
      const contacts: string[] = JSON.parse(names);
      function pin(
        pos: [number, number],
        name: string,
        style: string,
        initial: string,
      ) {
        const node = document.createElement("span");
        node.textContent = initial;
        const item = L.marker(pos, {
          title: name,
          alt: name,
          icon: L.divIcon({
            html: node,
            className: "geoPin " + style,
            iconSize: [34, 34],
          }),
        }).addTo(view);
        item.getElement()?.setAttribute("aria-label", name);
        item.on("click", () => {
          select(name);
          view.panTo(pos);
        });
        return item;
      }
      contacts.forEach((name, i) => {
        const angle = (2 * Math.PI * i) / contacts.length + 2.56;
        const pos: [number, number] = [
          base[0] - Math.sin(angle) * 0.0029,
          base[1] + Math.cos(angle) * 0.0036,
        ];
        pin(pos, name, "friend", name.slice(0, 1));
        if (i === 0 && route)
          line.current = L.polyline([pos, current.current], {
            color: "#78ffe1",
            weight: 4,
            dashArray: "7 6",
          }).addTo(view);
      });
      marker.current = pin(current.current, "Shared location", "here", "•");
      marker.current.off("click").on("click", () => {
        select("Shared location");
        view.panTo(current.current);
      });
      view.on("click", () => select(""));
      cleanup = () => {
        clearTimeout(timer);
        resize.disconnect();
        view.remove();
        map.current = null;
        line.current = null;
        marker.current = null;
      };
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [enabled, names, route, sat, online]);
  if (!point)
    return (
      <div className="card muted center">Location sharing unavailable</div>
    );
  return (
    <div className="geo" aria-label="Simulated circle locations">
      <div className="geoCanvas" ref={host} />
      <button
        className="layerBtn"
        disabled={!online}
        onClick={() => {
          setStatus("");
          setSat(!sat);
          select("");
        }}
      >
        <Layers size={16} />
        {!online ? "Offline" : sat ? "Illustration" : "Satellite"}
      </button>
      <div className="zoomBtns">
        <button aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          <Minus />
        </button>
        <button
          aria-label="Recenter"
          onClick={() => {
            map.current?.setView(current.current, 15);
            select("");
          }}
        >
          <LocateFixed />
        </button>
      </div>
      <div className="geoInfo" role="status">
        {selected || coords(point)}
        <small>{status || "Simulated positions"}</small>
      </div>
      {sat && online && !status && (
        <a
          className="credit"
          href="https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
          target="_blank"
          rel="noreferrer"
        >
          Imagery © Esri, Vantor, Earthstar Geographics
        </a>
      )}
    </div>
  );
}
