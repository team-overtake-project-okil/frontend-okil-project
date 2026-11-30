import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Slider } from "../ui/slider";
import { Switch } from "../ui/switch";
import { cn } from "cn";
import { mapSwitch, weightSlider } from "./chrome";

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
    <div className="flex flex-col gap-2 border-t border-line px-4 py-3">
      <div
        data-names
        className={cn("flex items-center gap-3", disabled && "opacity-50")}
      >
        <div className="hidden">{id}</div>

        <div className="flex flex-1 flex-col">
          <div className="weight-category-title text-[13px] font-medium text-ink">
            {title}
          </div>

          <div className="weight-category-description text-[10px] text-muted-ink">
            {description}
          </div>
        </div>

        <div>
          {locked ? (
            <div className="inline-text locked-label text-[10px] text-muted-ink">
              {t("weights.always")}
            </div>
          ) : (
            <Switch
              className={mapSwitch}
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
  const snapped = Math.round(Math.min(100, Math.max(0, value)) / 20) * 20;
  const label = t(`weights.level.${snapped}`);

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
      className={`category-weight-slider flex items-center justify-between ${weightSlider}`}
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
          aria-label={t("weights.importance", { title })}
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
