import { useCallback, useState } from 'react';
import { computePreviewMetrics, coordsToGeoJsonPolygon } from '../utils/geometry';

// Module-level draft state preserves unsaved polygon vertices when switching tabs.
let persistedDraft = {
  vertices: [],
  redoStack: [],
  isDrawing: false,
  editingFieldId: null,
  editingFieldName: null,
};

export function usePolygon() {
  const [vertices, setVerticesState] = useState(persistedDraft.vertices);
  const [redoStack, setRedoStackState] = useState(persistedDraft.redoStack);
  const [isDrawing, setIsDrawingState] = useState(persistedDraft.isDrawing);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [editingFieldId, setEditingFieldIdState] = useState(persistedDraft.editingFieldId);
  const [editingFieldName, setEditingFieldNameState] = useState(persistedDraft.editingFieldName);

  function syncDraft(next) {
    persistedDraft = { ...persistedDraft, ...next };
  }

  const startDrawing = useCallback((fieldId = null, fieldName = null, initialVertices = null) => {
    setIsDrawingState(true);
    setEditingFieldIdState(fieldId);
    setEditingFieldNameState(fieldName);
    if (Array.isArray(initialVertices)) {
      setVerticesState(initialVertices);
      setRedoStackState([]);
      syncDraft({
        isDrawing: true,
        editingFieldId: fieldId,
        editingFieldName: fieldName,
        vertices: initialVertices,
        redoStack: [],
      });
    } else {
      syncDraft({ isDrawing: true, editingFieldId: fieldId, editingFieldName: fieldName });
    }
  }, []);

  function stopDrawing() {
    setIsDrawingState(false);
    setSelectedIndex(null);
    syncDraft({ isDrawing: false });
  }

  function addVertex(coordinate) {
    const pt = {
      latitude: Number(coordinate.latitude.toFixed(7)),
      longitude: Number(coordinate.longitude.toFixed(7)),
    };
    const nextVertices = [...vertices, pt];
    setVerticesState(nextVertices);
    setRedoStackState([]);
    setSelectedIndex(nextVertices.length - 1);
    syncDraft({ vertices: nextVertices, redoStack: [] });
  }

  function updateVertex(index, coordinate) {
    if (index < 0 || index >= vertices.length) {
      return;
    }
    const nextVertices = vertices.map((v, i) =>
      i === index
        ? {
            latitude: Number(coordinate.latitude.toFixed(7)),
            longitude: Number(coordinate.longitude.toFixed(7)),
          }
        : v,
    );
    setVerticesState(nextVertices);
    syncDraft({ vertices: nextVertices });
  }

  function removeVertex(index) {
    if (index < 0 || index >= vertices.length) {
      return;
    }
    const removed = vertices[index];
    const nextVertices = vertices.filter((_, i) => i !== index);
    const nextRedo = [...redoStack, removed];
    setVerticesState(nextVertices);
    setRedoStackState(nextRedo);
    setSelectedIndex(null);
    syncDraft({ vertices: nextVertices, redoStack: nextRedo });
  }

  function undo() {
    if (vertices.length === 0) {
      return;
    }
    const removed = vertices[vertices.length - 1];
    const nextVertices = vertices.slice(0, -1);
    const nextRedo = [...redoStack, removed];
    setVerticesState(nextVertices);
    setRedoStackState(nextRedo);
    setSelectedIndex(nextVertices.length > 0 ? nextVertices.length - 1 : null);
    syncDraft({ vertices: nextVertices, redoStack: nextRedo });
  }

  function redo() {
    if (redoStack.length === 0) {
      return;
    }
    const restored = redoStack[redoStack.length - 1];
    const nextRedo = redoStack.slice(0, -1);
    const nextVertices = [...vertices, restored];
    setVerticesState(nextVertices);
    setRedoStackState(nextRedo);
    setSelectedIndex(nextVertices.length - 1);
    syncDraft({ vertices: nextVertices, redoStack: nextRedo });
  }

  function clear() {
    setVerticesState([]);
    setRedoStackState([]);
    setSelectedIndex(null);
    setEditingFieldIdState(null);
    setEditingFieldNameState(null);
    syncDraft({
      vertices: [],
      redoStack: [],
      editingFieldId: null,
      editingFieldName: null,
    });
  }

  const previewMetrics = computePreviewMetrics(vertices);
  const geoJson = coordsToGeoJsonPolygon(vertices);

  return {
    vertices,
    isDrawing,
    selectedIndex,
    setSelectedIndex,
    editingFieldId,
    editingFieldName,
    canUndo: vertices.length > 0,
    canRedo: redoStack.length > 0,
    canFinish: vertices.length >= 3,
    previewMetrics,
    geoJson,
    startDrawing,
    stopDrawing,
    addVertex,
    updateVertex,
    removeVertex,
    undo,
    redo,
    clear,
  };
}

export default usePolygon;
