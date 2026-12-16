import { Checkbox, FormControl, InputLabel, ListItemText, MenuItem, Select } from "@mui/material";
import { filterMapDomains, getAvailableMapDomains } from "./mapDomainFilter";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buildMapSourceColors, DATASET_POINT_COLOR, getMapNodePath, getMapSourceColor } from "./mapPresentation";
import L from "leaflet";
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import MarkerClusterGroup from "./MarkerClusterGroup";
import "leaflet/dist/leaflet.css";

import DeckGL from "@deck.gl/react";
import { GeoJsonLayer, ScatterplotLayer, TextLayer } from "@deck.gl/layers";
import { Map } from "react-map-gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import mapWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import {
  getPointTooltipLines,
  inheritedMapLabel,
  isInheritedMapItem,
} from "./mapPointTooltip";
import {
  buildDeckPolygonData,
  DECK_POINT_RADIUS_MIN_PIXELS,
  DECK_POINT_STACK_RADII_PIXELS,
  getDeckCoordinateBounds,
  getDeckFittedViewState,
  getDeckPolygonPositions,
  getDeckPolygonLayerMeta,
  getDeckPolygonTooltip,
  getDeckStackOffsets,
  getDeckZoomButtonViewState,
  getFeatureSource,
  getPolygonFeatures,
  groupDeckPointsByPosition,
  hexToRgba,
  shouldUseDeckGlMap,
} from "./mapDeckLayers";

setWorkerUrl(mapWorkerUrl);

const DIRECT_LAYER = "direct";

const polygonFeatureCount = (polygons) => {
  if (!polygons) return 0;
  if (Array.isArray(polygons)) return polygons.length;
  if (Array.isArray(polygons.features)) return polygons.features.length;
  return polygons.type ? 1 : 0;
};

const normalizeLayers = ({ points = [], mapt = [], sources = [], layers }) => {
  if (Array.isArray(layers) && layers.length > 0) {
    return layers
      .map((layer, index) => ({
        id: layer.id || `layer-${index}`,
        label: layer.label || layer.id || `Layer ${index + 1}`,
        mode: layer.mode || DIRECT_LAYER,
        relationship: layer.relationship,
        points: Array.isArray(layer.points) ? layer.points : [],
        polygons: layer.polygons || [],
        sources: Array.isArray(layer.sources) ? layer.sources : [],
      }))
      .filter((layer) => layer.points.length > 0 || polygonFeatureCount(layer.polygons) > 0);
  }

  return [
    {
      id: DIRECT_LAYER,
      label: "Direct locations",
      mode: DIRECT_LAYER,
      points: Array.isArray(points) ? points : [],
      polygons: mapt || [],
      sources: Array.isArray(sources) ? sources : [],
    },
  ].filter((layer) => layer.points.length > 0 || polygonFeatureCount(layer.polygons) > 0);
};

const isInherited = (featureOrPoint, layer) =>
  isInheritedMapItem(featureOrPoint, layer);

const inheritedLabel = (item, layer) => {
  return inheritedMapLabel(item, layer);
};

const pointPosition = (point) => {
  if (Array.isArray(point?.cood) && point.cood.length === 2) return point.cood;
  if (Array.isArray(point?.geometry) && point.geometry.length > 0) {
    try {
      return JSON.parse(point.geometry[0]).coordinates;
    } catch (_error) {
      return null;
    }
  }
  return null;
};

const isValidPosition = (position) =>
  Array.isArray(position) &&
  position.length === 2 &&
  !Number.isNaN(position[0]) &&
  !Number.isNaN(position[1]) &&
  position[1] >= -90 &&
  position[1] <= 90 &&
  position[0] >= -180 &&
  position[0] <= 180;

const pointDisplayName = (point) =>
  point?.CMName ||
  point?.sourceNodeName ||
  point?.inheritedFromName ||
  point?.CMID ||
  point?.sourceNodeCMID ||
  "Unnamed point";

const pointDisplayCmid = (point) => point?.CMID || point?.sourceNodeCMID || "";

