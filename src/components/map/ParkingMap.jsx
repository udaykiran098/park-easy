import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const INDIA_CENTER = [20.5937, 78.9629];

export function ParkingMap({
  spaces = [],
  center = null,
  selectedId = null,
  onSelectSpace,
  pickerMode = false,
  pinnedLocation = null,
  onPinChange,
  heightClass = 'h-[420px]',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const pickerMarkerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = pinnedLocation
      ? [pinnedLocation.lat, pinnedLocation.lng]
      : center
      ? [center.lat, center.lng]
      : INDIA_CENTER;
    const initialZoom = pinnedLocation || center ? 13 : 5;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);

    if (pickerMode) {
      map.on('click', (e) => {
        if (onPinChange) onPinChange({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, [pickerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    map.setView([center.lat, center.lng], center.zoom || 13, { animate: true });
  }, [center?.lat, center?.lng, center?.zoom]);

  // Picker marker for owner listing step
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode) return;
    if (!pinnedLocation) return;

    const pinIcon = L.divIcon({
      className: '',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#15803d;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(15,81,50,0.45);"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    if (!pickerMarkerRef.current) {
      const m = L.marker([pinnedLocation.lat, pinnedLocation.lng], {
        draggable: true,
        icon: pinIcon,
      }).addTo(map);
      m.on('dragend', () => {
        const pos = m.getLatLng();
        if (onPinChange) onPinChange({ lat: pos.lat, lng: pos.lng });
      });
      pickerMarkerRef.current = m;
    } else {
      pickerMarkerRef.current.setLatLng([pinnedLocation.lat, pinnedLocation.lng]);
    }
  }, [pickerMode, pinnedLocation?.lat, pinnedLocation?.lng, onPinChange]);

  // Price pin markers for search map
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer || pickerMode) return;

    layer.clearLayers();
    const bounds = [];

    for (const s of spaces) {
      if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
      const isSelected = selectedId === s.id;
      const priceLabel = `₹${s.displayRate ?? s.hourlyRate ?? 0}/h`;
      const icon = L.divIcon({
        className: '',
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;padding:4px 10px;border-radius:9999px;font-family:Inter,sans-serif;font-size:12px;font-weight:700;white-space:nowrap;border:2px solid ${
          isSelected ? '#ffffff' : '#0f5132'
        };background:${isSelected ? '#0f5132' : '#15803d'};color:#ffffff;box-shadow:0 4px 12px rgba(20,40,29,0.28);transform:${
          isSelected ? 'scale(1.1)' : 'scale(1)'
        };transition:transform 120ms ease;">${priceLabel}</div>`,
        iconSize: [64, 28],
        iconAnchor: [32, 14],
      });

      const marker = L.marker([s.lat, s.lng], { icon });
      marker.on('click', () => {
        if (onSelectSpace) onSelectSpace(s);
      });
      marker.bindTooltip(s.title || 'Parking spot', { direction: 'top', offset: [0, -12] });
      marker.addTo(layer);
      bounds.push([s.lat, s.lng]);
    }

    if (bounds.length > 0 && !center) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [spaces, selectedId, pickerMode]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-2xl border border-surface-border overflow-hidden z-0 ${heightClass}`}
      aria-label={pickerMode ? 'Interactive map pin selector' : 'Interactive parking map'}
    />
  );
}
