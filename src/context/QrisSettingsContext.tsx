import { createContext, useContext } from 'react';

export const QrisSettingsContext = createContext<(() => void) | null>(null);

export function useQrisSettingsOpener(): (() => void) | null {
  return useContext(QrisSettingsContext);
}
