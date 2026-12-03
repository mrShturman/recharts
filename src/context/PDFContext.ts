import { createContext, useContext } from 'react';

export const PDFContext = createContext(false);

export function useIsPDF(): boolean {
  return useContext(PDFContext);
}
