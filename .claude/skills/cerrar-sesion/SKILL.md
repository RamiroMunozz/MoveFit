---
name: cerrar-sesion
description: "Trigger: cerrar sesión, cerramos la sesión, terminamos por hoy. Actualiza la bitácora, la commitea y guarda el resumen de la sesión."
license: Apache-2.0
metadata:
  author: "RamiroMunozz"
  version: "1.0"
---

## Contrato de activación

Ejecutar cuando el usuario termina una sesión de MoveFit. Preguntar cómo cerrar una no es pedir que se ejecute.

## Reglas estrictas

- No hacer push; dar el comando al usuario.
- Commitear solo `docs/bitacora.md`. No agregar otros cambios al stage.
- Registrar solo lo que ocurrió. Señalar las verificaciones que fallaron o no se ejecutaron, y no marcar un punto sin evidencia.
- El repositorio puede ser público: nada de secretos, teléfonos, correos, datos de clientes ni rutas del equipo en la bitácora.
- Escribir la bitácora en español neutro. Usar un commit convencional sin atribución a IA.
- Conservar las entradas anteriores; corregir una solo si está mal.

## Criterios de decisión

| Situación | Acción |
|-----------|--------|
| Trabajo sin commitear además de la bitácora | Dejarlo, registrarlo como inconcluso y avisar al usuario |
| Un agente o comando sigue en ejecución | Informarlo y preguntar si se espera antes de cerrar |
| Ya existe una entrada de hoy | Ampliarla en lugar de agregar otra |
| Nada cambió en esta sesión | Omitir la edición de la bitácora y el commit |
| La rama actual no es `desarrollo` | No commitear; avisar al usuario |

## Pasos de ejecución

1. Ejecutar `git status --short --branch` y `git log --oneline origin/desarrollo..HEAD`, y luego repasar la sesión.
2. Actualizar `docs/bitacora.md`: fecha, estado actual, próximo paso, hoja de ruta, decisiones con sus razones, supuestos, pendientes y una entrada fechada al principio del registro.
3. Leer el diff y contrastarlo con las reglas estrictas.
4. Commitear con `git commit -m "docs: actualizar la bitácora" -- docs/bitacora.md`.
5. Si Engram está disponible, llamar a `mem_session_summary` para el proyecto `movefit`. Si falla, decirlo y continuar.

## Contrato de salida

Responder en el idioma del usuario, en menos de 12 líneas:

- Qué se logró y qué quedó inconcluso.
- El commit de la bitácora, o por qué no hay ninguno.
- Cantidad de commits sin subir y `git push origin desarrollo`, si los hay.
- El próximo paso y qué traer para hacerlo.
- `/exit` para salir, y `/iniciar-sesion` para la próxima vez.

## Referencias

- `../../../docs/bitacora.md`: el archivo a actualizar.
