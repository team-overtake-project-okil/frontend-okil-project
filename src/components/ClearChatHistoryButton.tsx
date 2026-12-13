import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowPathIcon, TrashIcon } from "@heroicons/react/24/outline";
import type { ClearChatHistoryControls } from "./ClearChatHistory";
import "./ClearChatHistoryButton.scss";

export function ClearChatHistoryButton({
  visible,
  ...controls
}: ClearChatHistoryControls & { visible: boolean }) {
  const { t } = useTranslation();
  const [closing, setClosing] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const popupId = useId();
  const titleId = useId();
  const { cancel, clearing, confirmationRequired: popupOpen } = controls;

  useEffect(() => {
    if (!visible || !popupOpen) return;
    cancelButton.current?.focus();
  }, [visible, popupOpen]);

  useEffect(() => {
    if (!visible || !popupOpen) return;
    function dismissOutside(event: PointerEvent) {
      if (clearing || !(event.target instanceof Node) || root.current?.contains(event.target)) return;
      setClosing(true);
      cancel();
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [cancel, clearing, popupOpen, visible]);

  function dismiss() {
    if (clearing) return;
    setClosing(true);
    cancel();
    trigger.current?.focus();
  }

  if (!visible) return null;

  return (
    <div className={`chat-history-anchor${popupOpen || closing ? " is-open" : ""}${closing ? " is-closing" : ""}`} ref={root} onKeyDown={(event) => {
      if (event.key === "Escape" && popupOpen) {
        event.stopPropagation();
        dismiss();
      }
    }}>
      <button
        type="button"
        ref={trigger}
        className="chat-history-trigger"
        aria-label={t("chat.delete")}
        aria-expanded={popupOpen}
        tabIndex={popupOpen ? -1 : undefined}
        aria-controls={popupOpen ? popupId : undefined}
        disabled={controls.disabled && !popupOpen}
        onClick={() => {
          if (popupOpen) dismiss();
          else {
            setClosing(false);
            controls.requestClear();
          }
        }}
      >
        <TrashIcon aria-hidden="true" />
      </button>
      {(popupOpen || closing) && (
        <div
          className="chat-clear-reveal"
          inert={closing}
          aria-hidden={closing || undefined}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && closing) setClosing(false);
          }}
        >
          <div id={popupId} className="chat-clear-dialog" role="alertdialog" aria-labelledby={titleId} aria-busy={clearing}>
            <div className="chat-clear-body">
              <p id={titleId} className="chat-clear-title">{t("chat.deleteTitle")}</p>
              <div className="chat-clear-actions">
                <button type="button" ref={cancelButton} disabled={clearing} onClick={dismiss}>{t("common.cancel")}</button>
                <button type="button" className="chat-clear-confirm" disabled={controls.disabled} onClick={() => void controls.confirm()}>
                  {clearing ? (
                    <ArrowPathIcon className="chat-clear-spinner" aria-hidden="true" />
                  ) : (
                    <TrashIcon aria-hidden="true" />
                  )}
                  {clearing ? t("chat.deleting") : t("chat.deleteConfirm")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
