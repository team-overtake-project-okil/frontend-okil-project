import { useState } from "react";
import {
  XMarkIcon,
  CheckIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { Switch } from "./components/ui/switch";
export default function DebugView({
  categories,
  types,
  category,
  pointType,
  showAll,
  loading,
  count,
  error,
  onCategory,
  onType,
  onAll,
  onClose,
}: {
  categories: [string, string][];
  types: string[];
  category: string;
  pointType: string;
  showAll: boolean;
  loading: boolean;
  count: number;
  error: string;
  onCategory: (value: string) => void;
  onType: (value: string) => void;
  onAll: (value: boolean) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  return (
    <aside
      className="debug-view-panel debug-surface absolute top-3 bottom-10 left-3 z-5 w-70 overflow-y-auto rounded-3xl border border-[#e5eae5] bg-[#f9fbfa] shadow-[0_4px_24px_#25392d14] [scrollbar-color:#d1dbd3_transparent] scrollbar-thin min-[701px]:max-[900px]:top-18.5 max-[700px]:top-29.5 max-[700px]:right-3 max-[700px]:z-6 max-[700px]:w-auto"
      aria-label="Вигляд карти"
    >
      <div className="debug-panel-heading flex items-start justify-between gap-3 border-b border-[#e5eae5] px-4 py-3">
        <div>
          <p className="debug-eyebrow mb-1 text-[11px] leading-normal font-semibold tracking-[0.08em] text-[#7b8980] uppercase">
            Налаштування карти
          </p>
          <h2>Вигляд</h2>
        </div>
        <button
          className="debug-close grid size-7 shrink-0 place-items-center rounded-full border-0 bg-transparent p-1 text-[#343837] hover:!bg-transparent hover:text-[#343837]!"
          onClick={onClose}
          aria-label="Закрити вигляд"
        >
          <XMarkIcon />
        </button>
      </div>
      <div className="debug-view-body p-4">
        <h3 className="mb-3">Категорія</h3>
        <div
          className="debug-category-buttons mb-4 flex flex-wrap gap-1.5"
          role="group"
          aria-label="Категорія"
        >
          <button
            className="rounded-full border border-[#d9e1da] bg-transparent px-2.5 py-1.5 text-xs aria-pressed:border-[#a9c4b0] aria-pressed:bg-[#e6eee7] aria-pressed:text-[#405c4a]"
            aria-pressed={!category}
            onClick={() => {
              onCategory("");
              setQuery("");
            }}
          >
            Усі категорії
          </button>
          {categories.map(([key, title]) => (
            <button
              key={key}
              className="rounded-full border border-[#d9e1da] bg-transparent px-2.5 py-1.5 text-xs aria-pressed:border-[#a9c4b0] aria-pressed:bg-[#e6eee7] aria-pressed:text-[#405c4a]"
              aria-pressed={category === key}
              onClick={() => {
                onCategory(key);
                setQuery("");
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="debug-layer-switch mb-4 flex items-center justify-between gap-3 border-y border-[#e5eae5] py-3.5 **:data-[slot=switch-thumb]:size-5.25! **:data-[slot=switch-thumb]:translate-none! **:data-[slot=switch-thumb]:bg-white! **:data-[slot=switch-thumb]:transform-[translateX(0)]! **:[[role=switch]]:h-6.25! **:[[role=switch]]:w-10.5! **:[[role=switch]]:rounded-full! **:[[role=switch]]:border-0! **:[[role=switch]]:bg-[#e4e9e5]! **:[[role=switch]]:p-0.5! [&_[role=switch][data-checked]]:bg-[#819c88]! [&_[role=switch][data-checked]_[data-slot=switch-thumb]]:transform-[translateX(17px)]!">
          <div>
            <h3 className="mb-1">Усі POI на карті</h3>
            <p className="text-[11px] text-[#77817d]">
              За обраною категорією та типом
            </p>
          </div>
          <Switch
            aria-label="Усі POI на карті"
            checked={showAll}
            onCheckedChange={onAll}
          />
        </div>
        {showAll && (
          <p
            role="status"
            className="debug-layer-status -mt-2 mb-5 text-[11px] text-[#77817d]"
          >
            {loading ? "Завантаження POI…" : `${count} POI на карті`}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <h3 className="mb-3">Тип POI</h3>
        <label className="debug-type-search flex items-center gap-2.5 rounded-xl border border-[#d9e1da] bg-white px-2.5 py-2.25 [&_svg]:w-4.25 [&_svg]:text-[#8e8e93]">
          <MagnifyingGlassIcon />
          <input
            className="w-full border-0 bg-transparent text-[11px] outline-none"
            aria-label="Знайти тип POI"
            placeholder="Знайти тип, наприклад pharmacy"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div
          className="debug-type-options mt-3 flex flex-col gap-1"
          role="group"
          aria-label="Тип POI"
        >
          <button
            className="flex items-center justify-between rounded-xl border-0 bg-transparent px-2.5 py-2 text-left text-xs hover:bg-[#e6eee7] hover:text-[#405c4a] aria-pressed:bg-[#e6eee7] aria-pressed:text-[#405c4a]"
            aria-pressed={!pointType}
            onClick={() => onType("")}
          >
            Усі типи{!pointType && <CheckIcon />}
          </button>
          {types
            .filter((type) => type.toLowerCase().includes(query.toLowerCase()))
            .map((type) => (
              <button
                key={type}
                className="flex items-center justify-between rounded-xl border-0 bg-transparent px-2.5 py-2 text-left text-xs hover:bg-[#e6eee7] hover:text-[#405c4a] aria-pressed:bg-[#e6eee7] aria-pressed:text-[#405c4a]"
                aria-pressed={pointType === type}
                onClick={() => onType(type)}
              >
                {type}
                {pointType === type && <CheckIcon />}
              </button>
            ))}
        </div>
        {types.every(
          (type) => !type.toLowerCase().includes(query.toLowerCase()),
        ) && (
          <p className="debug-muted text-[11px] text-[#77817d]">
            Типів за цим запитом немає.
          </p>
        )}
      </div>
    </aside>
  );
}