const LeafletMap = ({ layers, sourceColorMap, stringToColor, onNodeClick }) => {
  const mapRef = useRef();
  const allPoints = useMemo(
    () =>
      layers.flatMap((layer) =>
        layer.points.map((point) => ({
          ...point,
          layerId: layer.id,
          layerLabel: layer.label,
          layerMode: layer.mode,
        }))
      ),
    [layers]
  );

  function SetViewToDataBounds({ mapLayers }) {
    const map = useMap();

    useEffect(() => {
      const bounds = new L.LatLngBounds();

      mapLayers.forEach((layer) => {
        if (polygonFeatureCount(layer.polygons) > 0) {
          try {
            const polygonBounds = L.geoJSON(layer.polygons).getBounds();
            if (polygonBounds.isValid()) bounds.extend(polygonBounds);
          } catch (_error) {
            // Ignore malformed features; point bounds can still position the map.
          }
        }

        layer.points.forEach((point) => {
          const position = pointPosition(point);
          if (isValidPosition(position)) {
            bounds.extend(L.latLng(position[1], position[0]));
          }
        });
      });

      if (bounds.isValid()) {
        map.fitBounds(bounds, { maxZoom: 7 });
      }
    }, [mapLayers, map]);

    return null;
  }

  const bindFeatureTooltip = (layerMeta) => (feature, leafletLayer) => {
    const source = getFeatureSource(feature);
    const tooltip = isInherited(feature, layerMeta)
      ? `${inheritedLabel(feature, layerMeta)}\nSource: ${source}`
      : `Source: ${source}`;
    leafletLayer.bindTooltip(tooltip, {
      permanent: false,
      direction: "top",
    });
    leafletLayer.on("click", () => onNodeClick(feature));
  };

  const getFeatureStyle = (layerMeta) => (feature) => {
    const source = getFeatureSource(feature);
    const inherited = isInherited(feature, layerMeta);
    const color = sourceColorMap[source] || stringToColor(source);

    return {
      fillColor: color,
      weight: inherited ? 2 : 2,
      opacity: inherited ? 0.8 : 1,
      color: inherited ? color : "white",
      dashArray: inherited ? "6 4" : "0",
      fillOpacity: inherited ? 0.16 : 0.3,
    };
  };

  return (
    <MapContainer
      center={[0, 0]}
      zoom={5}
      scrollWheelZoom={true}
      style={{ height: "100%" }}
      ref={mapRef}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <SetViewToDataBounds mapLayers={layers} />
      {layers.map((layer) =>
        polygonFeatureCount(layer.polygons) > 0 ? (
          <GeoJSON
            key={`${layer.id}-${polygonFeatureCount(layer.polygons)}`}
            data={layer.polygons}
            style={getFeatureStyle(layer)}
            onEachFeature={bindFeatureTooltip(layer)}
          />
        ) : null
      )}
      {allPoints.length !== 0 ? (
        <MarkerClusterGroup>
          {allPoints
            .map((point, index) => ({ point, index, position: pointPosition(point) }))
            .filter(({ position }) => isValidPosition(position))
            .map(({ point, index, position }) => {
              const inherited = isInherited(point, { mode: point.layerMode });
              const color = stringToColor(point.source);
              const tooltipLines = getPointTooltipLines(point, {
                mode: point.layerMode,
                relationship: point.inheritanceRelationship,
              });
              return (
                <CircleMarker
                  key={`${point.layerId || DIRECT_LAYER}-${point.sourceNodeCMID || point.source || "point"}-${index}`}
                  center={[position[1], position[0]]}
                  radius={inherited ? 7 : 10}
                  color={color}
                  fillColor={color}
                  fillOpacity={1}
                  opacity={inherited ? 0.85 : 1}
                  dashArray={inherited ? "4 3" : undefined}
                  eventHandlers={{ click: () => onNodeClick(point) }}
                >
                  <Tooltip>
                    {tooltipLines.map((line) => <div key={line}>{line}</div>)}
                  </Tooltip>
                </CircleMarker>
              );
            })}
        </MarkerClusterGroup>
      ) : null}
    </MapContainer>
  );
};

