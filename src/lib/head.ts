/** Per-page title and share-card tags. */
export function pageHead(title: string, description: string) {
  const full = `${title} · The 2026 Archive`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
