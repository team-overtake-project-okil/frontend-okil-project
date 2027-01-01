// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Chat } from "../components/Chat";
import i18n from "../i18n";
import type { HexChatContext } from "../components/Chat";
import type { ClearChatHistoryControls } from "../components/ClearChatHistory";
import { buildAssessmentWeights, defaultTogglers } from "../lib/assessmentWeights";

vi.mock("../lib/chatUrl", () => ({ chatWebSocketUrl: () => "ws://localhost:8000/ws/chat" }));

class Socket {
  static OPEN = 1;
  static instances: Socket[] = [];
  readyState = 1;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  send = vi.fn();
  close = vi.fn();
  url: string;
  constructor(url: string) { this.url = url; Socket.instances.push(this); }
  event(data: object) { act(() => this.onmessage?.({ data: JSON.stringify(data) })); }
}
let host: HTMLDivElement;
let controls: ClearChatHistoryControls;
beforeEach(() => {
  Socket.instances = [];
  vi.stubGlobal("WebSocket", Socket);
  sessionStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
});
afterEach(() => { cleanup(); host.remove(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); });

function mount(
  attachedContext: HexChatContext | null = null,
  selectedContext: HexChatContext | null = attachedContext,
  withClearControl = false,
  assessment: Pick<React.ComponentProps<typeof Chat>, "assessmentWeights" | "appliedAnchors"> = {},
) {
  render(
    <Chat
      {...assessment}
      open
      onOpenChange={vi.fn()}
      host={host}
      selectedContext={selectedContext}
      attachedContext={attachedContext}
      onContextChange={vi.fn()}
      renderClearHistory={withClearControl ? (state) => { controls = state; return null; } : undefined}
    />,
  );
  const socket = Socket.instances[0];
  act(() => socket.onopen?.());
  socket.event({ type: "session.ready", sessionToken: "test-session", history: [] });
  return socket;
}

it("resumes the existing Redis session after a deploy and cancels retries on unmount", () => {
  vi.useFakeTimers();
  const socket = mount();
  act(() => socket.onclose?.({ code: 1012 }));
  act(() => vi.advanceTimersByTime(1000));
  const resumed = Socket.instances[1];
  act(() => resumed.onopen?.());
  expect(JSON.parse(resumed.send.mock.calls[0][0])).toEqual({
    type: "session.open",
    sessionToken: "test-session",
  });
  act(() => resumed.onclose?.({ code: 1006 }));
  cleanup();
  act(() => vi.advanceTimersByTime(10000));
  expect(Socket.instances).toHaveLength(2);
});

it("limits automatic reconnects until the server confirms the session", () => {
  vi.useFakeTimers();
  mount();
  for (const delay of [1000, 2000, 4000]) {
    act(() => Socket.instances.at(-1)?.onclose?.({ code: 1006 }));
    act(() => vi.advanceTimersByTime(delay));
  }
  act(() => Socket.instances.at(-1)?.onclose?.({ code: 1006 }));
  act(() => vi.advanceTimersByTime(10000));
  expect(Socket.instances).toHaveLength(4);
});

it("uses the backend WebSocket, sends the existing envelope, and renders the AI answer", async () => {
  const socket = mount();
  expect(socket.url).toBe("ws://localhost:8000/ws/chat");
  expect(JSON.parse(socket.send.mock.calls[0][0])).toEqual({ type: "session.open" });
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що таке OKIL?" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  const sent = JSON.parse(socket.send.mock.calls[1][0]);
  expect(screen.getByText("Звіряємо дані проєкту…")).toBeTruthy();
  expect(sent.stream).toBe(true);
  socket.event({ type: "answer.delta", requestId: sent.requestId, text: "First" });
  expect(screen.getByText("First")).toBeTruthy();
  socket.event({ type: "answer.delta", requestId: sent.requestId, text: " part" });
  expect(screen.queryByText("Звіряємо дані проєкту…")).toBeNull();
  expect(screen.queryByText("First part")).toBeNull();
  expect(await screen.findByText("First part")).toBeTruthy();
  expect(sent).toMatchObject({ type: "message.send", text: "Що таке OKIL?" });
  socket.event({ type: "answer.completed", requestId: sent.requestId, text: "Жива відповідь AI" });
  expect(await screen.findByText("Жива відповідь AI")).toBeTruthy();
});

