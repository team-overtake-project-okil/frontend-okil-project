import { addressHintStart, useAddressHint } from "../../lib/useAddressHint";
import { useId, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import ArrowRight from "../../icons/arrow-right";
import SearchIcon from "../../icons/search";
import ClearInput from "../../icons/clear-input";
import type { AddressSuggestion } from "../../services/geocoding";
import { useAddressSearch } from "./useAddressSearch";

interface AddressSearchProps {
  onLocationChange: (location: AddressSuggestion | null) => void;
  selectedAddress?: AddressSuggestion | null;
  variant?: "map" | "hero";
  formId?: string;
  onEmptySubmit?: () => void;
}

function AddressResults({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      className="address-results absolute top-full left-0 z-50 max-h-[min(380px,50dvh)] w-full overflow-y-auto overscroll-contain rounded-b-[22px] border border-t-0 border-line bg-surface p-1.5 font-sans text-ink shadow-[0_12px_32px_#34463a12] before:mx-2 before:mb-1 before:block before:h-px before:bg-line before:content-['']"
      inert={!present}
      aria-hidden={!present}
      initial={{ opacity: 0, y: -5, clipPath: "inset(0 0 100% 0 round 0 0 24px 24px)" }}
      animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0 round 0 0 24px 24px)" }}
      exit={{ opacity: 0, y: -4, clipPath: "inset(0 0 100% 0 round 0 0 24px 24px)" }}
      transition={{ duration: reducedMotion ? 0 : present ? 0.23 : 0.16, ease: [0.22, 0.8, 0.25, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function AddressSearch({
  onLocationChange,
  selectedAddress,
  variant = "map",
  formId,
  onEmptySubmit,
}: AddressSearchProps) {
  const inputId = useId();
  const {
    inputRef,
    value,
    suggestions,
    isOpen,
    isLoading,
    error,
    validation,
    activeIndex,
    hasHouse,
    isInvalid,
    changeValue,
    selectSuggestion,
    submit,
    onKeyDown,
    onFocus,
    onBlur,
    clear,
  } = useAddressSearch({
    onLocationChange,
    selectedAddress,
    confirmFirstOnSubmit: variant === "hero",
  });

  useAddressHint(inputRef, variant === "hero" && !value);

  const attribution = (
    <div className="flex gap-2 self-end text-[10px] text-zinc-500">
      <a
        href="https://api.visicom.ua/"
        target="_blank"
        rel="noopener noreferrer"
        className="hover:underline"
      >
        © Visicom
      </a>
      <a
        href="https://www.geoapify.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="hover:underline"
      >
        Geoapify
      </a>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="hover:underline"
      >
        © OpenStreetMap
      </a>
    </div>
  );

  return (
    <form
      id={formId}
      aria-busy={isLoading}
      onSubmit={(event) => submit(event, onEmptySubmit)}
      data-search-small
      data-search-variant={variant}
      className={
        variant === "hero"
          ? "relative mx-auto block w-full max-w-140 bg-transparent p-0 text-left [.map-toolbar>&]:hidden"
          : "relative flex flex-col gap-2 pb-3 [.map-toolbar>&]:hidden"
      }
    >
      <label htmlFor={inputId} className="sr-only">
        Повна назва вулиці та номер будинку
      </label>
      <div
        className={`address-search-panel relative w-full rounded-3xl bg-surface drop-shadow-[0_3px_10px_#25392d20] ${variant === "hero" ? "drop-shadow-[0_1px_2px_#34463a1a] drop-shadow-[0_8px_20px_#34463a22]" : ""} ${variant === "map" ? "max-w-100" : ""} ${isOpen ? "z-60" : ""}`}
      >
        <div
          className={`address-search-field group flex w-full items-center border border-transparent bg-surface shadow-none has-[input[aria-invalid=true]]:outline has-[input[aria-invalid=true]]:outline-[#c75650] has-[input[aria-invalid=true]]:-outline-offset-1 ${variant === "hero" ? "min-h-14 gap-3.5 rounded-3xl py-1.5 pr-1.75 pl-5 max-[700px]:min-h-11 max-[700px]:gap-2 max-[700px]:py-0.5 max-[700px]:pr-1.25 max-[700px]:pl-3.5" : "min-h-12 gap-3 rounded-3xl px-4 py-2"} ${isOpen ? "rounded-b-none" : ""}`}
        >
          <span
            key={selectedAddress?.id ?? "search"}
            className="address-search-icon relative size-4 shrink-0 text-muted-ink transition-colors group-focus-within:text-primary data-[selected=true]:text-primary data-[searching=true]:after:absolute data-[searching=true]:after:-inset-[3px] data-[searching=true]:after:animate-spin data-[searching=true]:after:rounded-full data-[searching=true]:after:border data-[searching=true]:after:border-transparent data-[searching=true]:after:border-t-primary"
            data-searching={isLoading}
            data-selected={Boolean(selectedAddress)}
            aria-hidden="true"
          >
            <SearchIcon className="size-4" />
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={isOpen ? `${inputId}-list` : undefined}
            aria-activedescendant={
              isOpen && activeIndex >= 0
                ? `${inputId}-option-${activeIndex}`
                : undefined
            }
            aria-describedby={validation ? `${inputId}-error` : undefined}
            aria-invalid={isInvalid}
            placeholder={
              variant === "hero" ? addressHintStart : "Введіть вулицю або адресу"
            }
            className={`w-full min-w-0 bg-transparent font-sans text-ink outline-none placeholder:text-muted-ink focus-visible:outline-none ${variant === "hero" ? "text-[16px] max-[700px]:text-[14px] max-[700px]:leading-5" : "text-sm"}`}
            value={value}
            onChange={(event) => changeValue(event.target.value)}
            onBlur={onBlur}
            onFocus={onFocus}
            onKeyDown={onKeyDown}
          />
          {value && (
            <button
              type="button"
              onClick={clear}
              aria-label="Очистити адресу"
              className="address-clear shrink-0 text-[#8E8E93] hover:opacity-70"
            >
              <ClearInput className="size-4" />
            </button>
          )}
          {variant === "hero" && (
            <button type="submit" className="address-submit inline-flex min-h-10.5 shrink-0 items-center justify-center gap-3 rounded-full bg-fill px-4.5 py-2.5 text-[15px] leading-5.5 font-semibold text-on-fill hover:bg-fill-hover max-[700px]:min-h-10 max-[700px]:gap-1.5 max-[700px]:px-3 max-[700px]:py-1.5 max-[700px]:text-[13px] max-[700px]:leading-5">
              Знайти <ArrowRight width={17} height={17} strokeWidth={2} style={{ width: 17, height: 17 }} aria-hidden="true" />
            </button>
          )}
        </div>
        <AnimatePresence>
          {isOpen && (
            <AddressResults key="results">
              <div
                id={`${inputId}-list`}
                role="listbox"
                aria-label="Знайдені адреси"
              >
                {!isLoading &&
                  !error &&
                  suggestions.map((item, index) => (
                    <div
                      key={item.id}
                      id={`${inputId}-option-${index}`}
                      role="option"
                      aria-selected={activeIndex === index}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => void selectSuggestion(item)}
                      className={`cursor-pointer rounded-2xl border-0 px-3.5 py-2.75 text-left text-[13px] leading-normal text-ink hover:bg-wash aria-selected:bg-wash ${activeIndex === index ? "bg-wash" : ""}`}
                    >
                      {item.address}
                      {!item.isComplete && (
                        <div className="inline-text block pt-0.75 text-[11px] leading-snug text-[#858e87]">
                          Додайте номер будинку
                        </div>
                      )}
                    </div>
                  ))}
              </div>
              {isLoading ? (
                <div
                role="status"
                className="text-block px-3.5 py-3 text-[12px] leading-[1.6] text-muted-ink"
              >
                Пошук адрес…
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="text-block px-3.5 py-3 text-[12px] leading-[1.6] text-[#c75650]"
                >
                  {error}
                </div>
              ) : (
                suggestions.length === 0 && (
                  <div
                    role="status"
                    className="text-block px-3.5 py-3 text-[12px] leading-[1.6] text-muted-ink"
                  >
                    {hasHouse
                      ? "Адресу не знайдено. Уточніть назву вулиці та номер."
                      : "Введіть повну назву вулиці та номер будинку"}
                  </div>
                )
              )}
              {variant === "hero" &&
                !isLoading &&
                !error &&
                suggestions.length > 0 && (
                  <div className="border-t border-gray-100 px-4 py-2">
                    {attribution}
                  </div>
                )}
            </AddressResults>
          )}
        </AnimatePresence>
      </div>
      {validation && (
        <div
          id={`${inputId}-error`}
          role="alert"
          className="address-validation text-block text-xs text-red-600"
        >
          {validation}
        </div>
      )}
    </form>
  );
}
