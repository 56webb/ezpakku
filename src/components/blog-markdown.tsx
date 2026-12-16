import type { ReactNode } from "react";

function isSafeHref(url: string): boolean {
  return /^https?:\/\//i.test(url.trim()) || url.trim().startsWith("/");
}

/** 解析行內粗體 **text** 與連結 [label](url)，絕不使用 dangerouslySetInnerHTML。 */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-extrabold text-[var(--ink)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m && isSafeHref(m[2])) {
        const external = /^https?:\/\//i.test(m[2].trim());
        nodes.push(
          <a
            key={`a-${keyIdx++}`}
            href={m[2].trim()}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="font-bold text-[var(--accent-strong)] underline decoration-[var(--accent)]/40 underline-offset-2 hover:text-[var(--accent)]"
          >
            {m[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/** 輕量安全 Markdown 區塊渲染器（支援標題、條列、引用、圖片、粗體與連結）。 */
export function BlogMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // 標題
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={`h3-${i}`} className="mt-6 text-base font-black text-[var(--ink)]">
          {renderInline(line.slice(4))}
        </h3>,
      );
      i += 1;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={`h2-${i}`} className="mt-7 border-b border-[var(--line-soft)] pb-2 text-lg font-black text-[var(--ink)]">
          {renderInline(line.slice(3))}
        </h2>,
      );
      i += 1;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push(
        <h2 key={`h1-${i}`} className="mt-7 text-xl font-black text-[var(--ink)]">
          {renderInline(line.slice(2))}
        </h2>,
      );
      i += 1;
      continue;
    }

    // 圖片 ![alt](url)
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch && isSafeHref(imgMatch[2])) {
      blocks.push(
        <figure key={`img-${i}`} className="my-5 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgMatch[2].trim()}
            alt={imgMatch[1] || "文章配圖"}
            className="max-h-[420px] w-full object-cover"
            loading="lazy"
          />
          {imgMatch[1] ? (
            <figcaption className="px-3.5 py-2 text-center text-xs font-medium text-[var(--ink-muted)]">
              {imgMatch[1]}
            </figcaption>
          ) : null}
        </figure>,
      );
      i += 1;
      continue;
    }

    // 引用 >
    if (line.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="my-4 rounded-r-2xl border-l-4 border-[var(--accent)] bg-[var(--accent-soft)]/50 px-4 py-3 text-sm leading-7 text-[var(--ink-soft)]"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // 無序清單 - 或 *
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-3 list-disc space-y-1.5 pl-5 text-[15px] leading-7 text-[var(--ink-soft)]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // 有序清單 1.
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-7 text-[var(--ink-soft)]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // 分隔線
    if (/^---+$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} className="my-6 border-[var(--line-soft)]" />);
      i += 1;
      continue;
    }

    // 一般段落
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3}\s|> |[-*]\s|\d+\.\s|---+$|!\[)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="my-3 text-[15px] leading-8 text-[var(--ink-soft)]">
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return <div className="break-words">{blocks}</div>;
}