it("hides the internal map URL while the answer is streaming", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const socket = mount();
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що поруч?" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  const { requestId } = JSON.parse(socket.send.mock.calls[1][0]);
  socket.event({ type: "answer.delta", requestId, text: "[Стрийська, 115](/?hex=891e7689" });
  expect(screen.getByText("Стрийська, 115")).toBeTruthy();
  expect(document.body.textContent).not.toContain("891e7689");
  socket.event({ type: "answer.delta", requestId, text: "dd7ffff#map)" });
  expect(screen.getByRole("link", { name: "Стрийська, 115" }).getAttribute("href"))
    .toBe("/?hex=891e7689dd7ffff#map");
});

it("keeps a contextual next prompt from the completed answer and from restored history", () => {
  vi.useFakeTimers();
  const socket = mount();
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що таке OKIL?" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  const sent = JSON.parse(socket.send.mock.calls[1][0]);
  socket.event({
    type: "answer.completed",
    requestId: sent.requestId,
    text: "Жива відповідь AI",
    nextPrompt: "  Які категорії оцінює OKIL?  ",
  });
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByText("Жива відповідь AI").closest(".chat-turn")?.getAttribute("data-next-prompt")).toBe(
    "Які категорії оцінює OKIL?",
  );
  expect(screen.getByRole("button", { name: "Надіслати підказку: Які категорії оцінює OKIL?" })).toBeTruthy();

  socket.event({
    type: "answer.completed",
    requestId: sent.requestId,
    text: "Жива відповідь AI",
    nextPrompt: { text: "не рядок" },
  });
  expect(screen.getByText("Жива відповідь AI").closest(".chat-turn")?.hasAttribute("data-next-prompt")).toBe(false);
  expect(screen.queryByRole("button", { name: /Надіслати підказку/ })).toBeNull();

  socket.event({
    type: "session.ready",
    sessionToken: "restored-session",
    history: [
      {
        requestId: "old-request",
        question: "Старе питання",
        answer: "Стара відповідь",
        nextPrompt: "Які місця є в цій ділянці?",
      },
      { requestId: "plain-request", question: "Без підказки", answer: "Звичайна відповідь" },
    ],
  });
  expect(screen.getByText("Стара відповідь").closest(".chat-turn")?.getAttribute("data-next-prompt")).toBe(
    "Які місця є в цій ділянці?",
  );
  expect(screen.getByText("Звичайна відповідь").closest(".chat-turn")?.hasAttribute("data-next-prompt")).toBe(false);
  expect(screen.queryByRole("button", { name: /Надіслати підказку/ })).toBeNull();
});

it("sends a welcome suggestion immediately and leaves the composer empty", () => {
  const socket = mount();
  const question = "Що означають оцінки категорій?";

  fireEvent.click(screen.getByRole("button", { name: question }));

  expect(JSON.parse(socket.send.mock.calls[1][0])).toMatchObject({
    type: "message.send",
    text: question,
  });
  expect((screen.getByLabelText("Твоє запитання") as HTMLTextAreaElement).value).toBe("");
});

