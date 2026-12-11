import type { MouseEvent } from "react";
import { getResolution, isValidCell } from "h3-js";
import { H3_RES } from "./h3";

export function linkedHexagonId(path: string): string | null {
  const id = /^\/\?hex=([0-9a-f]{15})(?:#map)?$/i.exec(path)?.[1].toLowerCase();
  return id && isValidCell(id) && getResolution(id) === H3_RES ? id : null;
}

export function activateHexagonLink(
  event: MouseEvent<HTMLElement>,
  onHexagonLink?: (id: string) => void,
) {
  if (!onHexagonLink || event.defaultPrevented || event.button !== 0 ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  const id = linkedHexagonId(link?.getAttribute("href") ?? "");
  if (!id) return;

  event.preventDefault();
  onHexagonLink(id);
}
