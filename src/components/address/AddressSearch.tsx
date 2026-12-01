import { useAddressHint } from "../../lib/useAddressHint";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import ArrowRight from "../../icons/arrow-right";
import SearchIcon from "../../icons/search";
import ClearInput from "../../icons/clear-input";
import type { AddressSuggestion } from "../../services/geocoding";
import { useAddressSearch } from "./useAddressSearch";

interface AddressSearchProps {
  onLocationChange: (location: AddressSuggestion | null) => void;
  selectedAddress?: AddressSuggestion | null;
  variant?: "map" | "hero" | "editor";
  formId?: string;
  onEmptySubmit?: () => void;
  className?: string;
}

export function AddressSearch({
  onLocationChange,
  selectedAddress,
  variant = "map",
  formId,
  onEmptySubmit,
  className,
}: AddressSearchProps) {
  const { t } = useTranslation();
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
  } = useAddressSearch({ onLocationChange, selectedAddress });

  useAddressHint(inputRef, variant === "hero" && !value);
  const hero = variant === "hero";
  const editor = variant === "editor";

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
      onSubmit={(event) => submit(event, onEmptySubmit)}
      className={cn(
        "relative",
        hero && "mx-auto block w-full max-w-140 bg-transparent p-0 text-left",
        editor && "mb-6 flex flex-col gap-2 p-0",
        !hero && !editor && "flex flex-col gap-2 pb-3",
        className,
      )}
    >
      <label
        htmlFor={inputId}
        className={
          editor ? "block text-[13px] font-medium text-ink" : "sr-only"
        }
      >
        {t("address.label")}
      </label>
      <div
        className={cn(
          "address-search-panel relative w-full",
          editor
            ? "max-w-none rounded-xl bg-field"
            : "rounded-3xl bg-surface drop-shadow-[0_3px_10px_#25392d20]",
          hero &&
            "drop-shadow-[0_1px_2px_#34463a1a] drop-shadow-[0_8px_20px_#34463a22]",
          variant === "map" && "max-w-100",
          isOpen && "z-60",
        )}
      >
        <div
          className={cn(
            "address-search-field flex w-full items-center border border-transparent bg-surface shadow-none",
            editor
              ? "h-11 min-h-11 gap-2.25 rounded-xl bg-field px-3.25 focus-within:border-[#7e9c88] focus-within:bg-surface focus-within:shadow-[0_0_0_3px_#7e9c881a]"
              : "min-h-12 gap-3 rounded-3xl px-4 py-2",
            hero &&
              "min-h-14 gap-3.5 py-1.5 pr-1.75 pl-5 max-[700px]:min-h-11 max-[700px]:gap-2 max-[700px]:py-0.5 max-[700px]:pr-1.25 max-[700px]:pl-3.5",
            isOpen &&
              (editor ? "rounded-t-xl rounded-b-none" : "rounded-t-3xl rounded-b-none"),
            "has-[input[aria-invalid=true]]:outline has-[input[aria-invalid=true]]:outline-[#c75650] has-[input[aria-invalid=true]]:-outline-offset-1",
          )}
        >
          <SearchIcon
            className={cn(
              "size-4 shrink-0 text-zinc-500",
              hero && "max-[700px]:size-3.5",
            )}
          />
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
              variant === "hero"
                ? t("address.hintStart")
                : t("address.placeholder")
            }
            className={cn(
              "w-full min-w-0 bg-transparent font-sans text-ink outline-none placeholder:text-muted-ink focus-visible:outline-none",
              editor
                ? "p-0 text-sm leading-5.5 shadow-none max-[640px]:text-base"
                : hero
                  ? "text-[17px] max-[700px]:text-[14px] max-[700px]:leading-5"
                  : "text-sm",
            )}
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
              aria-label={t("address.clear")}
              className="shrink-0 text-[#8E8E93] transition-opacity hover:opacity-70"
            >
              <ClearInput className="size-4" />
            </button>
          )}
          {hero && (
            <button
              type="submit"
              className="address-submit inline-flex min-h-10.5 shrink-0 items-center justify-center gap-3 rounded-full bg-fill px-4.5 py-2.5 text-[15px] leading-5.5 font-semibold text-on-fill hover:bg-fill-hover max-[700px]:min-h-10 max-[700px]:gap-1.5 max-[700px]:px-3 max-[700px]:py-1.5 max-[700px]:text-[13px] max-[700px]:leading-5"
            >
              {t("hero.find")}{" "}
              <ArrowRight
                strokeWidth={2}
                className="size-[17px] max-[700px]:size-3.5"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
        {isOpen && (
          <div
            className={cn(
              "address-results z-50 w-full overflow-y-auto overscroll-contain border-0 bg-surface font-sans text-ink shadow-none",
              editor
                ? "relative top-auto max-h-55 rounded-b-xl bg-field p-1"
                : "absolute top-full left-0 max-h-[min(320px,45dvh)] rounded-b-3xl px-2 pt-0 pb-1.5 before:mx-2 before:mb-1 before:block before:h-px before:bg-line before:content-['']",
            )}
          >
            <div
              id={`${inputId}-list`}
              role="listbox"
              aria-label={t("address.results")}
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
                    className={cn(
                      "cursor-pointer border-0 text-left text-ink",
                      editor
                        ? "rounded-lg px-2.5 py-2.5 text-[13px] leading-normal hover:bg-[#e1e9e3] hover:text-[#415e49] aria-selected:bg-[#e1e9e3] aria-selected:text-[#415e49]"
                        : "rounded-xl px-3 py-2.5 text-base leading-snug hover:bg-wash aria-selected:bg-wash",
                      !editor && activeIndex === index && "bg-wash",
                    )}
                  >
                    {item.address}
                    {!item.isComplete && (
                      <div
                        className={cn(
                          "inline-text block text-muted-ink",
                          editor ? "text-[13px]" : "pt-0.5 text-[13px] leading-snug",
                        )}
                      >
                        {t("address.addHouse")}
                      </div>
                    )}
                  </div>
                ))}
            </div>
            {isLoading ? (
              <div
                role="status"
                className={cn(
                  "text-block text-muted-ink",
                  editor ? "px-2.5 py-1.75 text-[15px]" : "px-3 py-1.75 text-[15px]",
                )}
              >
                {t("address.searching")}
              </div>
            ) : error ? (
              <div
                role="alert"
                className={cn(
                  "text-block text-[#c75650]",
                  editor ? "px-2.5 py-1.75 text-[15px]" : "px-3 py-1.75 text-[15px]",
                )}
              >
                {t(`address.${error}`)}
              </div>
            ) : (
              suggestions.length === 0 && (
                <div
                  role="status"
                  className={cn(
                    "text-block text-muted-ink",
                    editor ? "px-2.5 py-1.75 text-[15px]" : "px-3 py-1.75 text-[15px]",
                  )}
                >
                  {hasHouse ? t("address.notFound") : t("address.needStreet")}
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
          </div>
        )}
      </div>
      {validation && (
        <div
          id={`${inputId}-error`}
          role="alert"
          className="text-block text-xs text-red-600"
        >
          {t(`address.${validation}`)}
        </div>
      )}
    </form>
  );
}
