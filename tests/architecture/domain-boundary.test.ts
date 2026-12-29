import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// The real project configuration is loaded from the repository root.
const eslint = new ESLint({
  cwd: fileURLToPath(new URL("../../", import.meta.url)),
});

const DOMAIN_FILE = "src/domain/cart/example.ts";
const DOMAIN_JSX_FILE = "src/domain/cart/example.tsx";
const NESTED_DOMAIN_FILE = "src/domain/cart/discounts/seasonal/example.ts";
const APP_FILE = "src/app/example.tsx";

const BOUNDARY_RULES = ["no-restricted-imports", "no-restricted-syntax"];
const NEXT_LINK_IMPORT = 'import Link from "next/link";';

async function boundaryMessages(code: string, filePath: string) {
  const [{ messages }] = await eslint.lintText(`${code}\n`, { filePath });
  // A parse or configuration failure must never look like a verdict.
  expect(messages.filter((message) => message.fatal)).toEqual([]);
  return messages.filter((message) =>
    BOUNDARY_RULES.includes(message.ruleId ?? ""),
  );
}

async function expectRejected(code: string, filePath: string, ruleId: string) {
  expect(await boundaryMessages(code, filePath)).toContainEqual(
    expect.objectContaining({ ruleId, severity: 2 }),
  );
}

describe("domain import boundary", () => {
  it.each([
    ["a same-folder import", 'import { money } from "./money";'],
    [
      "a domain alias import",
      'import { money } from "@/domain/pricing/money";',
    ],
  ])("allows %s", async (_case, code) => {
    expect(await boundaryMessages(code, DOMAIN_FILE)).toEqual([]);
  });

  it.each([
    ["a framework import", NEXT_LINK_IMPORT],
    ["React", 'import { useState } from "react";'],
    ["a Supabase client", 'import { createClient } from "@supabase/supabase-js";'],
    ["a Node built-in", 'import fs from "node:fs";'],
    ["an app alias", 'import page from "@/app/page";'],
    ["a parent-directory import", 'import page from "../../app/page";'],
    [
      "a parent segment behind a same-folder prefix",
      'import page from "./../../app/page";',
    ],
    [
      "a parent segment behind the domain alias",
      'import page from "@/domain/../app/page";',
    ],
    [
      "a parent import that would stay inside the domain",
      'import { money } from "../pricing/money";',
    ],
    ["a type-only import", 'import type { Metadata } from "next";'],
    ["a named re-export", 'export { default } from "next/link";'],
    ["a star re-export", 'export * from "react";'],
  ])("rejects %s", async (_case, code) => {
    await expectRejected(code, DOMAIN_FILE, "no-restricted-imports");
  });

  // Indirect forms are rejected whatever they target, and so is JSX.
  it.each([
    ["a dynamic import", 'export const money = import("./money");', DOMAIN_FILE],
    ["a require call", 'const money = require("./money");', DOMAIN_FILE],
    [
      "an import-equals declaration",
      'import money = require("./money");',
      DOMAIN_FILE,
    ],
    [
      "an import type expression",
      'export type Money = import("./money").Money;',
      DOMAIN_FILE,
    ],
    ["a JSX element", "export const view = <div />;", DOMAIN_JSX_FILE],
    ["a JSX fragment", "export const view = <></>;", DOMAIN_JSX_FILE],
  ])("rejects %s", async (_case, code, filePath) => {
    await expectRejected(code, filePath, "no-restricted-syntax");
  });

  it("rejects a forbidden import in a nested directory", async () => {
    await expectRejected(
      NEXT_LINK_IMPORT,
      NESTED_DOMAIN_FILE,
      "no-restricted-imports",
    );
  });

  it("keeps the boundary when a comment disables ESLint", async () => {
    await expectRejected(
      `/* eslint-disable */\n${NEXT_LINK_IMPORT}`,
      DOMAIN_FILE,
      "no-restricted-imports",
    );
  });

  // Scope guard: the restriction applies to src/domain only.
  it("allows a framework import outside the domain", async () => {
    expect(await boundaryMessages(NEXT_LINK_IMPORT, APP_FILE)).toEqual([]);
  });
});
