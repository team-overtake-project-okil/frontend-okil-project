import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Slider } from "../ui/slider";
import { Switch } from "../ui/switch";
import { cn } from "cn";

type TogglerCardProps = {
  id: string;
  title: string;
  description: string;
  value: number;
  on: boolean;
  locked?: boolean;
  onValueChange: (value: number) => void;
  onOnChange: (on: boolean) => void;
};

const levelKeys = {
  0: "map.level.0",
  20: "map.level.20",
  40: "map.level.40",
  60: "map.level.60",
  80: "map.level.80",
  100: "map.level.100",
} as const;

function snappedLevel(value: number) {
  const snapped = Math.round(Math.min(100, Math.max(0, value)) / 20) * 20;
  return levelKeys[snapped as keyof typeof levelKeys];
}

export function LevelLabel({ label }: { label: string }) {
  const [current, setCurrent] = useState(label);
  const [previous, setPrevious] = useState<string | null>(null);
  const currentRef = useRef(label);

  useEffect(() => {
    if (label === currentRef.current) return;

    setPrevious(currentRef.current);
    currentRef.current = label;
    setCurrent(label);

    const timeout = window.setTimeout(() => setPrevious(null), 200);
    return () => window.clearTimeout(timeout);
  }, [label]);

  return (
    <div className="inline-text grid">
      {previous !== null && (
        <div className="inline-text animate-out fade-out fill-mode-forwards col-start-1 row-start-1 duration-200">
          {previous}
        </div>
      )}
      <div
        key={current}
        className={
          "inline-text " +
          cn(
            "col-start-1 row-start-1",
            previous !== null && "animate-in fade-in duration-200",
          )
        }
      >
        {current}
      </div>
    </div>
  );
}

export const TogglerCard = ({
  id,
  title,
  description,
  value,
  on,
  locked = false,
  onValueChange,
  onOnChange,
}: TogglerCardProps) => {
  const { t } = useTranslation();
  const disabled = !locked && !on;

  return (
    <div className="flex flex-col gap-3 px-4 py-3.5">
      <div
        data-names
        className={cn("flex items-center gap-3", disabled && "opacity-50")}
      >
        <div className="text-[11px] text-[#8E8E93]">{id}</div>

        <div className="flex flex-1 flex-col">
          <div className="weight-category-title text-sm font-medium">
            {title}
          </div>

          <div className="weight-category-description text-xs text-[#8E8E93]">
            {description}
          </div>
        </div>

        <div>
          {locked ? (
            <div className="inline-text locked-label">{t("map.always")}</div>
          ) : (
            <Switch
              aria-label={title}
              checked={on}
              onCheckedChange={onOnChange}
            />
          )}
        </div>
      </div>

      <CategoryWeightSlider
        value={value}
        disabled={disabled}
        locked={locked}
        title={title}
        onValueChange={onValueChange}
      />
    </div>
  );
};

export function CategoryWeightSlider({
  value,
  disabled,
  locked = false,
  title,
  onValueChange,
}: {
  value: number;
  disabled: boolean;
  locked?: boolean;
  title: string;
  onValueChange: (value: number) => void;
}) {
  const { t } = useTranslation();
  const label = t(snappedLevel(value));

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const THUMB = 12; // size-3
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (e.clientX - rect.left - THUMB / 2) / (rect.width - THUMB)),
    );
    onValueChange(Math.max(locked ? 20 : 0, Math.round(ratio * 5) * 20));
  };

  return (
    <div
      data-slider
      className="category-weight-slider flex items-center justify-between gap-6 pr-2 pl-7"
    >
      <div className="min-w-0 flex-1" onPointerDown={handleTrackPointerDown}>
        <Slider
          className="w-full"
          value={value}
          onValueChange={(next) => {
            onValueChange(Array.isArray(next) ? next[0] : next);
          }}
          max={100}
          step={20}
          min={locked ? 20 : 0}
          aria-label={t("map.importance", { title })}
          disabled={disabled}
        />
      </div>

      <div
        className={cn(
          "w-22 shrink-0 text-xs font-light whitespace-nowrap",
          disabled && "opacity-50",
        )}
      >
        <LevelLabel label={label} />
      </div>
    </div>
  );
}
