import { useState, useCallback, useEffect, useRef } from 'react';

export type PanelSize = 'small' | 'medium' | 'large' | 'custom';
export type PanelTab = 'directions' | 'map' | 'radio' | 'video';

interface FloatingPanelState {
  position: { x: number; y: number };
  size: PanelSize;
  customDimensions?: { width: number; height: number };
  currentTab: PanelTab;
  isMinimized: boolean;
  isDragging: boolean;
  isResizing: boolean;
}

const SIZE_PRESETS = {
  small: { width: 400, height: 300 },
  medium: { width: 600, height: 400 },
  large: { width: 800, height: 600 },
};

const MIN_WIDTH = 300;
const MIN_HEIGHT = 200;
const MAX_WIDTH = 1200;
const MAX_HEIGHT = 800;
const SNAP_THRESHOLD = 50;

export function useFloatingPanel(defaultSize: PanelSize = 'medium', defaultTab: PanelTab = 'directions') {
  const [state, setState] = useState<FloatingPanelState>(() => ({
    position: { x: window.innerWidth / 2, y: window.innerHeight - 250 },
    size: defaultSize,
    currentTab: defaultTab,
    isMinimized: false,
    isDragging: false,
    isResizing: false,
  }));

  const dragStartRef = useRef({ x: 0, y: 0 });
  const resizeStartRef = useRef({ x: 0, y: 0, width: 0, height: 0 });

  const getCurrentDimensions = useCallback(() => {
    if (state.size === 'custom' && state.customDimensions) {
      return state.customDimensions;
    }
    return SIZE_PRESETS[state.size as keyof typeof SIZE_PRESETS] || SIZE_PRESETS.medium;
  }, [state.size, state.customDimensions]);

  const startDrag = useCallback((e: React.MouseEvent) => {
    dragStartRef.current = {
      x: e.clientX - state.position.x,
      y: e.clientY - state.position.y,
    };
    setState(prev => ({ ...prev, isDragging: true }));
  }, [state.position]);

  const handleDrag = useCallback((e: MouseEvent) => {
    if (!state.isDragging) return;

    let newX = e.clientX - dragStartRef.current.x;
    let newY = e.clientY - dragStartRef.current.y;

    // Constrain to viewport
    const dims = getCurrentDimensions();
    newX = Math.max(dims.width / 2, Math.min(newX, window.innerWidth - dims.width / 2));
    newY = Math.max(100, Math.min(newY, window.innerHeight - 100));

    // Snap to center
    const centerX = window.innerWidth / 2;
    if (Math.abs(newX - centerX) < SNAP_THRESHOLD) {
      newX = centerX;
    }

    setState(prev => ({ ...prev, position: { x: newX, y: newY } }));
  }, [state.isDragging, getCurrentDimensions]);

  const stopDrag = useCallback(() => {
    setState(prev => ({ ...prev, isDragging: false }));
  }, []);

  const startResize = useCallback((e: React.MouseEvent) => {
    const dims = getCurrentDimensions();
    resizeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      width: dims.width,
      height: dims.height,
    };
    setState(prev => ({ ...prev, isResizing: true }));
  }, [getCurrentDimensions]);

  const handleResize = useCallback((e: MouseEvent) => {
    if (!state.isResizing) return;

    const deltaX = e.clientX - resizeStartRef.current.x;
    const deltaY = e.clientY - resizeStartRef.current.y;

    const newWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, resizeStartRef.current.width + deltaX));
    const newHeight = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, resizeStartRef.current.height + deltaY));

    setState(prev => ({
      ...prev,
      size: 'custom',
      customDimensions: { width: newWidth, height: newHeight },
    }));
  }, [state.isResizing]);

  const stopResize = useCallback(() => {
    setState(prev => ({ ...prev, isResizing: false }));
  }, []);

  const setSize = useCallback((size: PanelSize) => {
    setState(prev => ({ ...prev, size, customDimensions: undefined }));
  }, []);

  const setTab = useCallback((tab: PanelTab) => {
    setState(prev => ({ ...prev, currentTab: tab }));
  }, []);

  const toggleMinimize = useCallback(() => {
    setState(prev => ({ ...prev, isMinimized: !prev.isMinimized }));
  }, []);

  useEffect(() => {
    if (state.isDragging) {
      window.addEventListener('mousemove', handleDrag);
      window.addEventListener('mouseup', stopDrag);
      return () => {
        window.removeEventListener('mousemove', handleDrag);
        window.removeEventListener('mouseup', stopDrag);
      };
    }
  }, [state.isDragging, handleDrag, stopDrag]);

  useEffect(() => {
    if (state.isResizing) {
      window.addEventListener('mousemove', handleResize);
      window.addEventListener('mouseup', stopResize);
      return () => {
        window.removeEventListener('mousemove', handleResize);
        window.removeEventListener('mouseup', stopResize);
      };
    }
  }, [state.isResizing, handleResize, stopResize]);

  return {
    state,
    dimensions: getCurrentDimensions(),
    startDrag,
    startResize,
    setSize,
    setTab,
    toggleMinimize,
  };
}
