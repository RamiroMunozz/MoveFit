import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Se carga la configuración real del proyecto desde la raíz del repositorio.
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
  // Un fallo de análisis o configuración nunca debe parecer un veredicto.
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

describe("límite de importaciones del dominio", () => {
  it.each([
    ["una importación de la misma carpeta", 'import { money } from "./money";'],
    [
      "una importación con el alias del dominio",
      'import { money } from "@/domain/pricing/money";',
    ],
  ])("permite %s", async (_case, code) => {
    expect(await boundaryMessages(code, DOMAIN_FILE)).toEqual([]);
  });

  it.each([
    ["una importación del framework", NEXT_LINK_IMPORT],
    ["React", 'import { useState } from "react";'],
    ["un cliente de Supabase", 'import { createClient } from "@supabase/supabase-js";'],
    ["un módulo integrado de Node", 'import fs from "node:fs";'],
    ["un alias de la aplicación", 'import page from "@/app/page";'],
    ["una importación del directorio superior", 'import page from "../../app/page";'],
    [
      "un segmento superior tras un prefijo de la misma carpeta",
      'import page from "./../../app/page";',
    ],
    [
      "un segmento superior tras el alias del dominio",
      'import page from "@/domain/../app/page";',
    ],
    [
      "una importación superior que quedaría dentro del dominio",
      'import { money } from "../pricing/money";',
    ],
    ["una importación solo de tipos", 'import type { Metadata } from "next";'],
    ["una reexportación con nombre", 'export { default } from "next/link";'],
    ["una reexportación con asterisco", 'export * from "react";'],
  ])("rechaza %s", async (_case, code) => {
    await expectRejected(code, DOMAIN_FILE, "no-restricted-imports");
  });

  // Las formas indirectas se rechazan sea cual sea su destino, y también JSX.
  it.each([
    ["una importación dinámica", 'export const money = import("./money");', DOMAIN_FILE],
    ["una llamada a require", 'const money = require("./money");', DOMAIN_FILE],
    [
      "una declaración import-equals",
      'import money = require("./money");',
      DOMAIN_FILE,
    ],
    [
      "una expresión de tipo import",
      'export type Money = import("./money").Money;',
      DOMAIN_FILE,
    ],
    ["un elemento JSX", "export const view = <div />;", DOMAIN_JSX_FILE],
    ["un fragmento JSX", "export const view = <></>;", DOMAIN_JSX_FILE],
  ])("rechaza %s", async (_case, code, filePath) => {
    await expectRejected(code, filePath, "no-restricted-syntax");
  });

  it("rechaza una importación prohibida en un directorio anidado", async () => {
    await expectRejected(
      NEXT_LINK_IMPORT,
      NESTED_DOMAIN_FILE,
      "no-restricted-imports",
    );
  });

  it("mantiene el límite cuando un comentario desactiva ESLint", async () => {
    await expectRejected(
      `/* eslint-disable */\n${NEXT_LINK_IMPORT}`,
      DOMAIN_FILE,
      "no-restricted-imports",
    );
  });

  // Guarda de alcance: la restricción aplica solo a src/domain.
  it("permite importar el framework fuera del dominio", async () => {
    expect(await boundaryMessages(NEXT_LINK_IMPORT, APP_FILE)).toEqual([]);
  });
});
