// Порівняння ділянок, панель зупинки і розгортання карти
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { comparisonLabels } from "./hexagonAssessment";
import { useExpandedMapFocus } from "./useExpandedMapFocus";
import type { HexStopProperties } from "./useStopsByHex";

export function useMapWorkspace() {
  const [assessmentExpanded, setAssessmentExpanded] = useState(false);
  const [openCategory, setOpenCategory] = useState<{
    hexId: string;
    category: string;
  } | null>(null);
  const [selectedHexId, setSelectedHexId] = useState<string | null>(null);
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelStop, setPanelStop] = useState<HexStopProperties | null>(null);
  // Stays after panelStop clears so the route list can slide away.
  const [retainedStop, setRetainedStop] = useState<HexStopProperties | null>(
    null,
  );
  if (panelStop !== null && panelStop !== retainedStop) {
    setRetainedStop(panelStop);
  }
  const panelOpenRef = useRef(false);
  const panelStopRef = useRef<HexStopProperties | null>(null);
  const restoreSlidersRef = useRef(false);
  useEffect(() => {
    panelOpenRef.current = panelOpen;
  }, [panelOpen]);
  const [expanded, setExpanded] = useState(false);
  const [routesEnabled, setRoutesEnabled] = useState(false);
  const mapTransition = useRef<Animation | null>(null);
  useEffect(() => () => mapTransition.current?.cancel(), []);

  const changeMapSize = useCallback((nextExpanded: boolean, openPanel: boolean) => {
    const update = () => {
      setExpanded(nextExpanded);
      setPanelOpen(openPanel);
    };
    const surface = document.querySelector<HTMLElement>("#map > .map-workspace");
    if (!surface?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      update();
      return;
    }

    const opacity = Number(getComputedStyle(surface).opacity);
    mapTransition.current?.cancel();
    const exit = surface.animate(
      [{ opacity }, { opacity: 0 }],
      { duration: 110, easing: "ease-out", fill: "forwards" },
    );
    mapTransition.current = exit;
    void exit.finished.then(() => {
      if (mapTransition.current !== exit) return;
      flushSync(update);
      exit.cancel();
      const enter = surface.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 200, easing: "ease-out" },
      );
      mapTransition.current = enter;
      void enter.finished.then(() => {
        if (mapTransition.current === enter) mapTransition.current = null;
      }, () => {});
    }, () => {});
  }, []);
  const clearStopPanel = useCallback(() => {
    if (panelStopRef.current === null) return;
    panelStopRef.current = null;
    setPanelStop(null);
    if (!restoreSlidersRef.current) setPanelOpen(false);
    restoreSlidersRef.current = false;
  }, []);
  const onExpandedEscape = useCallback(() => {
    if (panelStopRef.current) {
      clearStopPanel();
      return;
    }
    changeMapSize(false, false);
  }, [clearStopPanel, changeMapSize]);
  const { sectionRef, expandRef } = useExpandedMapFocus({
    expanded,
    onEscape: onExpandedEscape,
  });
  const prepareComparison = () => {
    clearStopPanel();
    setRoutesEnabled(false);
  };
  const takeStopInPanel = useCallback((stop: HexStopProperties) => {
    setComparisonOpen(false);
    if (panelStopRef.current === null) {
      restoreSlidersRef.current = panelOpenRef.current;
    }
    panelStopRef.current = stop;
    setPanelStop(stop);
    setPanelOpen(true);
    return true;
  }, []);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const restoreToggleFocus = useRef(false);
  useEffect(() => {
    if (!panelOpen && restoreToggleFocus.current) {
      restoreToggleFocus.current = false;
      toggleRef.current?.focus();
    }
  }, [panelOpen]);
  useEffect(() => {
    if (!panelOpen) return;
    if (!panelStopRef.current) {
      panelRef.current
        ?.querySelector<HTMLButtonElement>(".weights-close")
        ?.focus();
    }
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !expanded) {
        if (panelStopRef.current) {
          panelStopRef.current = null;
          setPanelStop(null);
          if (!restoreSlidersRef.current) setPanelOpen(false);
          restoreSlidersRef.current = false;
          return;
        }
        restoreToggleFocus.current = true;
        setPanelOpen(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [panelOpen, expanded, panelRef, toggleRef]);
  useEffect(() => {
    if (!panelStop) return;
    panelRef.current
      ?.querySelector<HTMLButtonElement>(".stop-panel-close")
      ?.focus();
  }, [panelStop, panelRef]);
  const closePanel = () => {
    panelStopRef.current = null;
    restoreSlidersRef.current = false;
    setPanelStop(null);
    restoreToggleFocus.current = true;
    setPanelOpen(false);
  };

  return {
    refs: { sectionRef, expandRef, panelRef, toggleRef },
    selectedHexId,
    setSelectedHexId,
    comparisonIds,
    comparisonOpen,
    assessmentExpanded,
    setAssessmentExpanded,
    openCategory,
    setOpenCategory,
    canAddToComparison:
      selectedHexId !== null && !comparisonIds.includes(selectedHexId),
    atComparisonLimit: comparisonIds.length === comparisonLabels.length,
    panelOpen,
    panelStop,
    faceStop: panelStop ?? retainedStop,
    expanded,
    routesEnabled,
    clearStopPanel,
    prepareComparison,
    takeStopInPanel,
    closePanel,
    onRoutesChange: (enabled: boolean) => {
      if (enabled) setComparisonOpen(false);
      setRoutesEnabled(enabled);
    },
    onTogglePanel: () => {
      if (panelStopRef.current) {
        restoreSlidersRef.current = true;
        clearStopPanel();
        return;
      }
      setPanelOpen(!panelOpen);
    },
    onToggleExpanded: (options?: { keepPanelClosed?: boolean }) => {
      if (expanded) clearStopPanel();
      const next = !expanded;
      changeMapSize(next, next && !options?.keepPanelClosed && !comparisonOpen);
    },
    onExpandForDetails: () => {
      setAssessmentExpanded(true);
      changeMapSize(true, false);
    },
    onToggleCategory: (category: string) =>
      setOpenCategory((current) =>
        current?.hexId === selectedHexId && current.category === category
          ? null
          : selectedHexId
            ? { hexId: selectedHexId, category }
            : null,
      ),
    onAddToComparison: () => {
      if (selectedHexId === null) return;
      prepareComparison();
      setComparisonIds((ids) => {
        if (ids.includes(selectedHexId)) return ids;
        if (ids.length < comparisonLabels.length) return [...ids, selectedHexId];
        return [...ids.slice(0, -1), selectedHexId];
      });
    },
    onToggleComparison: () => {
      if (!comparisonOpen) prepareComparison();
      setComparisonOpen(!comparisonOpen);
    },
    onRemoveComparison: (id: string) => {
      setComparisonIds(comparisonIds.filter((item) => item !== id));
      if (comparisonIds.length <= 2) setComparisonOpen(false);
    },
    clearComparison: () => {
      setComparisonIds([]);
      setComparisonOpen(false);
    },
  };
}
