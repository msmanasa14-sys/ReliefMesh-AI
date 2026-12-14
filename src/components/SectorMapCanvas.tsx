import React, { useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import type { SOSRequest, UrgencyLevel } from '../types';

interface SectorMapCanvasProps {
  mode: 'picker' | 'operations';
  pin?: { x: number; y: number } | null;
  onPinMove?: (x: number, y: number, inferredSector: string) => void;
  incidents?: SOSRequest[];
  selectedIncidentId?: string | null;
  onSelectIncident?: (id: string) => void;
  deviceLocation?: { lat: number; lng: number } | null;
  heightClass?: string;
  emptyPickerHint?: string;
}

const SECTORS = [
  { id: 'S1', name: 'Sector 1 · Central Channel', x: 50, y: 48 },
  { id: 'S2', name: 'Sector 2 · Riverfront', x: 24, y: 38 },
  { id: 'S3', name: 'Sector 3 · South Weir', x: 32, y: 76 },
  { id: 'S4', name: 'Sector 4 · East Basin', x: 74, y: 34 },
  { id: 'S5', name: 'Sector 5 · North Ridge', x: 76, y: 72 },
];

export function inferSectorFromXY(x: number, y: number): string {
  let closest = SECTORS[0];
  let bestDist = Infinity;
  for (const s of SECTORS) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      closest = s;
    }
  }
  return closest.name;
}

const URGENCY_MARKER_COLORS: Record<UrgencyLevel, { bg: string; ring: string }> = {
  Critical: { bg: 'bg-red-600 text-white', ring: 'ring-red-300' },
  High: { bg: 'bg-orange-600 text-white', ring: 'ring-orange-300' },
  Medium: { bg: 'bg-amber-500 text-slate-950', ring: 'ring-amber-200' },
  Low: { bg: 'bg-slate-700 text-white', ring: 'ring-slate-300' },
};

function computeXYFromPointer(
  clientX: number,
  clientY: number,
  rect: DOMRect
): { x: number; y: number } {
  const x = Math.max(6, Math.min(94, Math.round(((clientX - rect.left) / rect.width) * 100)));
  const y = Math.max(8, Math.min(92, Math.round(((clientY - rect.top) / rect.height) * 100)));
  return { x, y };
}

function getOperationsMarkerPosition(inc: SOSRequest, index: number): { x: number; y: number } {
  const rawX = inc.location.x;
  const rawY = inc.location.y;
  if (rawX !== 50 || rawY !== 50) {
    return { x: rawX, y: rawY };
  }
  const offsetAngle = (index * 137.5 * Math.PI) / 180;
  const radius = Math.min(28, 8 + index * 4);
  return {
    x: Math.max(10, Math.min(90, Math.round(50 + Math.cos(offsetAngle) * radius))),
    y: Math.max(12, Math.min(88, Math.round(50 + Math.sin(offsetAngle) * radius))),
  };
}