it("sends the latest follow-up immediately and hides it while a draft or request is in progress", () => {
  const socket = mount();
  const ask = (question: string) => {
    fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: question } });
    fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
    return JSON.parse(socket.send.mock.calls.at(-1)![0]).requestId as string;
  };
  const first = ask("Перше");
  socket.event({
    type: "answer.completed",
    requestId: first,
    text: "Перша відповідь",
    nextPrompt: "Стара підказка",
  });
  expect(screen.getByRole("button", { name: "Надіслати підказку: Стара підказка" })).toBeTruthy();
  const second = ask("Друге");
  expect(screen.queryByRole("button", { name: /Надіслати підказку/ })).toBeNull();
  socket.event({
    type: "answer.completed",
    requestId: second,
    text: "Друга відповідь",
    nextPrompt: "Нова підказка",
  });
  expect(screen.queryByRole("button", { name: "Надіслати підказку: Стара підказка" })).toBeNull();
  const input = screen.getByLabelText("Твоє запитання") as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: "Своє" } });
  expect(screen.queryByRole("button", { name: /Надіслати підказку/ })).toBeNull();
  fireEvent.change(input, { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати підказку: Нова підказка" }));
  expect(JSON.parse(socket.send.mock.calls.at(-1)![0])).toMatchObject({
    type: "message.send",
    text: "Нова підказка",
  });
  expect(input.value).toBe("");
  expect(screen.queryByRole("button", { name: /Надіслати підказку/ })).toBeNull();
});

it("includes the attached hex in the message for the server's DB context", () => {
  const socket = mount({ id: "891e7689e8fffff", score: 79, categories: [{ title: "Здоров'я", score: 93 }] });
  expect(document.body.textContent).not.toContain("891e7689e8fffff");
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що тут поруч?" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  expect(JSON.parse(socket.send.mock.calls[1][0]).text).toBe("Ділянка Львова (H3: 891e7689e8fffff). Оцінка комфорту: 79/100. Категорії: Здоров'я: 93/100.\n\nЩо тут поруч?");
});

it("clears the server location once when the user removes the attachment", () => {
  const cell = { id: "891e7689e8fffff", score: 79, categories: [] };
  const props = { host, open: true, onOpenChange: vi.fn(), onContextChange: vi.fn(), selectedContext: cell };
  const { rerender } = render(<Chat {...props} attachedContext={cell} />);
  const socket = Socket.instances[0];
  socket.event({ type: "session.ready", sessionToken: "token", history: [] });
  fireEvent.click(screen.getByRole("button", { name: "Прибрати ділянку з контексту" }));
  expect(props.onContextChange).toHaveBeenCalledWith(null);
  rerender(<Chat {...props} attachedContext={null} />);
  const send = () => {
    fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що тут поруч?" } });
    fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
    return JSON.parse(socket.send.mock.calls.at(-1)![0]);
  };
  const first = send();
  expect(first).toMatchObject({ clearLocation: true, text: "Що тут поруч?" });
  socket.event({ type: "answer.completed", requestId: first.requestId, text: "Вкажіть адресу", locationCleared: true });
  expect(send().clearLocation).toBeUndefined();
});

it("requests English answers from the English interface", async () => {
  await i18n.changeLanguage("en");
  try {
    const socket = mount();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Hi" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(JSON.parse(socket.send.mock.calls.at(-1)![0])).toMatchObject({ text: "Hi", language: "en" });
  } finally {
    await act(async () => { await i18n.changeLanguage("uk"); });
  }
});

it("hides a restored Ukrainian suggestion after switching to English", async () => {
  const socket = mount();
  socket.event({ type: "session.ready", sessionToken: "test-session", history: [
    { requestId: "old", question: "Що тут?", answer: "Відповідь", nextPrompt: "Які місця є поруч?" },
  ] });
  expect(screen.getByRole("button", { name: /Які місця є поруч/ })).toBeTruthy();
  try {
    await act(async () => { await i18n.changeLanguage("en"); });
    expect(screen.queryByRole("button", { name: /Які місця є поруч/ })).toBeNull();
    expect(screen.getByText("Відповідь")).toBeTruthy();
  } finally {
    await act(async () => { await i18n.changeLanguage("uk"); });
  }
});

