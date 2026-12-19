import { Fragment } from "react";
import { parseChatAnswer } from "../lib/formatChatAnswer";
import { activateHexagonLink, linkedHexagonId } from "../lib/hexagonLink";
import type { AnswerBlock, InlineNode, ListBlock } from "../lib/formatChatAnswer";

// Keep a distance or a house-number range together even in the narrow chat panel.
function renderText(text: string) {
  const parts = text.split(/(?<![\p{L}\d])(\d+(?:[.,]\d+)?[ \u00a0\u202f]*к?м|\d+[–-]\d+)(?![\p{L}\d])/gu);
  if (parts.length === 1) return text;
  return parts.map((part, index) => index % 2 === 0 ? part : (
    <span className="chat-answer-quantity" key={index}>
      {part.replace(/[ \u00a0\u202f]*(к?м)$/u, " $1")}
    </span>
  ));
}

function renderInline(nodes: InlineNode[], keyPrefix: string) {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case "text":
        return <Fragment key={key}>{renderText(node.text)}</Fragment>;
      case "strong":
        return <strong key={key}>{renderInline(node.children, key)}</strong>;
      case "em":
        return <em key={key}>{renderInline(node.children, key)}</em>;
      case "code":
        return (
          <code key={key} className="chat-answer-code">
            {node.text}
          </code>
        );
      case "link":
        return (
          <a
            key={key}
            href={node.href}
            target={linkedHexagonId(node.href) ? undefined : "_blank"}
            rel="noopener noreferrer"
            className="chat-answer-link"
          >
            {node.label}
          </a>
        );
    }
  });
}

function renderLines(lines: InlineNode[][], keyPrefix: string) {
  return lines.map((line, index) => (
    <Fragment key={`${keyPrefix}-line-${index}`}>
      {index > 0 && <br />}
      {renderInline(line, `${keyPrefix}-line-${index}`)}
    </Fragment>
  ));
}

function renderList(block: ListBlock, keyPrefix: string) {
  const ListTag = block.ordered ? "ol" : "ul";
  const start = block.ordered && block.start && block.start !== 1 ? block.start : undefined;

  return (
    <ListTag key={keyPrefix} start={start} className="chat-answer-list">
      {block.items.map((item, idx) => {
        const itemKey = `${keyPrefix}-item-${idx}`;
        return (
          <li key={itemKey}>
            {renderLines(item.lines, itemKey)}
            {item.children.map((child, childIdx) =>
              renderList(child, `${itemKey}-sub-${childIdx}`),
            )}
          </li>
        );
      })}
    </ListTag>
  );
}

function renderBlock(block: AnswerBlock, index: number) {
  const key = `block-${index}`;
  switch (block.type) {
    case "paragraph":
      return (
        <p key={key} className="chat-answer-paragraph">
          {renderLines(block.lines, key)}
        </p>
      );
    case "heading":
      return (
        <p key={key} className="chat-answer-heading">
          {renderInline(block.content, key)}
        </p>
      );
    case "codeBlock":
      return (
        <pre key={key} className="chat-answer-pre">
          <code>{block.text}</code>
        </pre>
      );
    case "list":
      return renderList(block, key);
  }
}

export function ChatAnswer({ content, onHexagonLink }: {
  content: string;
  onHexagonLink?: (id: string) => void;
}) {
  const blocks = parseChatAnswer(content);
  return (
    <div className="chat-answer" onClick={(event) => activateHexagonLink(event, onHexagonLink)}>
      {blocks.map(renderBlock)}
    </div>
  );
}
