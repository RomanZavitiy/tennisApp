import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { CLIENT_NAMESPACES, clientMessages } from "@/lib/i18n/client-messages";
import en from "@/messages/en.json";
import pl from "@/messages/pl.json";

const ROOT = process.cwd();

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "generated" ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function hasDirective(source: string, directive: string): boolean {
  return new RegExp(`^(?:\\s|//.*\\n)*["']${directive}["']`).test(source);
}

function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? path.join(ROOT, specifier.slice(2))
    : specifier.startsWith(".")
      ? path.resolve(path.dirname(from), specifier)
      : null;
  if (!base || base.includes(`${path.sep}generated${path.sep}`)) return null;
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];
  return (
    candidates.find(
      (file) =>
        /\.tsx?$/.test(file) && existsSync(file) && statSync(file).isFile(),
    ) ?? null
  );
}

/** Namespaces read by "use client" files and everything they import. A
 * component without the directive still runs in the browser when a client
 * component imports it (PlayerAvatar, BrandPanel). */
function namespacesUsedInBrowser(): { used: Set<string>; dynamic: string[] } {
  const queue = ["app", "components", "lib"]
    .flatMap((dir) => sourceFiles(path.join(ROOT, dir)))
    .filter((file) => hasDirective(readFileSync(file, "utf8"), "use client"));
  const seen = new Set<string>();
  const used = new Set<string>();
  const dynamic: string[] = [];

  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    // A server action's module stays on the server.
    if (hasDirective(source, "use server")) continue;

    for (const match of source.matchAll(
      /useTranslations\(\s*(?:["']([^"']+)["'])?/g,
    )) {
      // No capture: the namespace is a variable, not a literal.
      if (match[1]) used.add(match[1].split(".")[0]);
      else dynamic.push(path.relative(ROOT, file));
    }
    for (const match of source.matchAll(
      /(?:from|import\()\s*["']([^"']+)["']/g,
    )) {
      const target = match[1] && resolveImport(file, match[1]);
      if (target) queue.push(target);
    }
  }
  return { used, dynamic };
}

describe("CLIENT_NAMESPACES", () => {
  const { used, dynamic } = namespacesUsedInBrowser();

  it("lists exactly the namespaces components read in the browser", () => {
    expect([...CLIENT_NAMESPACES].sort()).toEqual([...used].sort());
  });

  it("can see every namespace: none is passed as a variable", () => {
    expect(dynamic).toEqual([]);
  });

  it("names only namespaces that exist in both catalogs", () => {
    for (const namespace of CLIENT_NAMESPACES) {
      expect(en).toHaveProperty(namespace);
      expect(pl).toHaveProperty(namespace);
    }
  });
});

describe("clientMessages", () => {
  it("keeps the listed namespaces whole and drops the rest", () => {
    const picked = clientMessages(en);
    expect(picked.LoginForm).toEqual(en.LoginForm);
    expect(picked).not.toHaveProperty("TermsPage");
    expect(picked).not.toHaveProperty("PrivacyPage");
    expect(picked).not.toHaveProperty("LandingPage");
  });
});
