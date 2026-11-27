import { useCallback, useEffect, useRef, useState } from "react";
import { fetcher } from "./fetcher";
import type { MobilityAnchor } from "./mobilityAnchors";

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
const lifetimeMs = 4 * 60 * 60 * 1000;
const emptyPlaces: Places = {
  anchors: [],
  personalRoutesEnabled: false,
  selectedPresetId: null,
};

function readRecord(): LocalPlaces | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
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
    localStorage.setItem(storageKey, JSON.stringify(record));
  } catch {
    // Keep using the map when browser storage is unavailable.
  }
}

export function useMobilityPlaces() {
  const [record, setRecord] = useState(() => {
    const saved = readRecord();
    return isExpired(saved?.snapshot) ? null : saved;
  });
  const current = useRef(record);
  const writes = useRef(Promise.resolve());

  const acceptSaved = useCallback(
    (expected: LocalPlaces, snapshot: Snapshot) => {
      if (current.current !== expected) return;
      if (!Array.isArray(snapshot?.anchors) || isExpired(snapshot)) return;
      const next = { token: expected.token, snapshot, pending: false };
      current.current = next;
      setRecord(next);
      if ((readRecord()?.snapshot?.revision ?? 0) <= snapshot.revision) {
        writeRecord(next);
      }
    },
    [],
  );

  const save = useCallback(
    (pending: LocalPlaces) => {
      writes.current = writes.current.then(async () => {
        if (current.current !== pending || isExpired(pending.snapshot)) return;
        try {
          const saved: Snapshot = await fetcher(endpoint, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${pending.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(pending.snapshot),
            keepalive: true,
          });
          acceptSaved(pending, saved);
        } catch {
          // The saved browser copy is retried after a reload or reconnect.
        }
      });
    },
    [acceptSaved],
  );

  useEffect(() => {
    const initial = current.current;
    const controller = new AbortController();
    if (!initial && isExpired(readRecord()?.snapshot)) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // Expired places are ignored when browser storage cannot be changed.
      }
    }
    if (initial?.pending) {
      save(initial);
    } else if (initial) {
      void fetcher(endpoint, {
        headers: { Authorization: `Bearer ${initial.token}` },
        cache: "no-store",
        signal: controller.signal,
      })
        .then((saved: Snapshot | null) => {
          if (saved && !controller.signal.aborted) acceptSaved(initial, saved);
        })
        .catch(() => {
          // The last saved places remain available while the server is offline.
        });
    }
    const retry = () => {
      if (current.current?.pending) save(current.current);
    };
    window.addEventListener("online", retry);
    return () => {
      controller.abort();
      window.removeEventListener("online", retry);
    };
  }, [acceptSaved, save]);

  const updatePlaces = (change: (places: Places) => Places) => {
    const previous = current.current;
    const places = previous?.snapshot ?? emptyPlaces;
    const next = change(places);
    if (next === places) return;
    const revision = Math.max(
      Date.now(),
      (readRecord()?.snapshot?.revision ?? 0) + 1,
      (previous?.snapshot?.revision ?? 0) + 1,
    );
    const pending = {
      token: previous?.token ?? crypto.randomUUID(),
      snapshot: { ...next, revision },
      pending: true,
    };
    current.current = pending;
    setRecord(pending);
    writeRecord(pending);
    save(pending);
  };

  return { places: record?.snapshot ?? emptyPlaces, updatePlaces };
}
