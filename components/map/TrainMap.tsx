'use client';

/**
 * TrainMap component
 * 
 * Main map display for Sweden Rail Pulse.
 * Shows train positions updated in near-real-time.
 * 
 * Handles:
 * - Map initialization and styling
 * - Train layer rendering
 * - Click interactions
 * - Auto-refresh
 */

import { useEffect, useRef, useState } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { NormalizedTrain } from '@/lib/types/train';
import { SWEDEN_CENTER, SWEDEN_BOUNDS } from '@/lib/map/utils';
import { STAMBANOR_GEOJSON } from '@/lib/map/stambanor';

interface TrainMapProps {
  trains: NormalizedTrain[];
  selectedTrainId?: string;
  onTrainSelected?: (trainId: string) => void;
  isLoading?: boolean;
  darkMode?: boolean;
  activeFilter?: string;
}

const
TrainMap: React.FC<TrainMapProps> = ({
  trains,
  selectedTrainId,
  onTrainSelected,
  isLoading,
  darkMode = false,
  activeFilter,
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const prevDarkMode = useRef(true);
  const styleSwapping = useRef(false);
  const trainsRef = useRef(trains);
  trainsRef.current = trains;

  const LIGHT_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const DARK_TILES = 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png';

  // Swap tile source when dark mode changes (after initial load)
  useEffect(() => {
    if (!map.current || !mapLoaded) return;
    if (prevDarkMode.current === darkMode) return;
    prevDarkMode.current = darkMode;
    styleSwapping.current = true;

    const tileUrl = darkMode ? DARK_TILES : LIGHT_TILES;
    map.current.setStyle({
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: [tileUrl],
          tileSize: 256,
          attribution: darkMode
            ? '© CartoDB © OpenStreetMap contributors'
            : '© OpenStreetMap contributors',
        },
      },
      layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
    });
    // Re-add train source/layer after style swap
    map.current.once('style.load', () => {
      if (!map.current) return;
      // Re-add stambanor
      map.current.addSource('stambanor', {
        type: 'geojson',
        data: STAMBANOR_GEOJSON,
      });
      map.current.addLayer({
        id: 'stambanor',
        type: 'line',
        source: 'stambanor',
        paint: {
          'line-color': darkMode ? '#60A5FA' : '#3B82F6',
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.5, 8, 3, 12, 4],
          'line-opacity': 0.3,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      });
      map.current.addSource('trains', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.current.addLayer({
        id: 'trains',
        type: 'circle',
        source: 'trains',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 4, 8, 7, 12, 9],
          'circle-color': ['get', 'color'],
          'circle-stroke-width': ['case', ['boolean', ['feature-state', 'selected'], false], 2.5, 1.5],
          'circle-stroke-color': darkMode
            ? ['case', ['boolean', ['feature-state', 'selected'], false], '#ffffff', 'rgba(255,255,255,0.6)']
            : ['case', ['boolean', ['feature-state', 'selected'], false], '#1f2937', '#ffffff'],
          'circle-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, darkMode ? 1 : 0.75],
        },
      });

      // Re-add click handler
      map.current!.on('click', 'trains', (e) => {
        if (e.features && e.features.length > 0) {
          const trainId = e.features[0].properties?.trainId;
          if (trainId && onTrainSelected) {
            onTrainSelected(trainId);
            const coords = e.features[0].geometry as GeoJSON.Point;
            map.current!.easeTo({
              center: [coords.coordinates[0], coords.coordinates[1]],
              zoom: 7,
              duration: 600,
            });
          }
        }
      });
      map.current!.on('mouseenter', 'trains', () => {
        if (map.current) map.current.getCanvas().style.cursor = 'pointer';
      });
      map.current!.on('mouseleave', 'trains', () => {
        if (map.current) map.current.getCanvas().style.cursor = '';
      });

      // Directly populate train data after style swap
      const isDark = prevDarkMode.current;
      const features = trainsRef.current.map((train) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [train.lon, train.lat],
        },
        properties: {
          trainId: train.id,
          label: train.label,
          operator: train.operator,
          trainNumber: train.trainNumber,
          delayMinutes: train.delayMinutes ?? 0,
          color: isDark
            ? (train.delayMinutes === undefined ? '#CBD5E1' : train.delayMinutes === 0 ? '#22FF77' : train.delayMinutes < 5 ? '#FFE033' : '#FF4D6A')
            : (train.delayMinutes === undefined ? '#9CA3AF' : train.delayMinutes === 0 ? '#34D399' : train.delayMinutes < 5 ? '#FBBF24' : '#F87171'),
        },
      }));
      const src = map.current!.getSource('trains') as maplibregl.GeoJSONSource;
      if (src) {
        src.setData({ type: 'FeatureCollection', features });
      }
      styleSwapping.current = false;
    });
  }, [darkMode, mapLoaded, onTrainSelected]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log('Initializing map...');
    const tileUrl = darkMode ? DARK_TILES : LIGHT_TILES;
    prevDarkMode.current = darkMode;
    map.current = new MapLibreMap({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: [tileUrl],
            tileSize: 256,
            attribution: darkMode
              ? '© CartoDB © OpenStreetMap contributors'
              : '© OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'osm',
            type: 'raster',
            source: 'osm',
          },
        ],
      },
      center: [SWEDEN_CENTER.lon, SWEDEN_CENTER.lat],
      zoom: 5.2,
      minZoom: 3.5,
      maxZoom: 12,
      bearing: 0,
      pitch: 0,
    });

    map.current.on('load', () => {
      console.log('Map loaded');
      setMapLoaded(true);

      // Add stambanor (main railway lines) source and layer
      if (!map.current!.getSource('stambanor')) {
        map.current!.addSource('stambanor', {
          type: 'geojson',
          data: STAMBANOR_GEOJSON,
        });
      }
      if (!map.current!.getLayer('stambanor')) {
        map.current!.addLayer({
          id: 'stambanor',
          type: 'line',
          source: 'stambanor',
          paint: {
            'line-color': darkMode ? '#60A5FA' : '#3B82F6',
            'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.5, 8, 3, 12, 4],
            'line-opacity': 0.3,
          },
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
        });
      }

      // Add a source for train positions
      if (!map.current!.getSource('trains')) {
        map.current!.addSource('trains', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [],
          },
        });
      }

      // Add a layer for train markers with smooth styling
      if (!map.current!.getLayer('trains')) {
        map.current!.addLayer({
          id: 'trains',
          type: 'circle',
          source: 'trains',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 4, 8, 7, 12, 9],
            'circle-color': ['get', 'color'],
            'circle-stroke-width': ['case', ['boolean', ['feature-state', 'selected'], false], 2.5, 1.5],
            'circle-stroke-color': darkMode
              ? ['case', ['boolean', ['feature-state', 'selected'], false], '#ffffff', 'rgba(255,255,255,0.6)']
              : ['case', ['boolean', ['feature-state', 'selected'], false], '#1f2937', '#ffffff'],
            'circle-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, darkMode ? 1 : 0.75],
          },
        });
      }

      // Make trains clickable
      map.current!.on('click', 'trains', (e) => {
        if (e.features && e.features.length > 0) {
          const trainId = e.features[0].properties?.trainId;
          if (trainId && onTrainSelected) {
            onTrainSelected(trainId);
            
            // Smooth zoom and pan to selected train
            const coords = e.features[0].geometry as GeoJSON.Point;
            map.current!.easeTo({
              center: [coords.coordinates[0], coords.coordinates[1]],
              zoom: 7,
              duration: 600,
            });
          }
        }
      });

      map.current!.on('mouseenter', 'trains', () => {
        if (map.current) {
          map.current.getCanvas().style.cursor = 'pointer';
        }
      });

      map.current!.on('mouseleave', 'trains', () => {
        if (map.current) {
          map.current.getCanvas().style.cursor = '';
        }
      });
    });

    map.current.on('error', (error) => {
      console.error('Map error:', error);
    });

    return () => {
      // Cleanup if needed (don't destroy map on unmount for now)
    };
  }, [onTrainSelected]);

  // Update train positions on data change
  useEffect(() => {
    if (!map.current || !mapLoaded || styleSwapping.current) return;

    const source = map.current.getSource('trains') as maplibregl.GeoJSONSource;
    if (!source) return;

    // Convert trains to GeoJSON features
    const features = trains.map((train) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [train.lon, train.lat],
      },
      properties: {
        trainId: train.id,
        label: train.label,
        operator: train.operator,
        trainNumber: train.trainNumber,
        delayMinutes: train.delayMinutes ?? 0,
        color: darkMode
          ? (train.delayMinutes === undefined
              ? '#CBD5E1'
              : train.delayMinutes === 0
                ? '#22FF77'
                : train.delayMinutes < 5
                  ? '#FFE033'
                  : '#FF4D6A')
          : (train.delayMinutes === undefined
              ? '#9CA3AF'
              : train.delayMinutes === 0
                ? '#34D399'
                : train.delayMinutes < 5
                  ? '#FBBF24'
                  : '#F87171'),
      },
    }));

    source.setData({
      type: 'FeatureCollection',
      features,
    });

    // Update feature state for selected train
    trains.forEach((train) => {
      if (map.current && map.current.getLayer('trains')) {
        map.current.setFeatureState(
          { source: 'trains', id: train.id },
          { selected: train.id === selectedTrainId }
        );
      }
    });
  }, [trains, selectedTrainId, mapLoaded, darkMode]);

  // Show/hide stambanor lines based on active filter
  useEffect(() => {
    if (!map.current || !mapLoaded) return;
    const layer = map.current.getLayer('stambanor');
    if (!layer) return;
    const opacity = activeFilter === 'mainLines' ? 0.7 : 0.3;
    map.current.setPaintProperty('stambanor', 'line-opacity', opacity);
    map.current.setPaintProperty('stambanor', 'line-color', darkMode ? '#60A5FA' : '#3B82F6');
  }, [activeFilter, mapLoaded, darkMode]);

  return (
    <div className={`relative w-full h-full ${darkMode ? 'bg-slate-900' : 'bg-slate-100'}`} style={{ minHeight: '400px' }}>
      <div ref={mapContainer} className="absolute inset-0 w-full h-full" style={{ minHeight: '400px' }} />

      {isLoading && (
        <div className={`absolute top-6 left-6 z-10 ${darkMode ? 'bg-slate-800/90' : 'bg-white/90'} backdrop-blur-sm rounded-full px-4 py-2 shadow-lg flex items-center gap-2`}>
          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
          <p className={`text-xs font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            Updating positions...
          </p>
        </div>
      )}

      <div className={`absolute bottom-4 right-4 ${darkMode ? 'bg-slate-800/80 text-slate-400' : 'bg-white text-slate-500'} rounded-lg px-2 py-1 shadow-md text-xs`}>
        © MapLibre
      </div>
    </div>
  );
};

export default TrainMap;
