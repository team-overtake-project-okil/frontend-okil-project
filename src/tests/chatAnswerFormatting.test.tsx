// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatAnswer } from "../components/ChatAnswer";

afterEach(cleanup);

describe("ChatAnswer formatting", () => {
  it("keeps park house ranges and distances together, including old compact units", () => {
    const { container } = render(<ChatAnswer content={
      "- Сквер (біля вул. Т. Шевченка, 386, 392, 402–406) — 271м\n" +
      "- Сквер (на вул. І. Величковського, 16а) — 606 м"
    } />);
    expect([...container.querySelectorAll(".chat-answer-quantity")].map((node) => node.textContent))
      .toEqual(["402–406", "271 м", "606 м"]);
    expect(container.querySelectorAll("li")).toHaveLength(2);
  });

  it("keeps useful sentences around legacy requests for internal IDs", () => {
    const { container } = render(<ChatAnswer content="Бал 94. Надайте H3 ID. Є дві школи." />);
    expect(container.textContent).toBe("Бал 94. Є дві школи.");
  });

  it.each(["H3 ID", "**H3 ID:** ", "h3_id = ", "H3 ID\u00a0"])(
    "keeps the linked address without the %s label in restored answers",
    (label) => {
      const target = "/?hex=891e7689dd7ffff#map";
      const onHexagonLink = vi.fn();
      const { container } = render(<ChatAnswer
        content={"**Місця поблизу ділянки (" + label + "[Стрийська вулиця, 115](" + target + "))**"}
        onHexagonLink={onHexagonLink}
      />);

      expect(container.textContent).toBe("Місця поблизу ділянки (Стрийська вулиця, 115)");
      fireEvent.click(screen.getByRole("link", { name: "Стрийська вулиця, 115" }));
      expect(onHexagonLink).toHaveBeenCalledWith("891e7689dd7ffff");
    },
  );

  it("replaces obsolete requests for an identifier and hides unlinked IDs", () => {
    const { container, rerender } = render(
      <ChatAnswer content="Оберіть ділянку на карті або надішліть її H3 ID." />,
    );
    expect(container.textContent).toMatch(/адресу.*карті.*Додати в чат/);
    expect(container.textContent).not.toContain("H3");
    rerender(<ChatAnswer content="H3 ID: 891e7689dd7ffff" />);
    expect(container.textContent).not.toMatch(/H3|891e7689dd7ffff/);
    expect(container.textContent).toContain("Додати в чат");
  });

  it("renders paragraphs and preserves single line breaks", () => {
    const content = "Перший рядок\nДругий рядок\n\nНовий абзац";
    const { container } = render(<ChatAnswer content={content} />);

    const paragraphs = container.querySelectorAll("p.chat-answer-paragraph");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0].querySelectorAll("br")).toHaveLength(1);
    expect(paragraphs[0].textContent).toBe("Перший рядокДругий рядок");
    expect(paragraphs[1].textContent).toBe("Новий абзац");
  });

  it("renders unordered, ordered, and nested lists including backend POI format", () => {
    const content = [
      "У гексі 892a100d2c7ffff знайдено 3 об'єкти:",
      "- Їжа — Кафе (2): Світ Кави, Вірменка",
      "  - Додатково: поруч зупинка",
      "- Спорт — Спортзал (1): SportLife",
      "Зупинок громадського транспорту в цьому гексі немає.",
      "",
      "1. Перший крок",
      "2. Другий крок",
    ].join("\n");

    const { container } = render(<ChatAnswer content={content} />);

    const lists = container.querySelectorAll("ul.chat-answer-list");
    expect(lists).toHaveLength(2);
    expect(within(lists[0] as HTMLElement).getByText(/Їжа — Кафе/)).toBeTruthy();
    expect(within(lists[1] as HTMLElement).getByText("Додатково: поруч зупинка")).toBeTruthy();

    const ordered = container.querySelector("ol.chat-answer-list");
    expect(ordered).not.toBeNull();
    expect(ordered?.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByText("Зупинок громадського транспорту в цьому гексі немає.")).toBeTruthy();
  });

  it("renders safe Markdown and bare links with secure attributes and strips trailing punctuation", () => {
    const content =
      "Деталі на [сайті Окіл](https://okil.lviv.ua/map) або за адресою https://city-adm.lviv.ua/news.";
    render(<ChatAnswer content={content} />);

    const mdLink = screen.getByRole("link", { name: "сайті Окіл" });
    expect(mdLink.getAttribute("href")).toBe("https://okil.lviv.ua/map");
    expect(mdLink.getAttribute("target")).toBe("_blank");
    expect(mdLink.getAttribute("rel")).toBe("noopener noreferrer");

    const bareLink = screen.getByRole("link", { name: "https://city-adm.lviv.ua/news" });
    expect(bareLink.getAttribute("href")).toBe("https://city-adm.lviv.ua/news");
  });

  it("focuses the exact ranked cell without navigating the chat tab", () => {
    const target = "/?hex=891e7689dd7ffff#map";
    const onHexagonLink = vi.fn();
    render(<ChatAnswer
      content={"- [вулиця Івана Франка, 33](" + target + ") — **95/100**"}
      onHexagonLink={onHexagonLink}
    />);

    const link = screen.getByRole<HTMLAnchorElement>("link", { name: "вулиця Івана Франка, 33" });
    expect(link.getAttribute("href")).toBe(target);
    expect(link.href).toBe(location.origin + target);
    expect(link.getAttribute("target")).toBeNull();
    expect(fireEvent.click(link)).toBe(false);
    expect(onHexagonLink).toHaveBeenCalledExactlyOnceWith("891e7689dd7ffff");
    expect(screen.queryByText(/891e7689dd7ffff/)).toBeNull();
  });

  it("does not accept arbitrary relative links or malformed hex links", () => {
    const { container } = render(<ChatAnswer content={[
      "[route](/elsewhere)",
      "[bad cell](/?hex=000000000000000#map)",
      "[external relative host](//example.org/?hex=891e7689dd7ffff#map)",
      "[extra parameters](/?hex=891e7689dd7ffff&redirect=example.org#map)",
    ].join("\n")} />);

    expect(container.querySelector("a")).toBeNull();
  });

  it("blocks unsafe link schemes and renders raw HTML safely as plain text", () => {
    const content =
      'Небезпечно: [натисни](javascript:alert(1)) і <script>alert("xss")</script> та <img src=x onerror=alert(1)>';
    const { container } = render(<ChatAnswer content={content} />);

    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("натисни");
    expect(container.textContent).toContain('<script>alert("xss")</script>');
  });

  it("falls back to readable plain text on malformed or unclosed formatting", () => {
    const content = [
      "Незакритий **жирний текст і `код без закриття",
      "Бите [посилання](not-a-valid-url) та [інше](https://unclosed",
      "```",
      "незакритий блок коду",
    ].join("\n");

    const { container } = render(<ChatAnswer content={content}/>);

    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("strong")).toBeNull();
    expect(container.querySelector("pre")).toBeNull();
    expect(container.textContent).toContain("Незакритий **жирний текст");
    expect(container.textContent).toContain("Бите [посилання](not-a-valid-url)");
    expect(container.textContent).toContain("незакритий блок коду");
  });

  it("keeps long unbroken tokens and URLs inside the chat container classes", () => {
    const longUrl = "https://example.com/" + "a".repeat(250);
    const { container } = render(<ChatAnswer content={longUrl}/>);

    const wrapper = container.querySelector(".chat-answer");
    const link = screen.getByRole("link", { name: longUrl });
    expect(wrapper).not.toBeNull();
    expect(link.classList.contains("chat-answer-link")).toBe(true);
  });
});
