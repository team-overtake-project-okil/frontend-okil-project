import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  PaperAirplaneIcon,
  ArrowPathIcon,
  MapPinIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import "./Chat.scss";
import type { FormEvent, ReactNode, SVGProps } from "react";
import { createPortal } from "react-dom";
import { chatWebSocketUrl } from "../lib/chatUrl";
import type { AssessmentWeights } from "../lib/assessmentWeights";
import { ClearChatHistory } from "./ClearChatHistory";
import type { ClearChatHistoryControls } from "./ClearChatHistory";
import { ClearChatHistoryButton } from "./ClearChatHistoryButton";
import { ChatAnswer } from "./ChatAnswer";
import { activateHexagonLink, linkedHexagonId } from "../lib/hexagonLink";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";

function WandSparklesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72" />
      <path d="m14 7 3 3" />
      <path d="M5 6v4" />
      <path d="M19 14v4" />
      <path d="M10 2v2" />
      <path d="M7 8H3" />
      <path d="M21 16h-4" />
      <path d="M11 3H9" />
    </svg>
  );
}

export type HexChatContext = {
  id: string;
  address?: string;
  score: number;
  categories: { title: string; score: number }[];
};

export type ChatAnchor = { lat: number; lng: number };

type ChatAssessment = {
  assessmentWeights?: AssessmentWeights | null;
  appliedAnchors?: readonly ChatAnchor[];
  clearLocation?: boolean;
  language?: "en";
};

const TOKEN_KEY = "okil.chat.token";
const CHAT_URL = chatWebSocketUrl();
const RECONNECT_DELAYS_MS = [1000, 2000, 4000];

type ChatPhase =
  | "connecting"
  | "newSession"
  | "ready"
  | "accepted"
  | "preparing"
  | "sending"
  | "disconnected"
  | "tooLong";

type AddressSelection = { id: string; address: string; score: number };

type Turn = {
  requestId: string;
  question: string;
  addressSelection?: AddressSelection;
  locationCleared?: boolean;
  answer?: string;
  nextPrompt?: string;
  partial?: string;
  error?: string;
  live?: boolean;
};

type PendingTurn = Pick<Turn, "requestId" | "question"> & {
  status: "generating" | "interrupted";
};

