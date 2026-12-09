import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { searchAddresses, type AddressSuggestion } from "../../services/geocoding";
import { getAddressParts, normalizeHouseNumber } from "../../services/addressValidation";
import { addressKey } from "../../services/addressQuery";

type SearchConfirmation = "exact" | "first";

function shouldConfirm(
  item: AddressSuggestion | undefined,
  query: string,
  confirmation: SearchConfirmation | null,
): item is AddressSuggestion {
  if (!item || !confirmation) return false;
  if (confirmation === "first") return true;
  const requested = getAddressParts(query).houseNumber;
  return Boolean(requested && item.houseNumber &&
    normalizeHouseNumber(item.houseNumber) === normalizeHouseNumber(requested));
}

interface UseAddressSearchOptions {
  onLocationChange: (location: AddressSuggestion | null) => void;
  selectedAddress?: AddressSuggestion | null;
  confirmFirstOnSubmit?: boolean;
}

export function useAddressSearch({
  onLocationChange,
  selectedAddress,
  confirmFirstOnSubmit = false,
}: UseAddressSearchOptions) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(selectedAddress?.address ?? "");
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validation, setValidation] = useState<string | null>(null);
  const [addressInvalid, setAddressInvalid] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const activeIndex = activeKey === null ? -1 : suggestions.findIndex((item) => addressKey(item) === activeKey);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const preserveDraft = useRef(false);
  const confirmPendingSearch = useRef<SearchConfirmation | null>(null);
  const pendingQuery = useRef<string | null>(null);
  const focused = useRef(false);
  const cache = useRef<{ query: string; results: AddressSuggestion[] } | null>(
    null,
  );
  const hasHouse = Boolean(getAddressParts(value).houseNumber);
  const isInvalid = Boolean(validation) || addressInvalid;

  const cancelSearch = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingQuery.current = null;
    confirmPendingSearch.current = null;
    setIsConfirming(false);
    controller.current?.abort();
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      controller.current?.abort();
    },
    [],
  );

  useEffect(() => {
    // Editing clears shared coordinates without erasing this field's draft.
    if (!selectedAddress && preserveDraft.current) {
      preserveDraft.current = false;
      return;
    }
    preserveDraft.current = false;
    if (timer.current) clearTimeout(timer.current);
    controller.current?.abort();
    // Synchronize the other search field after an explicit map/address selection.
    setValue(selectedAddress?.address ?? "");
    setSuggestions([]);
    setError(null);
    setValidation(null);
    setAddressInvalid(false);
    setActiveKey(null);
    setIsLoading(false);
    setIsConfirming(false);
    setIsOpen(false);
  }, [selectedAddress]);

  const runSearch = async (query: string, confirmation: SearchConfirmation | null = null) => {
    if (
      pendingQuery.current === query.trim() &&
      !controller.current?.signal.aborted
    ) {
      if (confirmation) {
        confirmPendingSearch.current = confirmation;
        setIsConfirming(true);
      }
      return;
    }
    cancelSearch();
    setError(null);
    setAddressInvalid(false);
    setActiveKey(null);
    setIsOpen(focused.current || Boolean(confirmation));
    if (cache.current?.query === query.trim()) {
      const [first] = cache.current.results;
      if (shouldConfirm(first, query, confirmation)) {
        selectSuggestion(first);
        return;
      }
      setSuggestions(cache.current.results);
      setAddressInvalid(cache.current.results.length === 0);
      setIsLoading(false);
      return;
    }
    const active = new AbortController();
    controller.current = active;
    pendingQuery.current = query.trim();
    confirmPendingSearch.current = confirmation;
    setIsConfirming(Boolean(confirmation));
    setIsLoading(true);
    setSuggestions([]);
    try {
      const results = await searchAddresses(query, active.signal, (items) => {
        if (active.signal.aborted) return;
        if (confirmPendingSearch.current === "first" && items[0]) {
          selectSuggestion(items[0]);
          return;
        }
        setSuggestions(items);
        setAddressInvalid(false);
        setIsLoading(false);
      });
      if (active.signal.aborted) return;
      cache.current = { query: query.trim(), results };
      const [first] = results;
      if (shouldConfirm(first, query, confirmPendingSearch.current)) {
        selectSuggestion(first);
        return;
      }
      setSuggestions(results);
      setAddressInvalid(results.length === 0);
    } catch {
      if (!active.signal.aborted)
        setError("Не вдалося виконати пошук. Спробуйте ще раз.");
    } finally {
      if (controller.current === active) {
        pendingQuery.current = null;
        confirmPendingSearch.current = null;
      }
      if (!active.signal.aborted) {
        setIsLoading(false);
        setIsConfirming(false);
      }
    }
  };

  const changeValue = (next: string, scheduleSearch = true) => {
    cancelSearch();
    setValue(next);
    setSuggestions([]);
    setError(null);
    setValidation(null);
    setAddressInvalid(false);
    setActiveKey(null);
    if (selectedAddress) {
      preserveDraft.current = true;
      onLocationChange(null);
    }
    const canSearch = scheduleSearch && next.trim().length >= 3;
    setIsOpen(canSearch);
    setIsLoading(canSearch);
    if (canSearch) timer.current = setTimeout(() => void runSearch(next), 700);
  };

  const selectSuggestion = (item: AddressSuggestion) => {
    if (!item.houseNumber || !item.isComplete) {
      // The selected street is already known; wait for user input before searching again.
      changeValue(`${item.street}, `, false);
      inputRef.current?.focus();
      setIsOpen(false);
      return;
    }
    cancelSearch();
    setValue(item.address);
    setSuggestions([]);
    setError(null);
    setValidation(null);
    setAddressInvalid(false);
    setActiveKey(null);
    setIsLoading(false);
    setIsOpen(false);
    onLocationChange(item);
  };

  const submit = (event: FormEvent, onEmptySubmit?: () => void) => {
    event.preventDefault();
    if (isConfirming) return;
    if (!value.trim() && onEmptySubmit) {
      onEmptySubmit();
      return;
    }
    if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
      selectSuggestion(suggestions[activeIndex]);
      return;
    }
    inputRef.current?.focus();
    if (!hasHouse) {
      setValidation("Додайте номер будинку, щоб знайти точну адресу");
      inputRef.current?.focus();
      return;
    }
    if (confirmFirstOnSubmit || !isLoading) void runSearch(value, confirmFirstOnSubmit ? "exact" : null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    if (event.key === "Enter" && !isConfirming && hasHouse) {
      event.preventDefault();
      const item = isOpen ? suggestions[Math.max(0, activeIndex)] : undefined;
      if (item) selectSuggestion(item);
      else void runSearch(value, "first");
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);
      if (suggestions.length) {
        setActiveKey((key) => {
          const index = key === null ? -1 : suggestions.findIndex((item) => addressKey(item) === key);
          const next = event.key === "ArrowDown"
            ? (index + 1) % suggestions.length
            : index <= 0
              ? suggestions.length - 1
              : index - 1;
          return addressKey(suggestions[next]);
        });
      }
    }
    if (event.key === "Escape") {
      cancelSearch();
      setIsLoading(false);
      setIsOpen(false);
      setActiveKey(null);
    }
  };

  const clear = () => {
    inputRef.current?.focus();
    changeValue("");
    if (!selectedAddress) onLocationChange(null);
  };

  return {
    inputRef,
    value,
    suggestions,
    isOpen: isOpen || isConfirming,
    isLoading: isLoading || isConfirming,
    error,
    validation,
    activeIndex,
    hasHouse,
    isInvalid,
    changeValue,
    selectSuggestion,
    submit,
    onKeyDown,
    onFocus: () => {
      focused.current = true;
      if (suggestions.length || error || isLoading) setIsOpen(true);
    },
    onBlur: () => {
      focused.current = false;
      setIsOpen(false);
    },
    clear,
  };
}
