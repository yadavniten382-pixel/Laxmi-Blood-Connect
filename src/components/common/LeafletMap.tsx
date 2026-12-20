import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerItem {
  id: string;
  title: string;
  subtitle: string;
  contact?: string;
  latitude?: number | null;
  longitude?: number | null;
  typeLabel?: string;
}

export function LeafletMap({
  items,
  heightClass = 'h-[420px]',
}: {
  items: MapMarkerItem[];
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: [27.7172, 85.324],
        zoom: 7,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = L.layerGroup().addTo(map);

    const validItems = items.filter(
      (i) => typeof i.latitude === 'number' && typeof i.longitude === 'number'
    );

    const bounds: L.LatLngTuple[] = [];
    for (const item of validItems) {
      const lat = item.latitude as number;
      const lng = item.longitude as number;
      bounds.push([lat, lng]);

      const marker = L.circleMarker([lat, lng], {
        radius: 8,
        fillColor: '#D62828',
        color: '#A4161A',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'text-sm space-y-1';
      const titleEl = document.createElement('div');
      titleEl.className = 'font-semibold text-[#252525]';
      titleEl.textContent = item.title;
      const subEl = document.createElement('div');
      subEl.className = 'text-xs text-gray-600';
      subEl.textContent = item.subtitle;
      popupEl.appendChild(titleEl);
      if (item.typeLabel) {
        const typeEl = document.createElement('div');
        typeEl.className = 'text-xs font-medium text-[#D62828]';
        typeEl.textContent = item.typeLabel;
        popupEl.appendChild(typeEl);
      }
      popupEl.appendChild(subEl);
      if (item.contact) {
        const contactEl = document.createElement('div');
        contactEl.className = 'text-xs font-medium text-gray-800';
        contactEl.textContent = `Tel: ${item.contact}`;
        popupEl.appendChild(contactEl);
      }

      marker.bindPopup(popupEl);
      marker.addTo(layerGroup);
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    }

    return () => {
      layerGroup.remove();
    };
  }, [items]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}
