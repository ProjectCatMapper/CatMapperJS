import { createLayerComponent, extendContext } from '@react-leaflet/core';
import { MarkerClusterGroup as LeafletMarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

// The former wrapper uses React Leaflet 4's context, which is incompatible
// with the React Leaflet 5 MapContainer used by the application.
export default createLayerComponent((props, context) => {
  const cluster = new LeafletMarkerClusterGroup();
  return { instance: cluster, context: extendContext(context, { layerContainer: cluster }) };
});
