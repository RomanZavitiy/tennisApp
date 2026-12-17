import { fillLegalTokens } from "@/lib/legal/operator";

/** One numbered section of /terms or /privacy, as stored in messages/*.json. */
export type LegalSection = { title: string; body: string[] };

type Block =
  { kind: "paragraph"; text: string } | { kind: "list"; items: string[] };

const BULLET = "• ";

// The legal texts keep each section as a flat list of strings so en/pl stay
// easy to diff; a run of "• "-prefixed strings becomes one <ul>.
function toBlocks(body: string[]): Block[] {
  const blocks: Block[] = [];
  for (const raw of body) {
    const text = fillLegalTokens(raw);
    if (text.startsWith(BULLET)) {
      const item = text.slice(BULLET.length);
      const last = blocks.at(-1);
      if (last?.kind === "list") {
        last.items.push(item);
      } else {
        blocks.push({ kind: "list", items: [item] });
      }
    } else {
      blocks.push({ kind: "paragraph", text });
    }
  }
  return blocks;
}

export function LegalDocument({
  sections,
}: {
  sections: Record<string, LegalSection>;
}) {
  return (
    <div className="mt-8 space-y-8">
      {Object.entries(sections).map(([key, section]) => (
        <section key={key} className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">
            {section.title}
          </h2>
          {toBlocks(section.body).map((block, index) =>
            block.kind === "list" ? (
              <ul
                key={index}
                className="list-disc space-y-1 pl-5 text-muted-foreground"
              >
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p key={index} className="text-muted-foreground">
                {block.text}
              </p>
            ),
          )}
        </section>
      ))}
    </div>
  );
}
