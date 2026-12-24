# JSSP Visualizer

Un taller que sigue el horario de un solver de restricciones, o el que arma quien lo visita.

Una instancia de Job Shop tiene unos trabajos que pasan por unas máquinas, y cada máquina hace uno a la vez. La página abre con el plano del taller. Al entrar, el plano se levanta y las piezas se mueven entre las máquinas según el horario.

## Qué se puede hacer

- Ver el horario del solver y mover el tiempo sobre el diagrama.
- Arrastrar los trabajos para probar otro orden y compararlo con el del solver.
- Elegir el solver, la heurística, el valor y el límite de tiempo, y resolver.
- Subir una instancia `.dzn`. Se guarda en el navegador.
- Descargar el horario en CSV o JSON.

Hay dos problemas, con sus modelos en `modelos/`. Uno minimiza la tardanza ponderada y el otro minimiza el final con ventanas de mantenimiento. La página sabe cuál es por los nombres del archivo.

## Empezar

```bash
npm install
npm run dev
```

Necesita Node 20 o mayor y un archivo `.env.local`.

```bash
# El servicio que resuelve. Es https://github.com/Herreran903/jssp-backend
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000

# Con "true" no hace falta el servicio y las respuestas son inventadas.
USE_MOCKS=false
```

El taller también funciona sin el servicio. Los ejemplos traen su solución guardada, que sale de los modelos de `modelos/`.

## Pruebas

```bash
npm test
npm run lint
npx tsc --noEmit
```

Necesitan Node 22.18 o mayor, que ejecuta TypeScript sin compilarlo. Comprueban que los horarios respetan las reglas y que ningún orden de los trabajos mejora la solución guardada de los ejemplos.

## Dónde está cada cosa

| Carpeta | Qué tiene |
| --- | --- |
| `lib/workshop/` | La instancia, el horario, el plano, la cámara y el reloj. Sin React. |
| `components/workshop/` | La página, el diagrama y el cajetín con los ajustes. |
| `components/workshop/scene/` | El taller en three.js. |
| `lib/storage/` | Las instancias que guarda el navegador. |
| `app/api/solve-once/` | Pasa la petición al servicio. |

Para añadir un ejemplo, pon el `.dzn` en `public/instances/` y su solución en `lib/workshop/examples.ts`. Para añadir una máquina, dibújala en `scene/machines.tsx`.