export function SectorMapCanvas({
  mode,
  pin,
  onPinMove,
  incidents = [],
  selectedIncidentId,
  onSelectIncident,
  deviceLocation,
  heightClass = 'h-72',
  emptyPickerHint,
}: SectorMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const emitPinAtClientPoint = (clientX: number, clientY: number) => {
    if (mode !== 'picker' || !onPinMove || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const { x, y } = computeXYFromPointer(clientX, clientY, rect);
    onPinMove(x, y, inferSectorFromXY(x, y));
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode !== 'picker' || !onPinMove || isDragging) return;
    emitPinAtClientPoint(e.clientX, e.clientY);
  };

  const handlePointerDownPin = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'picker' || !onPinMove) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || mode !== 'picker') return;
    emitPinAtClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    if (isDragging) {
      window.setTimeout(() => setIsDragging(false), 0);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleMapClick}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role={mode === 'picker' ? 'application' : 'region'}
      aria-label="Flood Operations Sector Map"
      className={`relative w-full ${heightClass} rounded-xl border border-slate-300 bg-[#EBF2F7] overflow-hidden select-none touch-none ${
        mode === 'picker' ? (isDragging ? 'cursor-grabbing' : 'cursor-crosshair') : ''
      }`}
    >
      {/* Topographic & river hydrology SVG layer */}
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <pattern id="sectorGrid" width="100" height="100" patternUnits="userSpaceOnUse">
            <path
              d="M 100 0 L 0 0 0 100"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="1"
              strokeOpacity="0.65"
            />
          </pattern>
        </defs>
        <rect width="1000" height="600" fill="url(#sectorGrid)" />

        <path
          d="M 0,240 Q 220,180 410,270 T 760,240 L 1000,290 L 1000,470 Q 750,410 470,450 T 0,400 Z"
          fill="#BAE6FD"
          fillOpacity="0.55"
        />

        <path
          d="M -20,280 C 180,220 310,360 510,290 C 710,220 840,340 1020,270"
          fill="none"
          stroke="#0284C7"
          strokeWidth="22"
          strokeOpacity="0.55"
          strokeLinecap="round"
        />
        <path
          d="M -20,280 C 180,220 310,360 510,290 C 710,220 840,340 1020,270"
          fill="none"
          stroke="#0369A1"
          strokeWidth="6"
          strokeOpacity="0.65"
        />

        <path
          d="M 280,600 C 310,490 360,400 410,315"
          fill="none"
          stroke="#0284C7"
          strokeWidth="12"
          strokeOpacity="0.45"
        />

        <path
          d="M 120,0 L 180,600 M 495,0 L 495,600 M 820,0 L 760,600"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="7"
          strokeOpacity="0.9"
        />
        <path
          d="M 0,145 L 1000,165 M 0,465 L 1000,440"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeOpacity="0.85"
        />
        <path
          d="M 480,275 L 510,310"
          fill="none"
          stroke="#0F172A"
          strokeWidth="4"
        />
      </svg>

      {/* Sector Labels */}
      {SECTORS.map((s) => (
        <div
          key={s.id}
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <span className="text-[11px] font-medium text-slate-600/90 bg-white/80 px-1.5 py-0.5 rounded border border-slate-200/80 whitespace-nowrap">
            {s.name}
          </span>
        </div>
      ))}

      {/* Picker Empty Instruction Banner */}
      {mode === 'picker' && !pin && emptyPickerHint && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-slate-900/85 text-white text-xs font-medium pointer-events-none whitespace-nowrap shadow">
          {emptyPickerHint}
        </div>
      )}

      {/* Mode 1: Citizen SOS Draggable Location Pin */}
      {mode === 'picker' && pin && (
        <div
          onPointerDown={handlePointerDownPin}
          style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
          className={`absolute -translate-x-1/2 -translate-y-full z-20 ${
            isDragging ? 'cursor-grabbing scale-110' : 'cursor-grab'
          } transition-transform duration-75`}
          title="Drag pin to adjust exact sector location"
        >
          <div className="flex flex-col items-center">
            <div className="bg-red-600 text-white p-2 rounded-full shadow-lg ring-4 ring-red-200">
              <MapPin className="w-5 h-5" />
            </div>
            <span className="mt-1 px-2 py-0.5 text-[11px] font-semibold bg-slate-900 text-white rounded shadow whitespace-nowrap">
              Drag SOS Pin
            </span>
          </div>
        </div>
      )}

      {/* Mode 2: Operations Markers */}
      {mode === 'operations' &&
        incidents.map((inc, index) => {
          const isSelected = inc.id === selectedIncidentId;
          const colors = URGENCY_MARKER_COLORS[inc.urgency];
          const pos = getOperationsMarkerPosition(inc, index);
          return (
            <button
              key={inc.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectIncident?.(inc.id);
              }}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-full transition-transform cursor-pointer ${
                isSelected ? 'scale-125 z-20' : 'hover:scale-110 z-10'
              }`}
              title={`${inc.id} — ${inc.citizenName}`}
            >
              <span
                className={`flex items-center justify-center w-8 h-8 rounded-full shadow-md ring-4 ${
                  colors.bg
                } ${isSelected ? 'ring-slate-900' : colors.ring}`}
              >
                <span className="text-[11px] font-mono font-bold">
                  {inc.peopleCount}
                </span>
              </span>
              <span
                className={`mt-1 block px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded shadow-sm whitespace-nowrap ${
                  isSelected
                    ? 'bg-slate-900 text-white'
                    : 'bg-white/95 text-slate-800 border border-slate-300 opacity-90 group-hover:opacity-100'
                }`}
              >
                {inc.id}
              </span>
            </button>
          );
        })}

      {/* Device GPS marker if user shared live browser location */}
      {deviceLocation && (
        <div
          style={{ left: '52%', top: '52%' }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
        >
          <div className="flex flex-col items-center">
            <div className="bg-teal-600 text-white p-1.5 rounded-full shadow-md ring-4 ring-teal-200">
              <Navigation className="w-4 h-4" />
            </div>
            <span className="mt-1 px-1.5 py-0.5 text-[10px] font-semibold bg-teal-900 text-white rounded whitespace-nowrap">
              GPS Active
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
