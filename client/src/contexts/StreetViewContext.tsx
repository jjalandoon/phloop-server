import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useStreetViewReducer } from '../hooks/useStreetView';
import type {
  StreetViewState,
  StreetViewAction,
} from '../hooks/useStreetView';

interface StreetViewContextType {
  state: StreetViewState;
  dispatch: React.Dispatch<StreetViewAction>;
  isInitialized: boolean;
}

const StreetViewContext = createContext<StreetViewContextType | undefined>(
  undefined
);

export function StreetViewProvider({ children }: { children: ReactNode }) {
  const { state, dispatch, isInitialized } = useStreetViewReducer();

  return (
    <StreetViewContext.Provider value={{ state, dispatch, isInitialized }}>
      {children}
    </StreetViewContext.Provider>
  );
}

export function useStreetViewContext() {
  const context = useContext(StreetViewContext);
  if (context === undefined) {
    throw new Error(
      'useStreetViewContext must be used within a StreetViewProvider'
    );
  }
  return context;
}
