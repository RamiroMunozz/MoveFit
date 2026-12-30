# Progreso de implementación: `panel-admin`

Modo: TDD estricto. Entrega: `exception-ok` (`size:exception`), commits directos en `desarrollo`, uno por unidad, a cargo del usuario.

## Estado

| Unidad | Tareas | Estado |
|---|---|---|
| U0a | 0.3, 0.4, 0.5, 0.6 | Completa; falta el commit del usuario (0.7) |
| U0b en adelante | 0.8 – 9.5 | Pendiente |

Tareas de [USER]: 0.1 hecha; 0.2 y 0.7 sin marcar.

## U0a: generación del entorno

### Archivos

- `scripts/pruebas/entorno.ts` (nuevo): genera `.pruebas/`, inicia y detiene el segundo entorno.
- `tests/scripts/entorno-pruebas.test.ts` (nuevo): 26 pruebas, sin Docker.
- `package.json`: `pruebas:iniciar` y `pruebas:detener`.
- `.gitignore`: `/.pruebas/`.
- `README.md`: comandos y apartado del entorno de pruebas.
- `openspec/changes/panel-admin/design.md`: resultado de la verificación del corte 0.

### Evidencia de TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 0.3 | N/A (comprobación en ejecución) | Ejecución | N/A | N/A | Verificado con los dos entornos | No aplica | No aplica |
| 0.4 | `tests/scripts/entorno-pruebas.test.ts` | Unitaria | N/A (nuevo) | Módulo inexistente | 26/26 | Varios casos de reemplazo y de generación | Sin cambios |
| 0.5 | mismo archivo | Unitaria y proceso | N/A (nuevo) | Módulo inexistente | 26/26 | Argumentos rechazados, códigos de salida, sin shell | Sin cambios |
| 0.6 | mismo archivo | Unitaria y ejecución | 298/299 antes de empezar | 1 fallo al exigir `--agent no` | 26/26 | Inicio y detención reales | `enPruebas` para los argumentos comunes |

### Evidencia de la unidad

| Evidencia | Resultado |
|---|---|
| Prueba focalizada | `npx vitest run tests/scripts/entorno-pruebas.test.ts`: 26/26 |
| Ejecución real | `pruebas:iniciar` sale 0 (también repetido), con desarrollo en ejecución; API en 55321 y base en 55322; marca presente en pruebas y ausente en desarrollo; `migration up` aplicó una migración nueva; `pruebas:detener` quitó solo contenedores y volúmenes de `MoveFit-pruebas`; argumento desconocido sale 1 |
| Datos de desarrollo | 56 productos antes y después; volúmenes intactos; servidor del puerto 3000 responde 200 |
| Reversión | `scripts/pruebas/`, la prueba, las dos entradas de `package.json`, la de `.gitignore` y el apartado del README |

`npm run test:db` y `npm run test:e2e` no se ejecutaron: la unidad no toca base ni pantallas, y los comandos existentes no cambiaron.

### Verificación

- `npm run lint`: salida 0.
- `npm run typecheck`: salida 0.
- `npm test`: 19 archivos, 325/325.
- `npm run build`: salida 0.
- Línea de base previa: 298/299; falló un caso de `tests/architecture` bajo carga, que aislado pasa 23/23 y pasó en la ejecución final.

### Desviaciones y decisiones

- `pruebas:detener` usa `--no-backup` (el diseño no lo fijaba).
- La salida normal de la CLI se descarta para no imprimir claves; se usa `--agent no` para conservar los errores.
- Líneas: unas 450 entre código, pruebas y configuración (estimadas 300); cubierto por `size:exception`.

### Notas para U0b

- `status --output-format json` devuelve claves planas en mayúsculas.
- La marca es `entorno_pruebas.marca`.
