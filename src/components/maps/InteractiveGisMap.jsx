import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { MAP_TILE_PROVIDERS } from '../../config/env';

function deltaToZoom(latitudeDelta = 0.04) {
  const safe = Math.max(latitudeDelta || 0.04, 0.0005);
  const zoom = Math.round(Math.log2(360 / safe)) - 1;
  return Math.min(Math.max(zoom, 4), 18);
}

function buildMapHtml({ initialCenter, initialZoom, interactive }) {
  const tileConfig = JSON.stringify({
    satellite: MAP_TILE_PROVIDERS.satellite.urlTemplate,
    hybridLabels: MAP_TILE_PROVIDERS.hybridLabels.urlTemplate,
    standard: MAP_TILE_PROVIDERS.standard.urlTemplate,
    terrain: MAP_TILE_PROVIDERS.terrain.urlTemplate,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #12372A;
      overflow: hidden;
      -webkit-user-select: none;
      user-select: none;
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(18, 55, 42, 0.72) !important;
      color: #E4F0E5 !important;
      padding: 1px 6px !important;
      border-top-left-radius: 6px;
    }
    .leaflet-control-attribution a {
      color: #A8C5A0 !important;
    }
    .ag-vertex {
      width: 26px;
      height: 26px;
      border-radius: 13px;
      background: #104B36;
      border: 2.5px solid #FFFFFF;
      color: #FFFFFF;
      font-family: -apple-system, Roboto, sans-serif;
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.45);
    }
    .ag-vertex-selected {
      background: #D99A35;
      transform: scale(1.16);
    }
    .ag-gps-dot {
      width: 16px;
      height: 16px;
      border-radius: 8px;
      background: #2B84EA;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(43, 132, 234, 0.28);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      function send(payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }

      if (typeof L === 'undefined') {
        send({ type: 'error', message: 'Map library failed to load.' });
        return;
      }

      var TILES = ${tileConfig};
      var interactive = ${interactive ? 'true' : 'false'};

      var map = L.map('map', {
        center: [${initialCenter.latitude}, ${initialCenter.longitude}],
        zoom: ${initialZoom},
        zoomControl: false,
        dragging: interactive,
        touchZoom: interactive,
        doubleClickZoom: interactive,
        scrollWheelZoom: interactive,
        boxZoom: interactive,
        keyboard: false,
        tap: interactive,
      });

      var baseLayers = {
        satellite: L.tileLayer(TILES.satellite, {
          maxZoom: 19,
          attribution: 'Tiles &copy; Esri',
        }),
        standard: L.tileLayer(TILES.standard, {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }),
        terrain: L.tileLayer(TILES.terrain, {
          maxZoom: 17,
          attribution: '&copy; OpenTopoMap',
        }),
      };
      var hybridLabelsLayer = L.tileLayer(TILES.hybridLabels, {
        maxZoom: 19,
        opacity: 0.92,
      });

      var currentLayerMode = null;
      function setLayerMode(mode) {
        if (mode === currentLayerMode) return;
        currentLayerMode = mode;
        Object.keys(baseLayers).forEach(function (k) {
          if (map.hasLayer(baseLayers[k])) map.removeLayer(baseLayers[k]);
        });
        if (map.hasLayer(hybridLabelsLayer)) map.removeLayer(hybridLabelsLayer);

        if (mode === 'standard') {
          baseLayers.standard.addTo(map);
        } else if (mode === 'terrain') {
          baseLayers.terrain.addTo(map);
        } else if (mode === 'hybrid') {
          baseLayers.satellite.addTo(map);
          hybridLabelsLayer.addTo(map);
        } else {
          baseLayers.satellite.addTo(map);
        }
      }

      setLayerMode('satellite');

      var fieldsGroup = L.layerGroup().addTo(map);
      var draftGroup = L.layerGroup().addTo(map);
      var gpsGroup = L.layerGroup().addTo(map);

      map.on('click', function (e) {
        if (!interactive) return;
        send({
          type: 'tap',
          latitude: e.latlng.lat,
          longitude: e.latlng.lng,
        });
      });

      map.on('moveend', function () {
        var c = map.getCenter();
        var b = map.getBounds();
        send({
          type: 'regionChange',
          region: {
            latitude: c.lat,
            longitude: c.lng,
            latitudeDelta: Math.abs(b.getNorth() - b.getSouth()),
            longitudeDelta: Math.abs(b.getEast() - b.getWest()),
          },
        });
      });

      window.__updateMapState = function (state) {
        if (!state) return;
        if (state.layerMode) {
          setLayerMode(state.layerMode);
        }

        // Render saved fields
        fieldsGroup.clearLayers();
        if (Array.isArray(state.fields)) {
          state.fields.forEach(function (f) {
            if (!f.coords || f.coords.length < 3) return;
            var latlngs = f.coords.map(function (c) { return [c.latitude, c.longitude]; });
            var poly = L.polygon(latlngs, {
              color: f.strokeColor || '#FFFFFF',
              weight: f.strokeWidth || 2.3,
              fillColor: f.fillColor || '#218653',
              fillOpacity: typeof f.fillOpacity === 'number' ? f.fillOpacity : 0.34,
            });
            if (interactive && !state.isDrawing && f.id) {
              poly.on('click', function (ev) {
                L.DomEvent.stopPropagation(ev);
                send({ type: 'fieldPress', fieldId: f.id });
              });
            }
            poly.addTo(fieldsGroup);
          });
        }

        // Render active draft polygon & draggable corner pins
        draftGroup.clearLayers();
        var verts = Array.isArray(state.vertices) ? state.vertices : [];
        if (verts.length >= 2) {
          var linePts = verts.map(function (v) { return [v.latitude, v.longitude]; });
          if (verts.length >= 3) {
            linePts.push(linePts[0]);
            L.polygon(
              verts.map(function (v) { return [v.latitude, v.longitude]; }),
              {
                color: '#FFD166',
                weight: 2.8,
                fillColor: '#218653',
                fillOpacity: 0.38,
              }
            ).addTo(draftGroup);
          } else {
            L.polyline(linePts, { color: '#FFD166', weight: 3 }).addTo(draftGroup);
          }
        }

        verts.forEach(function (v, idx) {
          var isSel = state.selectedIndex === idx;
          var icon = L.divIcon({
            className: '',
            html: '<div class="ag-vertex' + (isSel ? ' ag-vertex-selected' : '') + '">' + (idx + 1) + '</div>',
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          });
          var marker = L.marker([v.latitude, v.longitude], {
            icon: icon,
            draggable: Boolean(interactive && state.isDrawing),
          });
          if (interactive) {
            marker.on('click', function (ev) {
              L.DomEvent.stopPropagation(ev);
              send({ type: 'vertexSelect', index: idx });
            });
            marker.on('dragend', function (ev) {
              var pos = ev.target.getLatLng();
              send({
                type: 'vertexDrag',
                index: idx,
                latitude: pos.lat,
                longitude: pos.lng,
              });
            });
          }
          marker.addTo(draftGroup);
        });

        // Render current GPS location marker
        gpsGroup.clearLayers();
        if (state.location && typeof state.location.latitude === 'number') {
          var gpsIcon = L.divIcon({
            className: '',
            html: '<div class="ag-gps-dot"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          });
          L.marker([state.location.latitude, state.location.longitude], {
            icon: gpsIcon,
            interactive: false,
          }).addTo(gpsGroup);
        }

        if (state.fitCoords && Array.isArray(state.fitCoords) && state.fitCoords.length >= 3) {
          var bounds = L.latLngBounds(
            state.fitCoords.map(function (c) { return [c.latitude, c.longitude]; })
          );
          map.fitBounds(bounds, { padding: [26, 26], animate: false, maxZoom: 17 });
        }
      };

      window.__animateToRegion = function (reg) {
        if (!reg || typeof reg.latitude !== 'number') return;
        var delta = Math.max(reg.latitudeDelta || 0.02, 0.0005);
        var zoom = Math.min(Math.max(Math.round(Math.log2(360 / delta)) - 1, 4), 18);
        map.setView([reg.latitude, reg.longitude], zoom, { animate: true });
      };

      window.__zoomStep = function (dir) {
        if (dir > 0) map.zoomIn();
        else map.zoomOut();
      };

      window.__fitCoords = function (coords) {
        if (!Array.isArray(coords) || coords.length === 0) return;
        if (coords.length === 1) {
          map.setView([coords[0].latitude, coords[0].longitude], 16, { animate: true });
          return;
        }
        var bounds = L.latLngBounds(coords.map(function (c) { return [c.latitude, c.longitude]; }));
        map.fitBounds(bounds, { padding: [48, 48], animate: true, maxZoom: 17 });
      };

      send({ type: 'ready' });
    })();
  </script>
</body>
</html>`;
}

export const InteractiveGisMap = forwardRef(function InteractiveGisMap(
  {
    initialRegion = { latitude: 31.402, longitude: 73.042, latitudeDelta: 0.04, longitudeDelta: 0.04 },
    layerMode = 'satellite',
    fields = [],
    vertices = [],
    selectedIndex = null,
    isDrawing = false,
    location = null,
    fitCoords = null,
    interactive = true,
    onMapPress,
    onSelectVertex,
    onDragVertex,
    onFieldPress,
    onRegionChangeComplete,
    style,
  },
  ref,
) {
  const webViewRef = useRef(null);
  const [ready, setReady] = useState(false);

  const html = useMemo(
    () =>
      buildMapHtml({
        initialCenter: {
          latitude: initialRegion.latitude,
          longitude: initialRegion.longitude,
        },
        initialZoom: deltaToZoom(initialRegion.latitudeDelta),
        interactive,
      }),
    // Only build initial HTML once per mount; subsequent updates stream via injectJavaScript
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [interactive],
  );

  useImperativeHandle(ref, () => ({
    animateToRegion(nextRegion) {
      if (!nextRegion) return;
      webViewRef.current?.injectJavaScript(
        `window.__animateToRegion && window.__animateToRegion(${JSON.stringify(nextRegion)}); true;`,
      );
    },
    zoomIn() {
      webViewRef.current?.injectJavaScript(
        'window.__zoomStep && window.__zoomStep(1); true;',
      );
    },
    zoomOut() {
      webViewRef.current?.injectJavaScript(
        'window.__zoomStep && window.__zoomStep(-1); true;',
      );
    },
    fitCoords(coords) {
      if (!coords || coords.length === 0) return;
      webViewRef.current?.injectJavaScript(
        `window.__fitCoords && window.__fitCoords(${JSON.stringify(coords)}); true;`,
      );
    },
  }));

  useEffect(() => {
    if (!ready) return;
    const payload = {
      layerMode,
      fields,
      vertices,
      selectedIndex,
      isDrawing,
      location,
      fitCoords,
    };
    webViewRef.current?.injectJavaScript(
      `window.__updateMapState && window.__updateMapState(${JSON.stringify(payload)}); true;`,
    );
  }, [ready, layerMode, fields, vertices, selectedIndex, isDrawing, location, fitCoords]);

  function handleMessage(event) {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        setReady(true);
      } else if (msg.type === 'tap' && onMapPress) {
        onMapPress({ latitude: msg.latitude, longitude: msg.longitude });
      } else if (msg.type === 'vertexSelect' && onSelectVertex) {
        onSelectVertex(msg.index);
      } else if (msg.type === 'vertexDrag' && onDragVertex) {
        onDragVertex(msg.index, { latitude: msg.latitude, longitude: msg.longitude });
      } else if (msg.type === 'fieldPress' && onFieldPress) {
        onFieldPress(msg.fieldId);
      } else if (msg.type === 'regionChange' && onRegionChangeComplete) {
        onRegionChangeComplete(msg.region);
      }
    } catch {
      // Ignore malformed messages
    }
  }

  return (
    <View style={[styles.wrap, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://aerogreen.local/' }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="compatibility"
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        style={styles.webview}
      />
      {!ready ? (
        <View style={styles.loaderOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color="#A8C5A0" />
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: '#12372A',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#12372A',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 55, 42, 0.35)',
  },
});

export default InteractiveGisMap;
