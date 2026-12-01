import { useCallback, useEffect, useRef, useState } from "react";
import { fetcher } from "./fetcher";
import { sameAnchors, type MobilityAnchor } from "./mobilityAnchors";

type Places = {
  anchors: MobilityAnchor[];
  personalRoutesEnabled: boolean;
  selectedPresetId: string | null;
};

type Snapshot = Places & { revision: number };
type LocalPlaces = {
  token: string;
  snapshot: Snapshot | null;
  pending: boolean;
};

const storageKey = "okil.mobility.places.v1";
const endpoint = "/mobility/places";
const lifetimeMs = 2 * 60 * 60 * 1000;
const emptyPlaces: Places = {
  anchors: [],
  personalRoutesEnabled: false,
  selectedPresetId: null,
};

function readRecord(): LocalPlaces | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (typeof saved?.token !== "string") return null;
    if (saved.snapshot && !Array.isArray(saved.snapshot.anchors)) return null;
    return saved;
  } catch {
    return null;
  }
}

function isExpired(snapshot: Snapshot | null | undefined) {
  return snapshot != null && snapshot.revision <= Date.now() - lifetimeMs;
}

function writeRecord(record: LocalPlaces) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(record));
  } catch {
    // Keep using the map when browser storage is unavailable.
  }
}

function samePlaces(a: Places, b: Places) {
  return (
    a.personalRoutesEnabled === b.personalRoutesEnabled &&
    a.selectedPresetId === b.selectedPresetId &&
    sameAnchors(a.anchors, b.anchors) &&
    a.anchors.every(
      (point, i) =>
        point.id === b.anchors[i].id &&
        point.address === b.anchors[i].address &&
        point.source === b.anchors[i].source,
    )
  );
}

export function useMobilityPlaces() {
  const [record] = useState(() => {
    const saved = readRecord();
    return isExpired(saved?.snapshot) ? null : saved;
  });
  const [places, setPlaces] = useState<Places>(record?.snapshot ?? emptyPlaces);
  const current = useRef(record);
  const edited = useRef(false);

  const acceptSaved = useCallback(
    (expected: LocalPlaces, snapshot: Snapshot) => {
      if (
        current.current !== expected ||
        !Array.isArray(snapshot?.anchors) ||
        isExpired(snapshot) ||
        snapshot.revision < (expected.snapshot?.revision ?? 0)
      )
        return false;
      const next = { token: expected.token, snapshot, pending: false };
      current.current = next;
      writeRecord(next);
      return true;
    },
    [],
  );

  useEffect(() => {
    const initial = current.current;
    const controller = new AbortController();
    try {
      // Previous versions kept unapplied edits across tabs.
      localStorage.removeItem(storageKey);
      if (!initial && isExpired(readRecord()?.snapshot)) {
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      // The map also works when browser storage is blocked.
    }
    if (initial) {
      void fetcher(endpoint, {
        headers: { Authorization: `Bearer ${initial.token}` },
        cache: "no-store",
        signal: controller.signal,
      })
        .then((saved: Snapshot | null) => {
          if (
            saved &&
            !controller.signal.aborted &&
            acceptSaved(initial, saved) &&
            !edited.current
          )
            setPlaces(saved);
        })
        .catch(() => {
          // The last saved places remain available while the server is offline.
        });
    }
    return () => controller.abort();
  }, [acceptSaved]);

  const updatePlaces = (change: (places: Places) => Places) => {
    edited.current = true;
    setPlaces(change);
  };

  const persistPlaces = (nextPlaces = places) => {
    const previous = current.current;
    if (!previous && samePlaces(nextPlaces, emptyPlaces)) return;
    if (
      previous?.snapshot &&
      !previous.pending &&
      !isExpired(previous.snapshot) &&
      samePlaces(nextPlaces, previous.snapshot)
    )
      return;
    const revision = Math.max(
      Date.now(),
      (previous?.snapshot?.revision ?? 0) + 1,
    );
    const pending = {
      token: previous?.token ?? crypto.randomUUID(),
      snapshot: { ...nextPlaces, revision },
      pending: true,
    };
    current.current = pending;
    writeRecord(pending);
    void fetcher(endpoint, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${pending.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(pending.snapshot),
      keepalive: true,
    })
      .then((saved: Snapshot) => acceptSaved(pending, saved))
      .catch(() => {
        // Keep the applied places for this tab. A later Apply can retry.
      });
  };

  return { places, updatePlaces, persistPlaces };
}