it("links each question to its own attached hexagon, including restored history", () => {
  const firstHex = { id: "891e7689e8fffff", score: 79, categories: [] };
  const secondHex = { id: "891e7689dd7ffff", score: 95, categories: [] };
  const onHexagonLink = vi.fn();
  const props = { host, open: true, onOpenChange: vi.fn(), onContextChange: vi.fn(), onHexagonLink };
  const { rerender } = render(<Chat {...props} selectedContext={firstHex} attachedContext={firstHex} />);
  const socket = Socket.instances[0];
  socket.event({ type: "session.ready", sessionToken: "test-session", history: [] });
  const send = (question: string) => {
    fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: question } });
    fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
    const { requestId, text } = JSON.parse(socket.send.mock.calls.at(-1)![0]);
    const answer = "Відповідь";
    socket.event({ type: "answer.completed", requestId, text: answer });
    return { requestId, question: text, answer };
  };

  const first = send("Що тут поруч?");
  rerender(<Chat {...props} selectedContext={secondHex} attachedContext={secondHex} />);
  const second = send("А тут?");
  rerender(<Chat {...props} selectedContext={secondHex} attachedContext={null} />);
  const plain = send("Що таке Окіл?");

  const log = within(screen.getByRole("log"));
  expect(log.getAllByRole("link")).toHaveLength(2);
  const firstLink = log.getByRole("link", { name: "Гексагон: 79/100" });
  const firstQuestion = log.getByText("Що тут поруч?");
  expect(firstLink.parentElement).toBe(firstQuestion.closest(".chat-message-user"));
  expect(firstLink.nextElementSibling).toBe(firstQuestion);
  expect(log.getByRole("link", { name: "Гексагон: 95/100" }).getAttribute("href"))
    .toBe("/?hex=891e7689dd7ffff#map");

  socket.event({ type: "session.ready", sessionToken: "test-session", history: [first, second, plain] });
  fireEvent.click(log.getByRole("link", { name: "Гексагон: 95/100" }));
  fireEvent.click(log.getByRole("link", { name: "Гексагон: 79/100" }));
  expect(onHexagonLink.mock.calls).toEqual([[secondHex.id], [firstHex.id]]);
});

