import { useState } from "react";
import {
  XMarkIcon,
  Squares2X2Icon,
  CheckIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { Switch } from "./components/ui/switch";
export default function DebugView({
  open,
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
  open: boolean;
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
    <aside className="debug-view-panel debug-surface debug-left-panel absolute top-3 bottom-10 left-3 z-5 w-70 overflow-y-auto rounded-3xl border border-[#e5eae5] bg-[#f9fbfa] shadow-[0_4px_24px_#25392d14] [scrollbar-color:#d1dbd3_transparent] scrollbar-thin max-[900px]:top-18.5 max-[700px]:top-29.5 max-[700px]:right-3 max-[700px]:z-6 max-[700px]:w-auto" hidden={!open} inert={!open} aria-label="Вигляд карти">
      <header className="debug-panel-heading assistant-panel-heading flex items-start justify-between gap-3 border-b border-[#e5eae5] px-4 py-3 [&_h2]:text-base [&_h2]:font-semibold">
        <Squares2X2Icon aria-hidden="true" />
        <h2>Вигляд</h2>
        <button
          className="debug-close grid size-7 shrink-0 place-items-center rounded-full border-0 bg-transparent p-1 text-[#343837]"
          onClick={onClose}
          aria-label="Закрити вигляд"
        >
          <XMarkIcon aria-hidden="true" />
        </button>
      </header>
      <div className="debug-view-body p-4 [&_h3]:mb-3 [&_h3]:text-[13px] [&_h3]:font-medium">
        <h3>Категорія</h3>
        <div
          className="debug-category-buttons mb-4 flex flex-wrap gap-1.5 [&_button]:rounded-full [&_button]:border [&_button]:border-[#d9e1da] [&_button]:bg-transparent [&_button]:px-2.5 [&_button]:py-1.5 [&_button]:text-xs [&_button]:aria-pressed:border-[#a9c4b0] [&_button]:aria-pressed:bg-[#e6eee7] [&_button]:aria-pressed:text-[#405c4a]"
          role="group"
          aria-label="Категорія"
        >
          <button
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
        <div className="debug-layer-switch mb-4 flex items-center justify-between gap-3 border-y border-[#e5eae5] py-3.5 [&_p]:text-[11px] [&_p]:text-[#77817d] **:data-[slot=switch-thumb]:size-5! **:data-[slot=switch-thumb]:bg-white! **:[[role=switch]]:h-6! **:[[role=switch]]:w-10! **:[[role=switch]]:rounded-full! **:[[role=switch]]:border-0! **:[[role=switch]]:bg-[#e4e9e5]! [&_[role=switch][data-checked]]:bg-[#819c88]!">
          <div>
            <h3>Усі POI на карті</h3>
            <p>За обраною категорією та типом</p>
          </div>
          <Switch
            aria-label="Усі POI на карті"
            checked={showAll}
            onCheckedChange={onAll}
          />
        </div>
        {showAll && (
          <p role="status" className="debug-layer-status -mt-2 mb-5 text-[11px] text-[#77817d]">
            {loading ? "Завантаження POI…" : `${count} POI на карті`}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <h3>Тип POI</h3>
        <label className="debug-type-search flex items-center gap-2.5 rounded-xl border border-[#d9e1da] bg-white px-2.5 py-2.25 [&_svg]:w-4.25 [&_svg]:text-[#8e8e93] [&_input]:w-full [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[11px] [&_input]:outline-none">
          <MagnifyingGlassIcon />
          <input
            aria-label="Знайти тип POI"
            placeholder="Знайти тип, наприклад pharmacy"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="debug-type-options mt-3 flex flex-col gap-1 [&_button]:flex [&_button]:items-center [&_button]:justify-between [&_button]:rounded-xl [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2.5 [&_button]:py-2 [&_button]:text-left [&_button]:text-xs [&_button]:hover:bg-[#e6eee7] [&_button]:hover:text-[#405c4a] [&_button]:aria-pressed:bg-[#e6eee7] [&_button]:aria-pressed:text-[#405c4a]" role="group" aria-label="Тип POI">
          <button aria-pressed={!pointType} onClick={() => onType("")}>
            Усі типи{!pointType && <CheckIcon />}
          </button>
          {types
            .filter((type) => type.toLowerCase().includes(query.toLowerCase()))
            .map((type) => (
              <button
                key={type}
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
        ) && <p className="debug-muted text-[13px] text-[#77817d]">Типів за цим запитом немає.</p>}
      </div>
    </aside>
  );
}
