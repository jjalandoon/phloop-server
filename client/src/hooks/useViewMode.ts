import { useState } from 'react';

export type ViewMode = 'windshield' | 'interior';

export function useViewMode() {
  const [viewMode, setViewMode] = useState<ViewMode>('windshield');

  const toggleViewMode = () => {
    setViewMode((current) => (current === 'windshield' ? 'interior' : 'windshield'));
  };

  return {
    viewMode,
    setViewMode,
    toggleViewMode,
  };
}