it("focuses the area selected by address and uses it for the next question", () => {
  const old = { id: "891e7689c8fffff", score: 94, categories: [] };
  const selection = { id: "891e768b38fffff", score: 48, address: "вулиця Тараса Шевченка, 418" };
  const onHexagonLink = vi.fn();
  const onContextChange = vi.fn();
  const props = { host, open: true, onOpenChange: vi.fn(), onContextChange, onHexagonLink };
  const { rerender } = render(<Chat {...props} selectedContext={old} attachedContext={old} />);
  const socket = Socket.instances[0];
  socket.event({ type: "session.ready", sessionToken: "test-session", history: [] });
  const send = (value: string) => {
    fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
    return JSON.parse(socket.send.mock.calls.at(-1)![0]);
  };
  const first = send("обери гекс Шевченка 418");
  socket.event({
    type: "answer.completed", requestId: first.requestId, text: "Обрано ділянку.", addressSelection: selection,
  });
  expect(onHexagonLink).toHaveBeenCalledExactlyOnceWith(selection.id);
  const attached = onContextChange.mock.calls[0][0];
  expect(attached).toMatchObject(selection);
  rerender(<Chat {...props} selectedContext={attached} attachedContext={attached} />);
  expect(screen.getByText(selection.address)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Гексагон: 94/100" })).toBeNull();
  const follow = send("Що тут поруч?");
  expect(follow.text).toContain(selection.id);
  expect(follow.text).not.toContain(old.id);
});

it("does not send the selected hex until it is attached to the chat", () => {
  const socket = mount(null, { id: "891e7689e8fffff", score: 79, categories: [] });
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що таке OKIL?" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  expect(JSON.parse(socket.send.mock.calls[1][0]).text).toBe("Що таке OKIL?");
  expect(screen.queryByRole("button", { name: "Прибрати ділянку з контексту" })).toBeNull();
});

it("shows a client-readable failure and allows another request", () => {
  const socket = mount();
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "OKIL" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  const sent = JSON.parse(socket.send.mock.calls[1][0]);
  socket.event({ type: "error", requestId: sent.requestId, code: "ai_failed", message: "AI тимчасово недоступний" });
  const failedTurn = screen.getByText("OKIL").closest(".chat-turn");
  expect(failedTurn).not.toBeNull();
  expect(within(failedTurn as HTMLElement).getByRole("status").textContent).toBe("AI тимчасово недоступний");
  expect(screen.queryByText("Запитай про місто")).toBeNull();
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Спроба знову" } });
  expect((screen.getByRole("button", { name: "Надіслати запитання" }) as HTMLButtonElement).disabled).toBe(false);
});

it("does not restore a follow-up after the next request fails", () => {
  const socket = mount();
  const input = screen.getByLabelText("Твоє запитання");
  const send = screen.getByRole("button", { name: "Надіслати запитання" });
  fireEvent.change(input, { target: { value: "Перше запитання" } });
  fireEvent.click(send);
  const first = JSON.parse(socket.send.mock.calls[1][0]);
  const prompt = "А що з транспортом?";
  socket.event({ type: "answer.completed", requestId: first.requestId, text: "Перша відповідь", nextPrompt: prompt });
  const followUp = { name: `Надіслати підказку: ${prompt}` };
  fireEvent.click(screen.getByRole("button", followUp));
  const second = JSON.parse(socket.send.mock.calls[2][0]);
  socket.event({ type: "error", requestId: second.requestId, code: "ai_failed", message: "Помилка відповіді" });
  expect(within(screen.getByRole("log")).getByText(prompt)).toBeTruthy();
  expect(screen.queryByRole("button", followUp)).toBeNull();
});

it("restores a session and opens a new one when it expired", () => {
  sessionStorage.setItem("okil.chat.token", "previous-session");
  const socket = mount();
  expect(JSON.parse(socket.send.mock.calls[0][0])).toEqual({ type: "session.open", sessionToken: "previous-session" });
  socket.event({ type: "error", requestId: null, code: "session_expired", message: "Expired" });
  expect(sessionStorage.getItem("okil.chat.token")).toBeNull();
  expect(JSON.parse(socket.send.mock.calls.at(-1)![0])).toEqual({ type: "session.open" });
});

function restoreHistory(socket: Socket) {
  socket.event({ type: "session.ready", sessionToken: "old-token", history: [
    { requestId: "old-request", question: "Старе питання", answer: "Стара відповідь" },
  ] });
}

function beginClear(socket: Socket) {
  act(() => controls.requestClear());
  act(() => { void controls.confirm(); });
  return JSON.parse(socket.send.mock.calls.at(-1)![0]);
}

it("shows the clear button after the first AI answer, including restored history", () => {
  const socket = mount();
  expect(screen.queryByRole("button", { name: "Видалити чат" })).toBeNull();
  expect(document.querySelector(".chat-history-anchor")).toBeNull();
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Що таке OKIL?" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  const sent = JSON.parse(socket.send.mock.calls.at(-1)![0]);
  expect(screen.queryByRole("button", { name: "Видалити чат" })).toBeNull();
  socket.event({ type: "answer.completed", requestId: sent.requestId, text: "Відповідь AI" });
  const button = screen.getByRole("button", { name: "Видалити чат" }) as HTMLButtonElement;
  expect(button.disabled).toBe(false);
  socket.event({ type: "session.ready", sessionToken: "empty-session", history: [] });
  expect(screen.queryByRole("button", { name: "Видалити чат" })).toBeNull();
  restoreHistory(socket);
  const restoredButton = screen.getByRole("button", { name: "Видалити чат" }) as HTMLButtonElement;
  expect(restoredButton.disabled).toBe(false);
  act(() => socket.onclose?.({ code: 1006 }));
  expect(restoredButton.disabled).toBe(true);
});

it("lets the user cancel with Escape without clearing history or closing the chat", async () => {
  const user = userEvent.setup();
  const socket = mount();
  restoreHistory(socket);
  await user.click(screen.getByRole("button", { name: "Видалити чат" }));
  const dialog = screen.getByRole("alertdialog", { name: "Видалити історію чату?" });
  await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Скасувати" })));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(socket.send).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Стара відповідь")).toBeTruthy();
  expect(screen.getByRole("region", { name: "Чат із помічником" })).toBeTruthy();
});

