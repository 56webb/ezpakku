"use client";

import { trackGuideClick } from "@/lib/track-click";

export function BlogCtaLink({
  href,
  label,
  postTitle,
  category,
}: {
  href: string;
  label: string;
  postTitle: string;
  category: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        trackGuideClick({
          slot: "blog_cta",
          targetUrl: href,
          label: `${postTitle}｜${label || "前往查看"}`,
          topic: category || "blog",
        })
      }
      className="wire-btn wire-btn-primary shrink-0 !px-5 !text-xs"
    >
      前往查看 ↗
    </a>
  );
}
