import { getResolution, isValidCell } from "h3-js";
import { H3_RES } from "./h3";

export function linkedHexagonId(path: string): string | null {
  const id = /^\/\?hex=([0-9a-f]{15})(?:#map)?$/i.exec(path)?.[1].toLowerCase();
  return id && isValidCell(id) && getResolution(id) === H3_RES ? id : null;
}