it("confirms from the default UI, preserves history on error, and clears after retry acknowledgement", async () => {
  const user = userEvent.setup();
  const socket = mount();
  restoreHistory(socket);
  await user.click(screen.getByRole("button", { name: "Видалити чат" }));
  expect(socket.send).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Видалити" }));
  const sent = JSON.parse(socket.send.mock.calls.at(-1)![0]);
  expect(sent.type).toBe("session.clear");
  expect((screen.getByRole("button", { name: "Видаляємо…" }) as HTMLButtonElement).disabled).toBe(true);
  await act(async () => socket.event({ type: "error", requestId: sent.requestId, code: "storage_unavailable", message: "Не вдалося видалити історію" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(screen.getByText("Зв'язок втрачено.")).toBeTruthy();
  expect(screen.getByText("Стара відповідь")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Повторити спробу" }));
  const reconnected = Socket.instances.at(-1)!;
  act(() => reconnected.onopen?.());
  restoreHistory(reconnected);
  await user.click(screen.getByRole("button", { name: "Видалити чат" }));
  await user.click(screen.getByRole("button", { name: "Видалити" }));
  const retry = JSON.parse(reconnected.send.mock.calls.at(-1)![0]);
  await act(async () => reconnected.event({ type: "session.cleared", requestId: retry.requestId, deleted: true }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(screen.queryByText("Стара відповідь")).toBeNull();
  expect(screen.queryByRole("button", { name: "Видалити чат" })).toBeNull();
  expect(document.querySelector(".chat-history-anchor")).toBeNull();
  expect(screen.getByText("Запитай про місто")).toBeTruthy();
  expect(sessionStorage.getItem("okil.chat.token")).toBeNull();
});

it("requires confirmation, allows cancellation and prevents double submission", async () => {
  const socket = mount(null, null, true);
  await act(async () => controls.confirm());
  expect(socket.send).toHaveBeenCalledTimes(1);
  act(() => controls.requestClear());
  expect(controls.confirmationRequired).toBe(true);
  act(() => controls.cancel());
  await act(async () => controls.confirm());
  expect(socket.send).toHaveBeenCalledTimes(1);
  const sent = beginClear(socket);
  act(() => { void controls.confirm(); });
  expect(socket.send).toHaveBeenCalledTimes(2);
  expect(controls.clearing).toBe(true);
  await act(async () => socket.event({ type: "session.cleared", requestId: sent.requestId, deleted: true }));
  expect(controls.confirmationRequired).toBe(false);
});

it("waits for matching acknowledgement, removes old history and token, and starts a fresh session", async () => {
  const socket = mount(null, null, true);
  restoreHistory(socket);
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Чернетка" } });
  const sent = beginClear(socket);
  expect(sent).toMatchObject({ type: "session.clear", sessionToken: "old-token" });
  expect(screen.getByText("Стара відповідь")).toBeTruthy();
  expect(sessionStorage.getItem("okil.chat.token")).toBe("old-token");
  socket.event({ type: "session.cleared", requestId: "different-request", deleted: true });
  expect(controls.clearing).toBe(true);
  await act(async () => socket.event({ type: "session.cleared", requestId: sent.requestId, deleted: true }));
  expect(screen.queryByText("Старе питання")).toBeNull();
  expect(screen.queryByText("Стара відповідь")).toBeNull();
  expect((screen.getByLabelText("Твоє запитання") as HTMLTextAreaElement).value).toBe("");
  expect(sessionStorage.getItem("okil.chat.token")).toBeNull();
  expect(JSON.parse(socket.send.mock.calls.at(-1)![0])).toEqual({ type: "session.open" });
  socket.event({ type: "answer.completed", requestId: "old-request", text: "Стара відповідь" });
  socket.event({ type: "session.ready", sessionToken: "fresh-token", history: [] });
  expect(sessionStorage.getItem("okil.chat.token")).toBe("fresh-token");
  expect(screen.queryByText("Стара відповідь")).toBeNull();
  fireEvent.change(screen.getByLabelText("Твоє запитання"), { target: { value: "Нове питання" } });
  fireEvent.click(screen.getByRole("button", { name: "Надіслати запитання" }));
  expect(JSON.parse(socket.send.mock.calls.at(-1)![0])).toMatchObject({ type: "message.send", text: "Нове питання" });
});

it("preserves history and token on deletion failure and exposes an error for retry", async () => {
  const socket = mount(null, null, true);
  restoreHistory(socket);
  const sent = beginClear(socket);
  await act(async () => socket.event({ type: "error", requestId: sent.requestId, code: "storage_unavailable", message: "Redis недоступний" }));
  expect(controls.error).toBe("Redis недоступний");
  expect(controls.clearing).toBe(false);
  expect(screen.getByText("Стара відповідь")).toBeTruthy();
  expect(sessionStorage.getItem("okil.chat.token")).toBe("old-token");
  expect(controls.confirmationRequired).toBe(false);
});

it("rejects a pending clear on disconnect without losing local history", async () => {
  const socket = mount(null, null, true);
  restoreHistory(socket);
  beginClear(socket);
  await act(async () => socket.onclose?.({ code: 1006 }));
  expect(controls.clearing).toBe(false);
  expect(controls.error).toContain("Зв’язок втрачено");
  expect(sessionStorage.getItem("okil.chat.token")).toBe("old-token");
  expect(screen.getByText("Стара відповідь")).toBeTruthy();
});

it("times out unacknowledged deletion and disconnects before reconciling on reconnect", async () => {
  vi.useFakeTimers();
  const socket = mount(null, null, true);
  restoreHistory(socket);
  beginClear(socket);
  await act(async () => { vi.advanceTimersByTime(10_000); });
  expect(controls.error).toContain("Немає підтвердження");
  expect(socket.close).toHaveBeenCalled();
  expect(sessionStorage.getItem("okil.chat.token")).toBe("old-token");
});

it("sends applied weights and matching anchor coordinates with a question and its retry", () => {
  const assessmentWeights = { ...buildAssessmentWeights(defaultTogglers()), weight_mobility: 3 };
  const appliedAnchors = [{ lat: 49.84, lng: 24.03 }, { lat: 49.81, lng: 24.05 }];
  const socket = mount(null, null, false, { assessmentWeights, appliedAnchors });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Top hexagons" } });
  fireEvent.submit(screen.getByRole("textbox").closest("form")!);
  const sent = JSON.parse(socket.send.mock.lastCall![0]);
  expect(sent).toMatchObject({
    text: "Top hexagons",
    weights: assessmentWeights,
    mobility: { anchor_lat: [49.84, 49.81], anchor_lon: [24.03, 24.05] },
    stream: true,
  });
  socket.event({
    type: "session.ready", sessionToken: "test-session", history: [],
    pending: { requestId: sent.requestId, question: sent.text, status: "interrupted" },
  });
  expect(JSON.parse(socket.send.mock.lastCall![0])).toEqual(sent);
});

it("checks a generating turn and resumes an interrupted turn with the same ID", () => {
  vi.useFakeTimers();
  const socket = mount();
  const ready = { type: "session.ready", sessionToken: "token", history: [] };
  const pending = { requestId: "old", question: "Original question" };
  socket.event({ ...ready, pending: { ...pending, status: "generating" } });
  expect(screen.getByText(pending.question)).toBeTruthy();
  act(() => vi.advanceTimersByTime(2000));
  expect(JSON.parse(socket.send.mock.lastCall![0])).toEqual({ type: "session.open", sessionToken: "token" });
  socket.event({ ...ready, pending: { ...pending, status: "interrupted" } });
  expect(JSON.parse(socket.send.mock.lastCall![0])).toEqual({
    type: "message.send", requestId: "old", text: pending.question, stream: true,
  });
  socket.event({ type: "answer.delta", requestId: "old", text: "Partial" });
  socket.event({ type: "answer.completed", requestId: "old", text: "Final" });
  expect(screen.queryByText("Partial")).toBeNull();
  expect(screen.getByText("Final")).toBeTruthy();
  expect(screen.getAllByText(pending.question)).toHaveLength(1);
});