const DeckGlMap = ({ points, layers, sourceColorMap, stringToColor, onNodeClick, nodePath }) => {
  const containerRef = useRef(null);
  const deckRef = useRef(null);
  const [activeStack, setActiveStack] = useState(null);
  const [mapSize, setMapSize] = useState({ width: 800, height: 500 });
  const data = useMemo(
    () => points
      .map((point) => ({
        ...point,
        position: pointPosition(point),
      }))
      .filter((item) => isValidPosition(item.position)),
    [points]
  );
  const polygonData = useMemo(() => buildDeckPolygonData(layers), [layers]);
  const pointGroups = useMemo(() => groupDeckPointsByPosition(data), [data]);
  const singletonData = useMemo(
    () => pointGroups.filter((group) => group.points.length === 1).map((group) => group.points[0]),
    [pointGroups]
  );
  const stackData = useMemo(
    () => pointGroups.filter((group) => group.points.length > 1),
    [pointGroups]
  );
  const visibleStackData = activeStack
    ? stackData.filter((group) => group.id !== activeStack.id)
    : stackData;
  const expandedData = useMemo(() => {
    if (!activeStack) return [];
    const offsets = getDeckStackOffsets(activeStack.points.length);
    return activeStack.points.map((point, index) => ({
      ...point,
      position: activeStack.position,
      pixelOffset: offsets[index],
      __expandedStackPoint: true,
    }));
  }, [activeStack]);
  const positions = useMemo(
    () => [
      ...data.map((item) => item.position),
      ...getDeckPolygonPositions(polygonData).filter(isValidPosition),
    ],
    [data, polygonData]
  );

  useEffect(() => {
    setActiveStack(null);
  }, [points]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;

    const updateSize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setMapSize((current) =>
          current.width === width && current.height === height
            ? current
            : { width, height }
        );
      }
    };

    updateSize();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bounds = useMemo(() => getDeckCoordinateBounds(positions), [positions]);
  const initialViewState = useMemo(
    () => getDeckFittedViewState(bounds, mapSize.width, mapSize.height),
    [bounds, mapSize]
  );

  if (positions.length === 0) {
    return null;
  }

  const handleZoomButtonClick = (zoomDelta) => {
    const deck = deckRef.current?.deck;
    const viewport = deck?.getViewports()?.[0];
    const viewState = getDeckZoomButtonViewState(viewport, zoomDelta);
    if (!deck || !viewState) return;
    deck._onViewStateChange({
      viewId: viewport.id,
      viewState,
      interactionState: {},
    });
  };

  const scatterLayer = new ScatterplotLayer({
    id: "scatter-layer",
    data: singletonData,
    pickable: true,
    opacity: 1,
    stroked: false,
    filled: true,
    radiusScale: 10,
    radiusMinPixels: DECK_POINT_RADIUS_MIN_PIXELS,
    getPosition: (d) => d.position,
    getFillColor: (point) => hexToRgba(
      sourceColorMap[point.source] || stringToColor(point.source)
    ),
    getRadius: 10,
  });

  const stackRingLayers = DECK_POINT_STACK_RADII_PIXELS.map((radius, ringIndex) => new ScatterplotLayer({
    id: `point-stack-ring-${ringIndex}`,
    data: visibleStackData,
    pickable: ringIndex === 0,
    autoHighlight: ringIndex === 0,
    highlightColor: [255, 255, 255, 90],
    stroked: ringIndex === 0,
    filled: true,
    radiusUnits: "pixels",
    lineWidthUnits: "pixels",
    getPosition: (group) => group.position,
    getRadius: radius,
    getLineWidth: 1,
    getLineColor: [255, 255, 255, 255],
    getFillColor: (group) => {
      const sources = [...new Set(group.points.map((point) => point.source || "Unknown"))];
      const source = sources[ringIndex];
      if (!source) return [0, 0, 0, 0];
      return hexToRgba(sourceColorMap[source] || stringToColor(source));
    },
  }));

  const expandedPointLayer = expandedData.length > 0
    ? new TextLayer({
      id: "expanded-stack-points",
      data: expandedData,
      pickable: true,
      billboard: true,
      characterSet: ["●"],
      fontFamily: "Arial, sans-serif",
      getPosition: (point) => point.position,
      getPixelOffset: (point) => point.pixelOffset,
      getText: "●",
      getSize: 16,
      getColor: (point) => hexToRgba(
        sourceColorMap[point.source] || stringToColor(point.source)
      ),
      getTextAnchor: "middle",
      getAlignmentBaseline: "center",
    })
    : null;

  const polygonLayer = polygonData.length > 0
    ? new GeoJsonLayer({
      id: "polygon-layer",
      data: {
        type: "FeatureCollection",
        features: polygonData,
      },
      pickable: true,
      stroked: true,
      filled: true,
      lineWidthMinPixels: 1,
      getFillColor: (feature) => {
        const source = getFeatureSource(feature);
        const color = sourceColorMap[source] || stringToColor(source);
        const inherited = isInherited(feature, getDeckPolygonLayerMeta(feature));
        return hexToRgba(color, inherited ? 41 : 77);
      },
      getLineColor: (feature) => {
        const source = getFeatureSource(feature);
        const color = sourceColorMap[source] || stringToColor(source);
        return hexToRgba(color, 230);
      },
      getLineWidth: 2,
    })
    : null;

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", height: "100%" }}>
      <DeckGL
        ref={deckRef}
        initialViewState={initialViewState}
        controller={true}
        layers={[
          polygonLayer,
          scatterLayer,
          ...stackRingLayers,
          expandedPointLayer,
        ].filter(Boolean)}
        onClick={({ object }) => {
          if (object?.__pointStack) {
            setActiveStack(object);
          } else if (object) {
            onNodeClick(object);
          } else {
            setActiveStack(null);
          }
        }}
        getCursor={({ isHovering }) => isHovering ? "pointer" : "grab"}
        getTooltip={({ object }) => {
          if (!object) return null;
          if (object.__pointStack) {
            return { text: `${object.points.length} points at this location\nClick to identify all points` };
          }
          return {
            text: object?.properties?.__mapLayerId
              ? getDeckPolygonTooltip(object)
              : getPointTooltipLines(object, {
                mode: object.layerMode,
                relationship: object.layerRelationship,
              }).join("\n"),
          };
        }}
        style={{ width: "100%", height: "100%", overflow: "hidden" }}
      >
        <Map
          reuseMaps
          mapStyle="https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"
        />
      </DeckGL>
      <div
        role="group"
        aria-label="Map zoom controls"
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 3,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: 4,
          boxShadow: "0 1px 4px rgba(0, 0, 0, 0.35)",
        }}
      >
        {[
          { label: "Zoom in", symbol: "+", delta: 1 },
          { label: "Zoom out", symbol: "−", delta: -1 },
        ].map(({ label, symbol, delta }, index) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => handleZoomButtonClick(delta)}
            style={{
              width: 30,
              height: 30,
              padding: 0,
              border: 0,
              borderTop: index ? "1px solid #d1d5db" : 0,
              background: "rgba(255, 255, 255, 0.96)",
              color: "#374151",
              cursor: "pointer",
              fontSize: 22,
              fontWeight: 600,
              lineHeight: "30px",
            }}
          >
            {symbol}
          </button>
        ))}
      </div>
      {activeStack && (
        <div
          role="dialog"
          aria-label={`${activeStack.points.length} points at this location`}
          style={{
            position: "absolute",
            top: 84,
            right: 12,
            zIndex: 2,
            width: "min(360px, calc(100% - 24px))",
            maxHeight: "calc(100% - 96px)",
            overflow: "auto",
            padding: 12,
            borderRadius: 8,
            background: "rgba(255, 255, 255, 0.97)",
            boxShadow: "0 4px 18px rgba(0, 0, 0, 0.28)",
            color: "#1f2937",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <strong>{activeStack.points.length} points at this location</strong>
            <button
              type="button"
              aria-label="Close point list"
              onClick={() => setActiveStack(null)}
              style={{ border: 0, background: "transparent", cursor: "pointer", fontSize: 18 }}
            >
              ×
            </button>
          </div>
          <div style={{ marginTop: 8 }}>
            {activeStack.points.map((point, index) => {
              const color = sourceColorMap[point.source] || stringToColor(point.source);
              const cmid = pointDisplayCmid(point);
              return (
                <div
                  key={`${point.layerId || DIRECT_LAYER}-${cmid || point.source || "point"}-${index}`}
                  style={{ display: "flex", gap: 8, padding: "7px 0", borderTop: index ? "1px solid #e5e7eb" : 0 }}
                >
                  <span
                    aria-hidden="true"
                    style={{ width: 12, height: 12, marginTop: 4, borderRadius: "50%", flex: "0 0 auto", background: color }}
                  />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {nodePath(point)
                        ? <Link to={nodePath(point)} style={{ color: "#1f5a99", textDecoration: "underline" }}>{pointDisplayName(point)}</Link>
                        : pointDisplayName(point)}
                    </div>
                    {cmid && <div>CMID: {cmid}</div>}
                    {point.layerLabel && <div>Layer: {point.layerLabel}</div>}
                    <div>Source: {point.source || "Unknown"}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const MapComponent = ({ points = [], mapt = [], sources = [], layers = null, domains = [], mapType = "category", mapHeight = "60vh", database }) => {
  const navigate = useNavigate();
  const nodePath = (item) => getMapNodePath(database, item);
  const onNodeClick = (item) => {
    const path = nodePath(item);
    if (path) navigate(path);
  };
  const normalizedLayers = useMemo(
    () => normalizeLayers({ points, mapt, sources, layers }),
    [points, mapt, sources, layers]
  );

  const availableDomains = getAvailableMapDomains(normalizedLayers, domains);
  const [domainChoices, setDomainChoices] = useState({});
  const selectedDomains = availableDomains.filter(
    (domain) => domainChoices[domain] ?? domain !== "ADM0"
  );
  const renderLayers = filterMapDomains(normalizedLayers, selectedDomains, domains);

  const allPoints = useMemo(
    () => renderLayers.flatMap((layer) =>
      layer.points.map((point) => ({
        ...point,
        layerId: layer.id,
        layerLabel: layer.label,
        layerMode: layer.mode,
        layerRelationship: layer.relationship,
      }))
    ),
    [renderLayers]
  );

  const collectSources = (mapLayers) => {
    const sourceSet = new Set();
    mapLayers.forEach((layer) => {
      layer.points.forEach((point) => {
        sourceSet.add(point.source || "Unknown");
      });
      getPolygonFeatures(layer.polygons).forEach((feature) => {
        sourceSet.add(getFeatureSource(feature));
      });
    });
    return [...sourceSet].filter(Boolean);
  };
  // Allocate from all layers so filtering domains does not change colors.
  const sourceColorMap = buildMapSourceColors(collectSources(normalizedLayers), mapType !== "dataset");
  const legendSources = collectSources(renderLayers);
  const stringToColor = (source) => sourceColorMap[source || "Unknown"]
    || (mapType === "dataset" ? DATASET_POINT_COLOR : getMapSourceColor(source));

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <FormControl size="small" sx={{ m: 1, minWidth: 200, maxWidth: 400 }}>
        <InputLabel id="map-domains-label">Domains</InputLabel>
        <Select
          labelId="map-domains-label"
          label="Domains"
          multiple
          value={selectedDomains}
          renderValue={(selected) => selected.length ? selected.join(", ") : "No domains selected"}
          onChange={({ target: { value } }) => {
            const selected = typeof value === "string" ? value.split(",") : value;
            setDomainChoices((current) => ({
              ...current,
              ...Object.fromEntries(availableDomains.map((domain) => [domain, selected.includes(domain)])),
            }));
          }}
        >
          {availableDomains.map((domain) => (
            <MenuItem key={domain} value={domain}>
              <Checkbox checked={selectedDomains.includes(domain)} />
              <ListItemText primary={domain} />
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {/* Controls and the legend add to the page height, preserving the map viewport. */}
      <div style={{ height: mapHeight, flexShrink: 0, position: "relative" }}>
        {shouldUseDeckGlMap(renderLayers, allPoints.length) ? (
          <DeckGlMap points={allPoints} layers={renderLayers} sourceColorMap={sourceColorMap} stringToColor={stringToColor} onNodeClick={onNodeClick} nodePath={nodePath} />
        ) : (
          <LeafletMap layers={renderLayers} sourceColorMap={sourceColorMap} stringToColor={stringToColor} onNodeClick={onNodeClick} />
        )}
      </div>
      {mapType === "category" && legendSources.length > 0 && (
        <div role="group" aria-label="Map legend" style={{ padding: 8, maxHeight: 120, overflow: "auto" }}>
          <strong>Datasets</strong>
          <ul style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", listStyle: "none", margin: "6px 0 0", padding: 0 }}>
            {legendSources.map((source) => (
              <li key={source} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: "50%", background: stringToColor(source) }} />
                {source}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default MapComponent;