function fadeClearedMessages(messages: HTMLDivElement | null) {
  const viewport = messages?.parentElement;
  if (!messages?.clientHeight || !viewport || typeof messages.animate !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const outgoing = messages.cloneNode(true) as HTMLDivElement;
  outgoing.classList.add("chat-messages-outgoing");
  outgoing.removeAttribute("role");
  outgoing.setAttribute("aria-hidden", "true");
  outgoing.inert = true;
  outgoing.style.paddingTop = getComputedStyle(messages).paddingTop;
  for (const element of outgoing.querySelectorAll("[id]")) element.removeAttribute("id");
  viewport.append(outgoing);
  outgoing.scrollTop = messages.scrollTop;

  const animation = outgoing.animate(
    [{ opacity: 1 }, { opacity: 0, transform: "translateY(-4px)" }],
    { duration: 200, easing: "ease-in-out", fill: "forwards" },
  );
  void animation.finished.finally(() => outgoing.remove()).catch(() => {});
}

function sendTurn(
  socket: WebSocket,
  requestId: string,
  text: string,
  { assessmentWeights, appliedAnchors, clearLocation, language }: ChatAssessment,
) {
  const mobility = appliedAnchors?.length
    ? {
        anchor_lat: appliedAnchors.map(({ lat }) => lat),
        anchor_lon: appliedAnchors.map(({ lng }) => lng),
      }
    : undefined;
  socket.send(JSON.stringify({
    type: "message.send",
    requestId,
    text,
    stream: true,
    clearLocation,
    language,
    weights: assessmentWeights ?? undefined,
    mobility,
  }));
}

type ChatEvent =
  | { type: "session.ready"; sessionToken: string; history: Turn[]; pending?: PendingTurn | null }
  | { type: "answer.delta"; requestId: string; text: string }
  | { type: "session.cleared"; requestId: string; deleted: boolean }
  | { type: "message.accepted"; requestId: string }
  | { type: "answer.status"; requestId: string; stage: string }
  | {
      type: "answer.completed";
      requestId: string;
      text: string;
      addressSelection?: AddressSelection;
      locationCleared?: boolean;
      nextPrompt?: unknown;
    }
  | { type: "error"; requestId: string | null; code: string; message: string };

function readNextPrompt(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function turnWithPrompt(turn: Turn, prompt: unknown): Turn {
  const nextPrompt = readNextPrompt(prompt);
  const next: Turn = {
    requestId: turn.requestId,
    question: turn.addressSelection || turn.locationCleared ? turn.question.replace(HEX_CONTEXT_PREFIX, "") : turn.question,
    ...(turn.live ? { live: true } : {}),
    ...(turn.answer !== undefined ? { answer: turn.answer } : {}),
  };
  return nextPrompt ? { ...next, nextPrompt } : next;
}

const HEX_CONTEXT_PREFIX = /^(?:Ділянка Львова|An area of Lviv) \(H3: ([^)]+)\)\.([^\r\n]*)\r?\n\r?\n/;

function ChatQuestion({ question, onHexagonLink }: {
  question: string;
  onHexagonLink?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const prefix = HEX_CONTEXT_PREFIX.exec(question);
  const text = prefix ? question.slice(prefix[0].length) : question;
  const href = prefix ? `/?hex=${prefix[1]}#map` : "";
  const score = prefix && /(?:Оцінка комфорту|Comfort score): (\d+(?:\.\d+)?)\/100\./.exec(prefix[2])?.[1];

  return (
    <div className="chat-message chat-message-user">
      {score && linkedHexagonId(href) && (
        <a
          href={href}
          className="chat-question-hexagon"
          onClick={(event) => activateHexagonLink(event, onHexagonLink)}
        >
          <MapPinIcon aria-hidden="true" />
          <span>{t("chat.hexLink", { score })}</span>
        </a>
      )}
      <div className="text-block chat-message-text">{text.trim() ? text : question}</div>
    </div>
  );
}

function normalizeStreamingMarkdown(text: string): string {
  const fenceCount = (text.match(/^```/gm) ?? []).length;
  if (fenceCount % 2 === 1) {
    return `${text}\n\`\`\``;
  }

  const lines = text.split("\n");
  const lastIndex = lines.length - 1;
  const line = lines[lastIndex];

  if (/^\s*#{1,6}\s*$/.test(line)) {
    lines[lastIndex] = "";
    return lines.join("\n").trimEnd();
  }

  const match = line.match(/^(\s*(?:[-*+]|\d+\.)\s+|\s*#{1,6}\s+)?(.*)$/);
  const prefix = match?.[1] ?? "";
  let body = match?.[2] ?? line;

  const backtickCount = (body.match(/`/g) ?? []).length;
  if (backtickCount % 2 === 1) {
    body = body.endsWith("`") ? body.slice(0, -1) : `${body}\``;
  }

  const boldCount = (body.match(/\*\*/g) ?? []).length;
  if (boldCount % 2 === 1) {
    if (/\*\*\s*$/.test(body)) {
      body = body.replace(/\*\*\s*$/, "");
    } else if (!body.endsWith("**") && body.endsWith("*")) {
      body = `${body}*`;
    } else {
      const trimmed = body.trimEnd();
      body = `${trimmed}**${body.slice(trimmed.length)}`;
    }
  } else {
    const withoutBold = body.replace(/\*\*/g, "");
    const singleStarCount = (withoutBold.match(/\*/g) ?? []).length;
    if (singleStarCount % 2 === 1) {
      if (withoutBold.endsWith("*")) {
        body = body.slice(0, -1);
      } else {
        const trimmed = body.trimEnd();
        body = `${trimmed}*${body.slice(trimmed.length)}`;
      }
    }
  }

  lines[lastIndex] = prefix + body;
  return lines.join("\n");
}

function LiveAnswer({ text, onReveal }: { text: string; onReveal: () => void }) {
  const [length, setLength] = useState(0);
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const partial = reducedMotion ? text : text.slice(0, Math.max(8, length));
  const finished = partial.length >= text.length;
  // Keep the address visible while its internal map URL is still arriving.
  const visible = partial.replace(/\[([^\]\n]+)\]\\?\(\/\?hex=[^)\s]*$/i, "$1");
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => {
      setLength((previous) =>
        Math.min(
          text.length,
          Math.max(8, previous) + Math.max(3, Math.ceil((text.length - previous) / 35)),
        ),
      );
    }, 24);
    return () => clearInterval(timer);
  }, [text, finished]);
  useLayoutEffect(onReveal, [visible, onReveal]);
  return <ChatAnswer content={normalizeStreamingMarkdown(visible)}/>;
}

export function Chat({
  assessmentWeights,
  appliedAnchors,
  open,
  onOpenChange: setOpen,
  host,
  selectedContext,
  attachedContext: context,
  onContextChange,
  onHexagonLink,
  renderClearHistory,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  host: HTMLDivElement | null;
  selectedContext: HexChatContext | null;
  attachedContext: HexChatContext | null;
  onContextChange: (context: HexChatContext | null) => void;
  onHexagonLink?: (id: string) => void;
  renderClearHistory?: (controls: ClearChatHistoryControls) => ReactNode;
} & ChatAssessment) {
  const { t, i18n: chatI18n } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const reconnectCount = useRef(0);
  const [started, setStarted] = useState(false);
  if (open && !started) setStarted(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const detached = useRef(false);
  const sentAssessment = useRef<{
    requestId: string; settings: ChatAssessment; attachedId?: string;
  } | null>(null);
  const clearRef = useRef<{
    requestId: string;
    resolve: () => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const [clearing, setClearing] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!open || !input) return;
    const resize = () => {
      input.style.height = "auto";
      input.style.height =
        Math.min(128, Math.max(32, input.scrollHeight)) + "px";
      input.style.overflowY = input.scrollHeight > 128 ? "auto" : "hidden";
    };
    resize();
    if (typeof ResizeObserver === "undefined") return;
    let width = input.getBoundingClientRect().width;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      resize();
    });
    observer.observe(input);
    return () => observer.disconnect();
  }, [text, open, host]);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [phase, setPhase] = useState<ChatPhase>("connecting");
  const [serverStatus, setServerStatus] = useState<string | null>(null);
  const resetContext = useEffectEvent(() => {
    detached.current = false;
    sentAssessment.current = null;
    onContextChange(null);
  });
  const applyAddressSelection = useEffectEvent((requestId: string, selection?: AddressSelection, cleared?: boolean) => {
    const sent = sentAssessment.current;
    if (sent?.requestId !== requestId || sent.attachedId !== context?.id) return;
    sentAssessment.current = null;
    detached.current = false;
    if (!selection) {
      if (cleared && context) onContextChange(null);
      return;
    }
    if (!linkedHexagonId("/?hex=" + selection.id + "#map") || !Number.isFinite(selection.score)) return;
    onContextChange({ ...selection, categories: [] });
    onHexagonLink?.(selection.id);
  });
  const showPhase = useCallback((next: ChatPhase) => {
    setServerStatus(null);
    setPhase(next);
  }, []);
  const startReconnect = useCallback(() => {
    setReady(false);
    setWaiting(false);
    showPhase("connecting");
    setAttempt((value) => value + 1);
  }, [showPhase]);
  const disconnectAfterClearFailure = useCallback((socket: WebSocket) => {
    socketRef.current = null;
    setReady(false);
    setWaiting(false);
    showPhase("disconnected");
    socket.close();
  }, [showPhase]);
  const assessmentForRetry = useEffectEvent((requestId: string): ChatAssessment => {
    const sent = sentAssessment.current;
    return sent?.requestId === requestId
      ? sent.settings
      : { assessmentWeights, appliedAnchors };
  });

  useEffect(() => {
    if (!CHAT_URL || !started) return;

    const socket = new WebSocket(CHAT_URL);
    socketRef.current = socket;
    let refresh: ReturnType<typeof setTimeout> | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

    socket.onopen = () => {
      const sessionToken = sessionStorage.getItem(TOKEN_KEY);
      socket.send(
        JSON.stringify({
          type: "session.open",
          ...(sessionToken ? { sessionToken } : {}),
        }),
      );
    };

    socket.onmessage = ({ data }) => {
      const event = JSON.parse(data) as ChatEvent;

      if (event.type === "session.cleared") {
        clearTimeout(refresh);
        const pending = clearRef.current;
        if (!pending || event.requestId !== pending.requestId) return;
        clearTimeout(pending.timer);
        clearRef.current = null;
        sessionStorage.removeItem(TOKEN_KEY);
        fadeClearedMessages(messagesRef.current);
        setTurns([]);
        setText("");
        resetContext();
        setWaiting(false);
        setClearing(false);
        setReady(false);
        showPhase("newSession");
        pending.resolve();
        socket.send(JSON.stringify({ type: "session.open" }));
        return;
      }

      if (clearRef.current) {
        if (
          event.type === "error" &&
          event.requestId === clearRef.current.requestId
        ) {
          rejectClear(event.message);
          disconnectAfterClearFailure(socket);
          return;
        }
      }

      switch (event.type) {
        case "session.ready":
          reconnectCount.current = 0;
          sessionStorage.setItem(TOKEN_KEY, event.sessionToken);
          clearTimeout(refresh);
          {
            const history = event.history.map((turn) => turnWithPrompt(turn, turn.nextPrompt));
            const pending = event.pending;
            const latest = event.history.at(-1);
            if (!pending && latest) applyAddressSelection(latest.requestId, latest.addressSelection, latest.locationCleared);
            setWaiting(Boolean(pending));
            setTurns(pending ? [...history, { requestId: pending.requestId, question: pending.question, live: true }] : history);
            if (pending?.status === "interrupted") {
              sendTurn(socket, pending.requestId, pending.question, assessmentForRetry(pending.requestId));
            } else if (pending) {
              refresh = setTimeout(() => {
                if (socket.readyState === WebSocket.OPEN)
                  socket.send(JSON.stringify({ type: "session.open", sessionToken: event.sessionToken }));
              }, 2000);
            }
          }
          setReady(true);
          showPhase("ready");
          break;

        case "message.accepted":
          showPhase("accepted");
          break;

        case "answer.status":
          showPhase("preparing");
          break;

        case "answer.delta":
          setTurns((current) => current.map((turn) =>
            turn.requestId === event.requestId && turn.answer === undefined
              ? { ...turn, partial: (turn.partial ?? "") + event.text }
              : turn,
          ));
          break;

        case "answer.completed":
          applyAddressSelection(event.requestId, event.addressSelection, event.locationCleared);
          setTurns((current) =>
            current.map((turn) =>
              turn.requestId === event.requestId
                ? turnWithPrompt(
                    { ...turn, answer: event.text, addressSelection: event.addressSelection, locationCleared: event.locationCleared },
                    event.nextPrompt,
                  )
                : turn,
            ),
          );
          setWaiting(false);
          showPhase("ready");
          break;

        case "error":
          setWaiting(false);

          if (event.code === "session_expired") {
            sessionStorage.removeItem(TOKEN_KEY);
            setTurns([]);
            setText("");
            resetContext();
            setReady(false);
            showPhase("newSession");
            socket.send(JSON.stringify({ type: "session.open" }));
          } else {
            setTurns((current) =>
              current.map((turn) =>
                turn.requestId === event.requestId && turn.answer === undefined
                  ? { ...turn, partial: undefined, error: event.message }
                  : turn,
              ),
            );
            if (event.requestId) showPhase("ready");
            else setServerStatus(event.message);
          }
          break;
      }
    };

    socket.onclose = (event) => {
      clearTimeout(refresh);
      const clearingSession = Boolean(clearRef.current);
      rejectClear(i18n.t("chat.lostRetry"));
      setReady(false);
      setWaiting(false);
      showPhase("disconnected");
      if (socketRef.current !== socket || clearingSession) return;
      const delay = RECONNECT_DELAYS_MS[reconnectCount.current];
      if (delay === undefined || event.code === 1008) return;
      reconnectTimer = setTimeout(() => {
        reconnectCount.current += 1;
        startReconnect();
      }, delay);
    };

    return () => {
      clearTimeout(reconnectTimer);
      clearTimeout(refresh);
      rejectClear(i18n.t("chat.closed"));
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socketRef.current = null;
      socket.close();
    };
  }, [attempt, started, disconnectAfterClearFailure, showPhase, startReconnect]);

  function rejectClear(message: string) {
    const pending = clearRef.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    clearRef.current = null;
    setClearing(false);
    pending.reject(new Error(message));
  }

  function clearHistory(): Promise<void> {
    const socket = socketRef.current;
    const sessionToken = sessionStorage.getItem(TOKEN_KEY);
    if (
      !ready ||
      !sessionToken ||
      clearRef.current ||
      socket?.readyState !== WebSocket.OPEN
    ) {
      return Promise.reject(new Error(i18n.t("chat.notReady")));
    }
    const requestId = crypto.randomUUID();
    setClearing(true);
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        rejectClear(
          i18n.t("chat.clearUnconfirmed"),
        );
        disconnectAfterClearFailure(socket);
      }, 10_000);
      clearRef.current = { requestId, resolve, reject, timer };
      try {
        socket.send(
          JSON.stringify({ type: "session.clear", requestId, sessionToken }),
        );
      } catch {
        rejectClear(i18n.t("chat.clearSendFailed"));
        disconnectAfterClearFailure(socket);
      }
    });
  }

  useEffect(() => {
    const phone = window.matchMedia?.("(width < 900px)")?.matches ?? false;
    if (open && host && !phone && !host.closest("[hidden]")) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [open, host]);

  useEffect(() => {
    if (open && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [open, turns, waiting]);

  function closePanel() {
    setOpen(false);
    if (host) {
      host
        .closest(".map-section")
        ?.querySelector<HTMLButtonElement>(".map-chat-toggle")
        ?.focus();
    }
  }

  function reconnect() {
    reconnectCount.current = 0;
    startReconnect();
  }

  function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitQuestion(text);
  }

  function submitQuestion(value: string) {
    const socket = socketRef.current;
    const question = value.trim();

    if (
      !ready ||
      clearing ||
      clearRef.current ||
      waiting ||
      !question ||
      socket?.readyState !== WebSocket.OPEN
    ) {
      return;
    }

    const requestId = crypto.randomUUID();
    const contextText = context
      ? i18n.t("chat.context", {
          id: context.id,
          score: context.score,
          categories: context.categories
            .map((item) => `${item.title}: ${item.score}/100`)
            .join("; "),
        })
      : "";
    const message = contextText + question;
    if (message.length > 4000) {
      showPhase("tooLong");
      return;
    }
    const settings: ChatAssessment = {
      assessmentWeights, appliedAnchors,
      clearLocation: !context && detached.current ? true : undefined,
      language: i18n.language.startsWith("en") ? "en" : undefined,
    };
    sendTurn(socket, requestId, message, settings);
    sentAssessment.current = { requestId, settings, attachedId: context?.id };

    setTurns((current) => [...current, { requestId, question: message, live: true }]);
    setText("");
    setWaiting(true);
    showPhase("sending");
  }

  const isEnglish = (chatI18n.resolvedLanguage ?? chatI18n.language).startsWith("en");
  const matchesLocale = (prompt?: string) => Boolean(prompt && /\p{Script=Cyrillic}/u.test(prompt) !== isEnglish);
  const latestPrompt = turns.at(-1)?.nextPrompt;
  const followUp =
    ready && !waiting && !clearing && !text.trim()
      && matchesLocale(latestPrompt) ? latestPrompt
      : undefined;
  const [displayedContext, setDisplayedContext] = useState(context);
  if (context && context !== displayedContext) {
    setDisplayedContext(context);
  }
  const [displayedFollowUp, setDisplayedFollowUp] = useState<string>();
  if (followUp && followUp !== displayedFollowUp) {
    setDisplayedFollowUp(followUp);
  }
  const disconnected = phase === "disconnected";
  const showError =
    Boolean(CHAT_URL) &&
    (serverStatus !== null || phase === "disconnected" || phase === "tooLong");
  const notice =
    serverStatus ??
    (phase === "disconnected"
      ? t("chat.lost")
      : phase === "tooLong"
        ? t("chat.tooLong")
        : phase === "connecting"
          ? t("chat.phase.connecting")
          : phase === "newSession"
            ? t("chat.phase.newSession")
            : phase === "ready"
              ? t("chat.phase.ready")
              : phase === "accepted"
                ? t("chat.phase.accepted")
                : phase === "preparing"
                  ? t("chat.phase.preparing")
                  : t("chat.phase.sending"));
  const suggestionKeys = context
    ? (["chat.suggest.impact", "chat.suggest.weak", "chat.suggest.balance"] as const)
    : (["chat.suggest.choose", "chat.suggest.scores"] as const);
  const panel = (
    <div
      id="okil-chat"
      className="chat-panel"
      role="region"
      aria-label={t("chat.region")}
      hidden={!open}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          closePanel();
        }
      }}
    >
      <div className={showError ? "chat-connection" : "sr-only"}>
        <div className="chat-connection-body">
          <div className="chat-connection-notice">
            <span role="status">{disconnected ? t("chat.lost") : CHAT_URL ? notice : ""}</span>
            {disconnected && (
              <button type="button" onClick={reconnect} className="chat-reconnect">
                <ArrowPathIcon aria-hidden="true" /> {t("chat.retryConnection")}
              </button>
            )}
          </div>
        </div>
      </div>

      <ClearChatHistory clear={clearHistory} disabled={!ready || clearing}>
        {renderClearHistory ??
          ((controls) => (
            <ClearChatHistoryButton
              {...controls}
              visible={turns.some((turn) => turn.answer !== undefined)}
            />
          ))}
      </ClearChatHistory>
      <div className="chat-message-viewport">
        <div
          ref={messagesRef}
          className="chat-messages"
          role="log"
          aria-label={t("chat.history")}
          aria-live="polite"
          aria-relevant="additions text"
        >
          {turns.length === 0 && (
            <div className="chat-welcome">
              <div className="chat-ai-mark">
                <span className="chat-ai-icon">
                  <SparklesIcon aria-hidden="true" />
                </span>
                <span>{t("chat.welcomeMark")}</span>
              </div>
              <div role="heading" aria-level={3} className="chat-welcome-title">
                {t("chat.welcomeTitle")}
              </div>
              <div className="text-block chat-welcome-text">
                {context ? t("chat.welcomeWithHex") : t("chat.welcomeWithout")}
              </div>
              <div className="chat-suggestions" aria-label={t("chat.suggestions")}>
                {suggestionKeys.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={!ready || waiting || clearing}
                    onClick={() => {
                      submitQuestion(t(question));
                      inputRef.current?.focus();
                    }}
                  >
                    {t(question)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turns.map((turn) => (
            <div
              key={turn.requestId}
              className={turn.live ? "chat-turn is-live" : "chat-turn"}
              data-next-prompt={turn.nextPrompt}
            >
              <ChatQuestion question={turn.question} onHexagonLink={onHexagonLink} />
              {turn.error && (
                <p className="chat-turn-error text-block" role="status">
                  {turn.error}
                </p>
              )}
              {(turn.answer !== undefined || turn.partial !== undefined) && (
                <div className="chat-message chat-message-assistant">
                  <span className="chat-author">{t("chat.author")}</span>
                  <div className="text-block chat-message-text">
              {turn.answer !== undefined ? (
                <ChatAnswer content={turn.answer} onHexagonLink={onHexagonLink} />
              ) : (
                <LiveAnswer
                  text={turn.partial ?? ""}
                  onReveal={() => {
                    const messages = messagesRef.current;
                    if (messages && open) messages.scrollTop = messages.scrollHeight;
                  }}
                />
              )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {waiting && !turns.at(-1)?.partial && (
            <div className="chat-typing">
              <span />
              <span />
              <span />
              <span className="chat-typing-label">{t("chat.checking")}</span>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={sendQuestion} className="chat-composer" data-has-context={Boolean(context)}>
        <div
          className={context ? "chat-composer-reveal is-visible" : "chat-composer-reveal"}
          inert={!context}
          aria-hidden={!context || undefined}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === "grid-template-rows" && !context) {
              setDisplayedContext(null);
            }
          }}
        >
          <div className="chat-composer-clip">
            {displayedContext && (
              <div className="chat-context">
                <div>
                  <span className="chat-context-title">
                    {displayedContext.address ?? t("chat.aboutHex", { score: displayedContext.score })}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!context}
                  aria-label={t("chat.removeContext")}
                  onClick={() => {
                    detached.current = true;
                    onContextChange(null);
                  }}
                >
                  ✕
                </button>
                {displayedContext.id !== selectedContext?.id && (
                  <span className="chat-context-note">
                    {t("chat.contextKept")}
                  </span>
                )}
                <div className="text-block chat-context-hint">
                  {t("chat.contextHint")}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="chat-input-row">
          <textarea
            id="chat-question"
            aria-label={t("chat.question")}
            ref={inputRef}
            placeholder={t("chat.placeholder")}
            rows={1}
            value={text}
            maxLength={4000}
            onChange={(event) => {
              const nextText = event.target.value;
              setText(nextText);
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            className="chat-send disabled:cursor-default!"
            aria-label={t("chat.send")}
            disabled={!ready || waiting || clearing || !text.trim()}
          >
            <PaperAirplaneIcon aria-hidden="true" />
          </button>
        </div>
        <div
          className={followUp ? "chat-composer-reveal is-visible" : "chat-composer-reveal"}
          inert={!followUp}
          aria-hidden={!followUp || undefined}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === "opacity" && !followUp) {
              setDisplayedFollowUp(undefined);
            }
          }}
        >
          <div className="chat-composer-clip">
            {displayedFollowUp && matchesLocale(displayedFollowUp) && (
              <div className="chat-suggestions chat-follow-up">
                <button
                  type="button"
                  disabled={!followUp}
                  aria-label={t("chat.sendHint", { hint: displayedFollowUp })}
                  onClick={() => {
                    if (!followUp) return;
                    submitQuestion(followUp);
                    inputRef.current?.focus();
                  }}
                >
                  <WandSparklesIcon aria-hidden="true" />
                  <span>{displayedFollowUp}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </form>
    </div>
  );
  return host ? createPortal(panel, host) : null;
}
