// Оцінки гексагонів і вибраної ділянки, разом із вагами пріоритетів
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  buildAssessmentWeights,
  defaultTogglers,
  sameWeights,
  type AssessmentWeights,
  type TogglerState,
  type TogglerStates,
} from "./assessmentWeights";
import {
  getHexagonRatings,
  hexagonAssessmentOptions,
} from "./hexagonAssessment";
import {
  defaultAnchors,
  MAX_ANCHORS,
  sameAnchors,
  validAnchors,
  type MobilityAnchor,
} from "./mobilityAnchors";
import { mobilityPresets, presetAnchors } from "./mobilityPresets";
import { useMobilityPlaces } from "./useMobilityPlaces";
import { withIntegerRating, type Hexagon } from "./hexagonRating";

const emptyHexagons: Hexagon[] = [];

export function useMapRatings(selectedHexId: string | null) {
  const {
    places: { anchors, personalRoutesEnabled, selectedPresetId },
    updatePlaces,
    persistPlaces,
  } = useMobilityPlaces();
  const [appliedAnchors, setAppliedAnchors] = useState(defaultAnchors);
  const selectedPreset = mobilityPresets.find(
    (preset) => preset.id === selectedPresetId,
  );
  const [appliedRoutesEnabled, setAppliedRoutesEnabled] = useState(false);
  const activeAnchors = useMemo(
    () => (appliedRoutesEnabled ? appliedAnchors : []),
    [appliedRoutesEnabled, appliedAnchors],
  );
  const anchorsDirty =
    personalRoutesEnabled !== appliedRoutesEnabled ||
    (personalRoutesEnabled && !sameAnchors(anchors, appliedAnchors));
  const [togglers, setTogglers] = useState(defaultTogglers);
  // Keep draft priorities separate from the values used by the map.
  const [appliedTogglers, setAppliedTogglers] = useState<TogglerStates | null>(
    null,
  );
  const assessmentWeights = useMemo(
    () => ({
      ...buildAssessmentWeights(appliedTogglers ?? defaultTogglers()),
      ...(!appliedRoutesEnabled ? { weight_mobility: 0 } : {}),
    }),
    [appliedTogglers, appliedRoutesEnabled],
  );
  const {
    data: hexagonsData = emptyHexagons,
    isError: isHexagonsError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["hexagons", assessmentWeights, activeAnchors],
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    queryFn: async ({ queryKey, signal }) => {
      const weights = queryKey[1] as AssessmentWeights | null;
      const hexagons = await getHexagonRatings(weights, signal, activeAnchors);
      return hexagons.map(withIntegerRating);
    },
  });
  const assessment = useQuery(
    hexagonAssessmentOptions(selectedHexId, assessmentWeights, activeAnchors),
  );
  const dirty =
    anchorsDirty ||
    !sameWeights(
      buildAssessmentWeights(togglers),
      buildAssessmentWeights(appliedTogglers ?? defaultTogglers()),
    );
  const updateToggler = (id: string, patch: Partial<TogglerState>) =>
    setTogglers((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  const applyPriorities = (nextAnchors: MobilityAnchor[], routesEnabled: boolean) => {
    if (routesEnabled && !validAnchors(nextAnchors)) return;
    const routesUnchanged = routesEnabled === appliedRoutesEnabled &&
      (!routesEnabled || sameAnchors(nextAnchors, appliedAnchors));
    setAppliedAnchors(nextAnchors.map((point) => ({ ...point })));
    setAppliedRoutesEnabled(routesEnabled);
    const nextAppliedTogglers = { ...togglers };
    const nextWeights = {
      ...buildAssessmentWeights(nextAppliedTogglers),
      ...(!routesEnabled ? { weight_mobility: 0 } : {}),
    };
    const weightsUnchanged = sameWeights(assessmentWeights, nextWeights);

    setAppliedTogglers(nextAppliedTogglers);
    if (weightsUnchanged && routesUnchanged) {
      void refetch();
      if (selectedHexId) void assessment.refetch();
    }
  };

  return {
    hexagonsData,
    isHexagonsError,
    isFetching,
    refetch,
    assessmentData: assessment.data,
    showAssessmentSkeleton:
      assessment.isLoading || (assessment.isError && assessment.isFetching),
    isAssessmentError: assessment.isError,
    isAssessmentFetching: assessment.isFetching,
    refetchAssessment: assessment.refetch,
    assessmentWeights,
    anchors,
    appliedAnchors: activeAnchors,
    personalRoutesEnabled,
    appliedRoutesEnabled,
    setPersonalRoutesEnabled: (enabled: boolean) =>
      updatePlaces((places) =>
        places.personalRoutesEnabled === enabled
          ? places
          : { ...places, personalRoutesEnabled: enabled },
      ),
    selectedPresetId,
    presetModified: Boolean(
      selectedPreset && !sameAnchors(anchors, presetAnchors(selectedPreset)),
    ),
    selectPreset: (id: string) => {
      if (id === "custom") {
        updatePlaces((places) => ({ ...places, selectedPresetId: id }));
        return;
      }
      const preset = mobilityPresets.find((item) => item.id === id);
      if (!preset) return;
      const nextPlaces = {
        anchors: presetAnchors(preset),
        selectedPresetId: id,
        personalRoutesEnabled: true,
      };
      updatePlaces(() => nextPlaces);
      persistPlaces(nextPlaces);
      applyPriorities(nextPlaces.anchors, true);
    },
    canApply: !personalRoutesEnabled || validAnchors(anchors),
    saveAnchor: (point: MobilityAnchor) =>
      updatePlaces((places) => {
        if (places.anchors.some((item) => item.id === point.id)) {
          return {
            ...places,
            anchors: places.anchors.map((item) =>
              item.id === point.id ? point : item,
            ),
          };
        }
        return places.anchors.length < MAX_ANCHORS
          ? { ...places, anchors: [...places.anchors, point] }
          : places;
      }),
    removeAnchor: (id: string) =>
      updatePlaces((places) => ({
        ...places,
        anchors: places.anchors.filter((point) => point.id !== id),
      })),
    togglers,
    dirty,
    updateToggler,
    handleApply: () => {
      if (personalRoutesEnabled && !validAnchors(anchors)) return;
      persistPlaces();
      applyPriorities(anchors, personalRoutesEnabled);
    },
    handleReset: () => {
      setTogglers(defaultTogglers());
      updatePlaces((places) =>
        places.anchors.length ||
        places.personalRoutesEnabled ||
        places.selectedPresetId
          ? {
              anchors: defaultAnchors(),
              personalRoutesEnabled: false,
              selectedPresetId: null,
            }
          : places,
      );
    },
  };
}
