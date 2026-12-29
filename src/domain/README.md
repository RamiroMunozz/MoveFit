# Dominio

Aquí viven las reglas de negocio. Hoy `catalog/` contiene las reglas del
catálogo: importes en centavos de ARS y su formato, invariantes de productos y
variantes, disponibilidad, precio de listado y selección de variantes. El carrito
y el mensaje de pedido por WhatsApp son trabajo futuro.
Esta carpeta se mantiene independiente del framework y de la infraestructura.

## Regla de importación

Un módulo de `src/domain`, incluidas sus subcarpetas, solo puede importar:

- `./...` (la misma carpeta o una inferior)
- `@/domain/...`

El especificador no debe contener `..`. Para llegar a una carpeta hermana, use el
alias: `@/domain/pricing/money`, no `../pricing/money`.

Todo lo demás se rechaza: paquetes de framework, interfaz e infraestructura,
módulos integrados de Node, otros alias de la aplicación, `import()`, `require`,
`import x = require()`, `import("...").Type` y JSX. La misma regla aplica a
`import type` y a las reexportaciones. Los comentarios `eslint-disable` no tienen
efecto en esta carpeta.

`npm run lint` revisa los archivos; `npm test` comprueba que la regla siga
funcionando. La regla está definida en `eslint.config.mjs`.

## Lo que la regla no detecta

La revisión debe detectar estos casos:

- Uso del framework o de E/S a través de globales (`fetch`, `process`, `window`),
  `eval` o tipos ambientales.
- Un cambio en el mapeo `@/*` de `tsconfig.json`, un enlace simbólico o una
  edición que debilite el bloque de lint.
- Infracciones cuando nadie ejecuta lint. `next build` no ejecuta lint y todavía
  no hay CI.

Si más adelante el dominio necesita una librería pura, agréguela a la lista de
permitidos en un cambio revisado.
