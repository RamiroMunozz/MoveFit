---
name: iniciar-sesion
description: "Trigger: iniciar sesión, arrancamos, ponete al día, seguimos con MoveFit. Carga el contexto actual del proyecto e informa al usuario."
license: Apache-2.0
metadata:
  author: "RamiroMunozz"
  version: "1.0"
---

## Contrato de activación

Ejecutar al comienzo de una sesión de MoveFit, antes de cualquier otro trabajo en el proyecto.

## Reglas estrictas

- Solo lectura: sin ediciones, commits, cambios de rama, `git fetch` ni `git push`.
- Confiar en el repositorio por sobre la bitácora y la memoria cuando no coincidan, e informar la diferencia.
- No leer archivos `.env*`.
- No empezar la siguiente etapa hasta que el usuario confirme, salvo que su mensaje ya lo pida.

## Criterios de decisión

| Situación | Acción |
|-----------|--------|
| Cambios sin commitear | Listarlos, no tocarlos y preguntar de quién son si no está claro |
| Commits que faltan en `origin/desarrollo` | Decir cuántos, y que eso refleja el último estado remoto conocido |
| La rama actual no es `desarrollo` | Informarlo antes de proponer trabajo |
| Carpeta activa en `openspec/changes/` además de `archive/` | Leer su `tasks.md` y `apply-progress.md`; retomar allí |
| Falta la bitácora o es anterior a los últimos commits | Decirlo y reconstruir el panorama desde git y `openspec/` |

## Pasos de ejecución

1. Leer `docs/bitacora.md` completa.
2. Ejecutar `git status --short --branch`, `git log --oneline -10` y listar `openspec/changes/`.
3. Si Engram está disponible, llamar a `mem_context` para el proyecto `movefit` y abrir el último resumen de sesión. Si no, continuar sin él.
4. Comparar las fuentes y aplicar los criterios de decisión.
5. Leer especificaciones o código solo cuando el próximo paso los necesite.

## Contrato de salida

Responder en el idioma del usuario, en menos de 15 líneas:

- En qué punto está el proyecto.
- Qué se hizo por última vez.
- Trabajo sin guardar o sin subir, y cualquier diferencia encontrada.
- Qué falta todavía de parte del dueño de la tienda.
- El próximo paso recomendado, terminando con una pregunta para confirmarlo.

## Referencias

- `../../../docs/bitacora.md`: hoja de ruta, decisiones, pendientes y registro.
- `../../../README.md`: comandos y estructura.
