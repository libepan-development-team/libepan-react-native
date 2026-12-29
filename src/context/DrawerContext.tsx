import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface DrawerContextValue {
  isOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  setOpen: (open: boolean) => void;
  algorithmSheetVisible: boolean;
  openAlgorithmSheet: () => void;
  closeAlgorithmSheet: () => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function DrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [algorithmSheetVisible, setAlgorithmSheetVisible] = useState(false);

  const openDrawer = useCallback(() => setIsOpen(true), []);
  const closeDrawer = useCallback(() => setIsOpen(false), []);
  const toggleDrawer = useCallback(() => setIsOpen((prev) => !prev), []);
  const openAlgorithmSheet = useCallback(() => {
    setIsOpen(false);
    setAlgorithmSheetVisible(true);
  }, []);
  const closeAlgorithmSheet = useCallback(() => setAlgorithmSheetVisible(false), []);

  const value = useMemo<DrawerContextValue>(
    () => ({
      isOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      setOpen: setIsOpen,
      algorithmSheetVisible,
      openAlgorithmSheet,
      closeAlgorithmSheet,
    }),
    [
      isOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      algorithmSheetVisible,
      openAlgorithmSheet,
      closeAlgorithmSheet,
    ]
  );

  return <DrawerContext.Provider value={value}>{children}</DrawerContext.Provider>;
}

export function useDrawer(): DrawerContextValue {
  const ctx = useContext(DrawerContext);
  if (!ctx) {
    throw new Error('useDrawer must be used within a DrawerProvider');
  }
  return ctx;
}
