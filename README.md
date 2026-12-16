# Pixel Coffee

Ejercicio de prueba full stack: una tienda de láminas de café en pixel art, en ediciones limitadas y numeradas, con precios en pesos colombianos (COP). El objetivo es mostrar un backend con arquitectura hexagonal (puertos y adaptadores) y casos de uso estilo ROP, integrado directamente con una pasarela de pagos: el navegador tokeniza la tarjeta contra la pasarela, el backend cobra con ese token en el ambiente sandbox y cuida el stock en cada paso.

Cada obra es una edición limitada. Al aprobarse el pago, el comprador recibe una copia numerada (por ejemplo, la #4 de 10) y esa copia no se repite jamás.

Estado actual: el backend y el front están completos, con el flujo de compra de cinco pasos probado de punta a punta contra el sandbox de la pasarela. Está desplegado en AWS en https://d2c33jigtglnoe.cloudfront.net (ver [Despliegue](#despliegue)).

## Requisitos

- Node 24 (ver `.nvmrc`).
- pnpm 12.4.1.
- Podman o Docker. `scripts/compose.sh` usa `podman compose` si existe y, si no, `docker compose`.
- Llaves del sandbox de la pasarela (pública, privada, secreto de integridad y secreto de eventos).

## Cómo correrlo

```sh
pnpm install
cp .env.example .env
pnpm run db:up
pnpm run db:migrate
pnpm run db:seed
pnpm run media:build
pnpm run dev
```

1. Completa en `.env` la URL de la pasarela (`ACQUIRER_API_URL`) y sus cuatro llaves `ACQUIRER_*`, y genera `ORDER_TOKEN_SECRET` con `openssl rand -hex 32`. El archivo `.env` está ignorado por git.
2. `db:up` levanta PostgreSQL 17 en el puerto 5433 y crea los usuarios `pixel` (dueño del esquema) y `pixel_app` (solo lee y escribe datos).
3. `db:migrate` corre con el usuario `pixel`; `db:seed` carga las 28 obras de prueba de forma idempotente.
4. `media:build` convierte las cuadrículas de `media/source/` en las imágenes WebP de `media/products/`.
5. `dev` levanta la base, el backend y el front con recarga automática.

Con el backend corriendo:

- Tienda (front): `http://localhost:5173`
- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/api/docs`
- Imágenes: `http://localhost:3000/media/products/<archivo>`

Para comprobar que las llaves de la pasarela funcionan: `pnpm --filter backend gateway:check`.

### Si ya tenías el proyecto

- Corre `pnpm run db:migrate`: aplica la migración `NeutralPaymentGateway`.

## Variables de entorno

Todas viven en el `.env` de la raíz. `.env.example` trae los nombres con valores locales o vacíos; nunca se suben llaves reales.

| Variable                    | Obligatoria                   | Por defecto                          | Descripción                                                                                                                                                         |
| --------------------------- | ----------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                  | no                            | `development`                        | `development`, `test` o `production`.                                                                                                                               |
| `PORT`                      | no                            | `3000`                               | Puerto HTTP de la API.                                                                                                                                              |
| `DB_HOST`                   | no                            | `localhost`                          | Host de PostgreSQL.                                                                                                                                                 |
| `DB_PORT`                   | no                            | `5433`                               | Puerto de PostgreSQL.                                                                                                                                               |
| `DB_USER`                   | sí                            |                                      | Usuario de la app (`pixel_app` en local).                                                                                                                           |
| `DB_PASSWORD`               | sí                            |                                      | Contraseña del usuario de la app.                                                                                                                                   |
| `DB_NAME`                   | sí                            |                                      | Nombre de la base.                                                                                                                                                  |
| `DB_SSL`                    | no                            | `false`                              | Activa TLS hacia la base.                                                                                                                                           |
| `DB_SSL_CA_PATH`            | no                            | vacío                                | Ruta del certificado de la autoridad certificadora de la base.                                                                                                      |
| `DB_MIGRATION_USER`         | para `db:migrate` y `db:seed` |                                      | Usuario dueño del esquema, solo para migraciones y seed (`pixel` en local).                                                                                         |
| `DB_MIGRATION_PASSWORD`     | para `db:migrate` y `db:seed` |                                      | Contraseña del usuario de migraciones.                                                                                                                              |
| `PAYMENT_PROVIDER`          | no                            | `acquirer`                           | Pasarela activa. Hoy solo acepta `acquirer`, el adaptador de la pasarela de tarjetas. `loadConfig` lee y exige las variables `ACQUIRER_*` sea cual sea la pasarela. |
| `ACQUIRER_DISPLAY_NAME`     | no                            | `la pasarela de pago`                | Nombre de la pasarela que ve el comprador al aceptar sus términos.                                                                                                  |
| `ACQUIRER_API_URL`          | sí                            |                                      | URL base de la API de la pasarela (ambiente sandbox).                                                                                                               |
| `ACQUIRER_PUBLIC_KEY`       | sí                            |                                      | Llave pública del sandbox.                                                                                                                                          |
| `ACQUIRER_PRIVATE_KEY`      | sí                            |                                      | Llave privada del sandbox.                                                                                                                                          |
| `ACQUIRER_INTEGRITY_SECRET` | sí                            |                                      | Secreto para la firma de integridad de cada cobro.                                                                                                                  |
| `ACQUIRER_EVENTS_SECRET`    | sí                            |                                      | Secreto para verificar la firma de los webhooks.                                                                                                                    |
| `ORDER_TOKEN_SECRET`        | sí                            |                                      | Secreto de al menos 32 caracteres con el que se firma la credencial de cada pedido.                                                                                 |
| `MEDIA_BASE_URL`            | no                            | `/media`                             | Prefijo con el que la API arma las `imageUrl`.                                                                                                                      |
| `SERVE_MEDIA`               | no                            | `false` (`true` en `.env.example`)   | La API sirve `media/` en `/media`.                                                                                                                                  |
| `ORIGIN_VERIFY_SECRET`      | no                            | vacío                                | Si se define, toda request a `/api` debe traer el header `X-Origin-Verify` con ese valor; si no, responde 403.                                                      |
| `TRUST_PROXY`               | no                            | `false`                              | Confía en el primer proxy para la IP del cliente.                                                                                                                   |
| `RECONCILIATION_ENABLED`    | no                            | `true` (`false` con `NODE_ENV=test`) | Activa la tarea automática que concilia pagos pendientes.                                                                                                           |

Si falta una variable obligatoria o tiene un valor inválido, el backend no arranca y lista todos los problemas juntos.

El front lee el mismo `.env` de la raíz, pero Vite solo expone las variables con prefijo `VITE_`:

| Variable            | Obligatoria | Por defecto | Descripción                                                                          |
| ------------------- | ----------- | ----------- | ------------------------------------------------------------------------------------ |
| `VITE_API_BASE_URL` | no          | `/api/v1`   | Base de la API. En local, Vite redirige `/api` y `/media` a `http://localhost:3000`. |

Las llaves privadas y los secretos nunca llevan prefijo `VITE_` y no llegan al navegador.

## Arquitectura

El repositorio es un monorepo de pnpm y `backend/` es uno de sus paquetes: NestJS 11, TypeScript estricto, TypeORM y PostgreSQL. Sigue arquitectura hexagonal por módulos:

- `domain/`: funciones y tipos puros, sin NestJS ni TypeORM.
- `application/`: `ports/in` (lo que cada caso de uso ofrece), `ports/out` (lo que necesita: repositorios, unidad de trabajo, pasarela, reloj) y `use-cases/`. Cada caso de uso implementa su puerto de entrada y quien lo consume inyecta el token del puerto, nunca la clase.
- `infrastructure/`: adaptadores de los puertos de salida. En `checkout` son los repositorios de TypeORM y la unidad de trabajo transaccional, más la tarea programada de reconciliación. `infrastructure/acquirer/` es el único código que conoce a la pasarela. `PaymentGatewayRegistry` elige la pasarela activa según `PAYMENT_PROVIDER` y la que corresponde al `:provider` de cada webhook.
- `presentation/`: controladores delgados, `dto`, `mappers` y `pipes`. Traducen la request al puerto de entrada y el resultado a una respuesta.

La API de pagos es neutral: `GET /api/v1/payments/config` devuelve la pasarela activa y su configuración pública, y `POST /api/v1/webhooks/:provider` recibe los eventos de cualquier pasarela registrada.

Los casos de uso siguen Railway Oriented Programming: devuelven `Result<T, E>` propio, el primer error corta la cadena y no se lanzan excepciones por errores de negocio. Un solo presenter traduce cada error a su código HTTP con un cuerpo uniforme `{ "error": { "code", "message", "fields?" } }`.

```mermaid
flowchart LR
  subgraph presentacion[presentation]
    products[ProductsController]
    delivery[DeliveryController]
    payments[PaymentsController]
    transactions[TransactionsController]
    webhooks[WebhooksController]
  end
  subgraph aplicacion[application]
    portsIn[[ports/in]]
    useCases[use-cases]
    portsOut[[ports/out: repositorios, UnitOfWork, PaymentGatewayRegistry, Clock]]
  end
  subgraph dominio[domain]
    domain[Pricing, Copies, Cities, TransactionStatus, Masking]
  end
  subgraph infra[infrastructure]
    repos[Repositorios TypeORM y unidad de trabajo]
    registry[ConfiguredPaymentGatewayRegistry]
    acquirer[infrastructure/acquirer]
    job[ReconciliationJob]
  end
  db[(PostgreSQL)]
  acquirerApi((Pasarela de pagos, sandbox))

  products --> portsIn
  delivery --> portsIn
  payments --> portsIn
  transactions --> portsIn
  webhooks --> portsIn
  useCases -.implementa.-> portsIn
  useCases --> portsOut
  useCases --> domain
  repos -.implementa.-> portsOut
  registry -.implementa.-> portsOut
  registry --> acquirer
  job --> portsIn
  repos --> db
  acquirer --> acquirerApi
```

El código está en `backend/src/modules/` (`catalog`, `checkout`, `payments`), con `config/`, `database/` y `shared/` al lado. Los módulos de NestJS solo conectan cada puerto con su adaptador. Los imports usan los alias `@/` (`backend/src`) y `@test/` (`backend/test`). El reloj es un puerto (`Clock`): el backend nunca usa `now()` de la base para decidir nada.

## Modelo de datos

```mermaid
erDiagram
  customers ||--o{ transactions : realiza
  transactions ||--|{ transaction_items : incluye
  products ||--o{ transaction_items : "se compra en"
  transactions ||--|| deliveries : tiene
  transaction_items ||--o{ assigned_copies : asigna
  products ||--o{ assigned_copies : numera

  products {
    uuid id PK
    text slug UK
    text name
    text description
    text image_path
    bigint price_in_cents
    integer edition_size
    integer stock
    integer next_copy_number
    timestamptz created_at
    timestamptz updated_at
  }
  customers {
    uuid id PK
    citext email UK
    text full_name
    text phone
    timestamptz created_at
    timestamptz updated_at
  }
  transactions {
    uuid id PK
    text reference UK
    uuid idempotency_key UK
    uuid customer_id FK
    bigint subtotal_in_cents
    bigint base_fee_in_cents
    bigint delivery_fee_in_cents
    bigint total_in_cents
    char3 currency
    text status
    timestamptz reservation_expires_at
    char64 request_fingerprint
    boolean needs_review
    text gateway_transaction_id UK
    text payment_provider
    text status_message
    text card_brand
    char4 card_last4
    integer installments
    timestamptz created_at
    timestamptz updated_at
    timestamptz finalized_at
  }
  transaction_items {
    uuid id PK
    uuid transaction_id FK
    uuid product_id FK
    integer quantity
    bigint unit_price_in_cents
    bigint subtotal_in_cents
    timestamptz created_at
  }
  deliveries {
    uuid id PK
    uuid transaction_id FK
    text recipient_name
    text phone
    text city_code
    text address_line
    text address_detail
    bigint fee_in_cents
    text status
    text cancel_reason
    timestamptz created_at
    timestamptz updated_at
  }
  assigned_copies {
    uuid transaction_item_id FK
    uuid product_id PK, FK
    integer copy_number PK
  }
```

Notas del modelo:

- Los montos son enteros en centavos (`bigint` en Postgres, `number` en TypeScript). Moneda `COP`.
- `products.stock` son las copias disponibles: ni vendidas ni reservadas. La base lo protege con `CHECK (stock >= 0 AND stock <= edition_size)`.
- Una transacción tiene de 1 a 10 obras en `transaction_items`, una fila por obra (única por `(transaction_id, product_id)`), con 1 a 5 copias cada una. `transactions.subtotal_in_cents` es la suma de los ítems; la tarifa base y el envío se cobran una vez por pedido.
- `assigned_copies` se liga al ítem con `transaction_item_id` y tiene como llave primaria `(product_id, copy_number)`: la base impide que dos compradores reciban la misma copia.
- Las ciudades y sus tarifas de envío son una constante del dominio, no una tabla.
- La referencia (`PC-000001-3F9A1C`) une una secuencia de Postgres con un sufijo aleatorio de 6 caracteres hexadecimales en mayúscula; el sufijo existe porque el comercio compartido de la pasarela rechaza referencias reutilizadas y una base nueva reiniciaría la secuencia en `PC-000001`.

## Flujo de reserva y estados

Al crear una transacción se bloquean las obras en orden de `id` y se reserva el stock de todas durante 15 minutos, todo o nada: si una obra no alcanza, no se reserva ninguna, no se cobra nada y la respuesta es 409 `OUT_OF_STOCK` con cada obra que no alcanza (`productId`, `requested` y `available`). Si la que se queda sin stock es una repetición con la misma `Idempotency-Key` que llegó mientras la original apartaba las copias, recibe la transacción de la original (o 422 `IDEMPOTENCY_CONFLICT` si la compra es otra), no el 409. Después se cobra en la pasarela, fuera de la transacción de base de datos.

```mermaid
stateDiagram-v2
  [*] --> PENDING: crear transacción, reserva el stock
  PENDING --> APPROVED: La pasarela aprueba, asigna copias
  PENDING --> DECLINED: La pasarela rechaza, libera el stock
  PENDING --> VOIDED: La pasarela anula, libera el stock
  PENDING --> ERROR: error del cobro o monto distinto, libera el stock
  PENDING --> EXPIRED: pasan 15 minutos, libera el stock
  EXPIRED --> APPROVED: el webhook de la pasarela informa la aprobación tarde
```

Toda transición es un `UPDATE` condicional sobre el estado actual (`APPROVED` acepta `PENDING` y `EXPIRED`; los demás solo `PENDING`). Procesar dos veces el mismo resultado, sea por consulta, webhook o tarea automática, no repite efectos.

La transacción se confirma por tres caminos que terminan en el mismo caso de uso. El paso de `EXPIRED` a `APPROVED` solo lo aplica el webhook de la pasarela; la consulta del `GET` y la tarea automática solo miran transacciones `PENDING`:

1. `GET /transactions/:id`: si sigue `PENDING`, el backend le pregunta a la pasarela que la cobró antes de responder.
2. La tarea automática, cada minuto.
3. El webhook `POST /webhooks/:provider` (la pasarela llama a `/webhooks/acquirer`).

## Endpoints

Todas las rutas llevan el prefijo `/api/v1`. La documentación interactiva (Swagger) es pública en [`https://d2c33jigtglnoe.cloudfront.net/api/docs`](https://d2c33jigtglnoe.cloudfront.net/api/docs), en local en [`/api/docs`](http://localhost:3000/api/docs), y la colección de Postman en [`docs/postman/pixel-coffee.postman_collection.json`](docs/postman/pixel-coffee.postman_collection.json), con el entorno [`docs/postman/pixel-coffee.local.postman_environment.json`](docs/postman/pixel-coffee.local.postman_environment.json).

| Método | Ruta                                 | Uso                                                                                                                                                |
| ------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/health`                     | Salud de la app y de la base.                                                                                                                      |
| GET    | `/api/v1/products`                   | Catálogo con stock e `imageUrl`. Acepta `q`, `availability` (`available`, `low`) y `maxPriceInCents`.                                              |
| GET    | `/api/v1/products/:slug`             | Detalle de una obra.                                                                                                                               |
| GET    | `/api/v1/delivery/cities`            | Ciudades con su tarifa de envío y la tarifa base.                                                                                                  |
| GET    | `/api/v1/payments/acceptance-tokens` | Tokens y enlaces de aceptación de la pasarela.                                                                                                     |
| GET    | `/api/v1/payments/config`            | Pasarela activa (`provider`, `displayName`) y su configuración pública `client`.                                                                   |
| POST   | `/api/v1/transactions/quote`         | Calcula subtotal, tarifa base, envío y total, sin crear nada.                                                                                      |
| POST   | `/api/v1/transactions`               | Reserva el stock, crea la transacción y cobra. Exige `Idempotency-Key` (uuid v4). Devuelve además `accessToken`, la credencial del pedido.         |
| GET    | `/api/v1/transactions/:id`           | Estado, entrega, copias asignadas, cliente enmascarado y `gatewayTransactionId`. Exige `Authorization: Bearer <accessToken>`; sin él responde 404. |
| POST   | `/api/v1/webhooks/:provider`         | Eventos de la pasarela, con firma verificada. Una pasarela desconocida da 404.                                                                     |

Reglas de negocio: de 1 a 10 obras distintas por compra (`items: [{ productId, quantity }]`, sin repetir obra), de 1 a 5 copias por obra, cuotas de 1 a 36, tarifa base de $3.000 y envío de $8.000 a Bogotá o $14.000 a las otras nueve ciudades de la lista. El total siempre lo calcula el backend.

Los tokens de aceptación de la pasarela son de un solo uso. La API no los guarda en caché: cada llamada a `GET /api/v1/payments/acceptance-tokens` pide tokens nuevos a la pasarela, y el cliente debe pedir unos nuevos en cada intento de compra. Reintentar con el mismo `Idempotency-Key` debe reenviar la misma compra y devuelve la transacción existente sin cobrar de nuevo; los tokens de aceptación del reintento pueden ser nuevos y no entran en la comparación.

En Postman, ejecuta en orden `Products`, `Acceptance tokens`, `Quote`, `Create transaction` y `Get transaction`. Los tests de `Acceptance tokens` guardan `acceptanceToken` y `personalAuthToken` en variables de la colección, y `Create transaction` los usa. `Create transaction` guarda a su vez `transactionId` y `accessToken`, que `Get transaction` envía como `Bearer`. La variable de entorno `cardToken` viene vacía: pégala con un token `tok_...` generado contra el sandbox de la pasarela. El `Idempotency-Key` se genera solo en un script de pre-request. `Payment config` devuelve la pasarela activa y su configuración pública; con este adaptador, `client` trae `publicKey`, `apiUrl` y la llave PEM `encryptionKey` con la que el navegador cifra la tarjeta. No hace falta para comprar desde Postman.

Seguridad en el borde: `helmet`, validación con `class-validator` (`whitelist` y `forbidNonWhitelisted`), cuerpo limitado a 16 kb, límite de peticiones por minuto (10 al crear transacciones, 30 al cotizar, 60 en el webhook, 20 al pedir tokens de aceptación y 20 al pedir la configuración de pago), logs sin datos de tarjeta y con el correo enmascarado. La tarjeta nunca pasa por este backend: solo recibe el token.

## Tests y cobertura

```sh
pnpm test
pnpm run test:cov
pnpm run verify
pnpm --filter backend test -- --testPathPatterns <patrón>
```

- Los tests del backend viven en `backend/test/{unit,integration,e2e,support,fakes}`.
- `pnpm test`: pruebas de los scripts y de `media/`, y las tres suites del backend (unitarias, integración y e2e). Las de integración y e2e usan la base `pixel_coffee_test`, que crea `db:up`.
- `pnpm run test:cov`: las tres suites en serie con cobertura combinada. Falla si las líneas o las funciones bajan de 80 % o las ramas de 75 %.
- `pnpm run lint`: Biome (formato, reglas y orden de imports) en todo el repositorio, y `tsc --noEmit` para los tipos del backend y de `media/`.
- `pnpm run format`: aplica el formato de Biome y los arreglos seguros.
- `pnpm run check:structure`: falla si hay tests dentro de `src`, imports relativos con `../` o hacia subcarpetas, más de una clase exportada por archivo, un `switch`, imports de `@test/` o `@tests/` desde `src`, un `*.use-case.ts` fuera de `application/use-cases/` o que no implemente un puerto, y casos de uso inyectados por su clase en vez de por su puerto, en `backend/src` y `frontend/src`.
- `pnpm run check:build`: compila el backend y falla si falta `backend/dist/main.js` o si algún `.js` de `dist` conserva un alias `@/` o `@test/` sin resolver. No carga la app ni necesita `.env` ni base.
- `pnpm run verify`: lint, chequeo de comentarios, chequeo de estructura, chequeo del build, tests, cobertura y `pnpm audit --audit-level high`.
- Para correr solo algunos archivos: `pnpm --filter backend test -- --testPathPatterns checkout`.

Resultados de la última corrida:

| Medida     | Resultado | Umbral     |
| ---------- | --------- | ---------- |
| Líneas     | 97,64 %   | 80 %       |
| Funciones  | 96,56 %   | 80 %       |
| Ramas      | 92,95 %   | 75 %       |
| Sentencias | 97,23 %   | sin umbral |

| Suite                    | Archivos | Tests |
| ------------------------ | -------- | ----- |
| Unitarias                | 47       | 331   |
| Integración (PostgreSQL) | 12       | 65    |
| e2e (Supertest)          | 9        | 116   |
| Total                    | 68       | 512   |

La cobertura mide `backend/src` sin los archivos de test ni `main.ts`.

Auditoría: `pnpm audit --audit-level high` termina sin vulnerabilidades altas ni críticas. Reporta 5 de severidad moderada en dependencias transitivas de herramientas de desarrollo (`glob` y `minimatch`, a través de `@nestjs/cli`, `typeorm` y `ts-jest`). Los avisos piden `glob >= 14.0.6` y `minimatch >= 11.0.8`, versiones que esas herramientas todavía fijan por debajo. No se silencian: se revisan en cada `verify` y se actualizan cuando las herramientas suban esas dependencias.

### Prueba real contra el sandbox

Con el backend corriendo y las llaves de la pasarela en `.env`:

```sh
pnpm --filter backend sandbox:e2e
```

El script tokeniza la tarjeta `4242424242424242` en la pasarela, elige en el catálogo la primera obra con al menos 2 unidades de stock (si no hay ninguna, falla con un mensaje claro), compra una copia a Bogotá y espera hasta 60 s a que quede `APPROVED` con una copia asignada y una unidad menos de stock. Luego repite con `4111111111111111` y espera `DECLINED` con el stock restablecido. Imprime solo estados, referencias y números, nunca llaves ni tokens, y termina con código 1 si falla una expectativa. La URL de la API sale de `SANDBOX_API_URL` (por defecto `http://localhost:3000/api/v1`). Si una transacción termina en `ERROR`, el detalle del adaptador queda en el log del servidor de la API.

## Front

El front vive en `frontend/` y es el segundo paquete del monorepo. Es una SPA con Vue 3 y Vite, Vuex por módulos, Vue Router, Tailwind 4 y componentes de shadcn-vue (reka-ui). Las fuentes (Silkscreen para títulos, precios y botones; Inter para el texto) las sirve el propio sitio con `@fontsource`. Está pensado primero para el celular (mínimo 375×667 sin desbordes) y pasa a dos columnas desde 768 px.

La portada (`/`) abre con un hero de café en píxeles, una franja de "¡Últimas copias!" con las obras que tienen de 1 a 3 copias, unos filtros y la colección. El encabezado lleva un letrero con promociones y un buscador (en el celular, un botón que abre una barra propia). La búsqueda ignora mayúsculas y acentos, mira solo el nombre de la obra y se refleja en la URL, por ejemplo `/?q=tinto&availability=low&maxPriceInCents=7000000`: al escribir espera 300 ms, con Enter busca al instante, y recargar o compartir el enlace conserva la búsqueda. Los filtros son «Todas», «Disponibles», «Últimas copias» y «Hasta $70.000»: «Disponibles» y «Últimas copias» se excluyen entre sí, «Hasta $70.000» se combina con cualquiera de las dos y «Todas» quita esos filtros sin borrar el texto buscado. Una URL con valores inválidos nunca rompe la portada: esos valores se ignoran. Mientras hay un texto buscado se ocultan el hero y la franja para dejar los resultados bajo el encabezado, y si no hay coincidencias aparece «Limpiar búsqueda».

Al abrir una obra desde la colección, su imagen viaja hasta la ficha y crece hasta ocupar su lugar; al volver regresa a su card. «‹ Colección» vuelve a la colección como estaba (con sus filtros y su scroll) si se llegó desde ahí. Sin animación con «reducir movimiento» o en navegadores sin View Transitions.

El flujo de compra va del carrito a la página de pago. En cada obra se agregan copias al carrito, un panel lateral con cada obra, su cantidad, el subtotal y "Continuar". `/pago` reúne la compra en un acordeón de tres pasos: Entrega, Tarjeta y Revisar y pagar, con el resumen del pedido y el total que calcula el backend. Al pagar se abre la pantalla del pedido con su estado final, y "Volver a la tienda" regresa con el stock actualizado. El front nunca calcula totales: muestra lo que devuelve `POST /transactions/quote`.

### Estructura

```
frontend/
├── tests/
│   ├── unit/            Vitest: dominio, servicios, store, componentes y vistas
│   ├── support/         Fábricas, fakes y ayudantes de test
│   └── e2e/             Prueba de punta a punta con Playwright
├── playwright.config.ts
└── src/
    ├── components/      cart, catalog, checkout, layout, order, pay y ui (shadcn-vue)
    ├── domain/          Reglas puras: dinero, tarjeta, entrega, stock, pedido
    ├── services/        Cliente de la API y tokenizador de tarjeta por pasarela
    ├── store/           Vuex: módulos, persistencia y recuperación al recargar
    ├── views/           Colección, obra, pago, pedido y 404
    ├── router.ts
    ├── boot.ts          Arma el cliente, el store y el router y monta la app
    └── main.ts          Solo importa los estilos y llama a boot
```

### Estado (Vuex, estilo Flux)

Los componentes solo leen getters y despachan acciones; las mutaciones son la única forma de cambiar el estado. Los módulos son:

- `catalog`: obras, detalle de una obra y opciones de entrega (ciudades y tarifas).
- `cart`: las obras del carrito y sus cantidades. Solo guarda `productId` y cantidad; precio, nombre, imagen y stock salen del catálogo.
- `checkout`: el paso abierto de `/pago`, los pasos completados, los datos de entrega, la casilla de términos, la marca, los últimos cuatro dígitos y las cuotas de la tarjeta, y la cotización.
- `checkout/card`: número, titular, vencimiento y CVC. Solo vive en memoria y es un submódulo aparte para poder excluirlo de la persistencia.
- `payment`: tokenización de la tarjeta, tokens de aceptación, `Idempotency-Key`, creación de la transacción y consulta de estado.
- `ui`: si el carrito lateral está abierto y el aviso pendiente que se muestra al volver a la tienda.

Cada módulo vive en su propia carpeta bajo `store/modules/`, con `state.ts`, `mutations.ts`, `actions.ts` e `index.ts` (y `getters.ts` cuando el módulo tiene getters), más los ayudantes de ese módulo.

`useAppStore()` devuelve un store tipado: los getters, `commit` y `dispatch` se verifican por nombre y por payload, y cada módulo declara su contrato junto a su implementación.

### Persistencia

El carrito y el pago se guardan en `localStorage` con claves separadas, cada una con su `version`.

- Carrito, en `pixel-coffee:cart:v1`: solo `productId` y cantidad de cada obra. Vence a los 7 días sin cambios.
- Pago, en `pixel-coffee:flow:v2` con `savedAt`: el paso abierto, los pasos completados, los datos de entrega, la casilla de términos, la marca, los últimos cuatro dígitos y las cuotas de la tarjeta, la cotización, el token de la tarjeta, la `Idempotency-Key`, si el pago ya se envió (`payAttempted`) y el id, la referencia y el estado de la transacción. Se escribe solo cuando cambia el flujo de pago (los módulos `checkout` y `payment`), no al navegar el catálogo ni al abrir el carrito.
- Nunca se guarda: número, CVC, vencimiento ni titular de la tarjeta, ni los tokens de aceptación. Lo guardado se arma con una lista blanca de campos.
- Credenciales de pedidos, en `pixel-coffee:orders:v1`: el `accessToken` de los últimos 20 pedidos hechos en este navegador, por id. El cliente de la API lo guarda al crear la transacción y lo envía al consultarla; no pasa por el store. Un pedido hecho en otro navegador responde «No encontramos ese pedido».
- El pago dura 30 minutos. Vencido, solo se conserva lo que resuelve un pago sin respuesta: el id y el estado de una transacción que todavía no llegó a un estado final y, si hay un `payAttempted`, la `Idempotency-Key`, el token, los datos visibles de la tarjeta y la entrega, para reenviar la misma compra. Lo demás se descarta y `/pago` empieza otra vez en Entrega. Si está corrupto o su forma no es válida, se descarta entero. La clave vieja `pixel-coffee:v1` se borra al arrancar. Si `localStorage` no se puede usar (por ejemplo en Safari privado), la app funciona igual, solo que sin recuperación.
- Las pestañas abiertas comparten solo el carrito. Con el evento `storage`, cada pestaña toma el carrito que otra guardó, sin volver a escribirlo, salvo mientras tiene un pago sin respuesta, para reenviar la misma compra. El pago no se comparte: una pestaña nunca toma el pago de otra mientras está abierta. Como `pixel-coffee:flow:v2` se escribe solo con las mutaciones de `checkout` y `payment` (nunca con las del formulario de la tarjeta), navegar el catálogo o abrir el carrito en una pestaña no pisa el pago que otra guardó.
- Cuando la transacción llega a un estado final (`APPROVED`, `DECLINED`, `VOIDED`, `ERROR` o `EXPIRED`), se borran el token de la tarjeta, la `Idempotency-Key`, la marca y los últimos cuatro dígitos de la tarjeta y la cotización, y la casilla de términos queda desmarcada, porque cada compra pide aceptar de nuevo. Se conservan el id, el estado y el detalle de la transacción, para que la página del pedido, el aviso de "Volver a la tienda" y "Intentar con otra tarjeta" sigan funcionando, y también la entrega. Con una aprobada el carrito se vacía; con un rechazo, una anulación, un error o un vencimiento queda igual para reintentar. Así, si el comprador sale del pedido por el logo o con el botón Atrás, la siguiente compra pide una tarjeta nueva y una llave nueva. Esto solo pasa con la transacción en curso: abrir un pedido viejo no toca la compra que va en `/pago`.
- "Volver a la tienda" en el pedido en curso borra todo lo demás: el paso, los pasos completados, la transacción y el formulario de la tarjeta. Solo queda el borrador de entrega, con la casilla de términos desmarcada.

### Recuperación al recargar

Antes del primer render, `boot.ts` calcula el destino con `bootTarget` (`store/resume/`) y solo lo aplica cuando la app arranca en la colección (`/`). Una recarga ya cae en la URL correcta (`/pago` restaura sus pasos y `/pedidos/:id` consulta el pedido), y un enlace escrito a mano o una pestaña nueva en otra URL no se desvían. Desde `/`, si hay una transacción que todavía no llegó a un estado final, vuelve a `/pedidos/:id` y retoma la consulta de estado; nunca vuelve a un pedido final. Si hay un pago sin respuesta (`payAttempted`), vuelve a `/pago`. Mientras haya un pedido en curso, `/pago` lleva a ese pedido.

Justo antes de `POST /transactions` se guarda `payAttempted`. Se borra con la transacción o con un error que la API decide antes de que pueda existir una transacción con esa llave: `VALIDATION_ERROR`, `NOT_FOUND` y `OUT_OF_STOCK`. Se mantiene ante cualquier otra respuesta, porque no prueba si el cobro llegó: un error de red, un 5xx, `IDEMPOTENCY_CONFLICT` (ya hay una transacción con esa llave), `RATE_LIMITED` (el límite de peticiones responde antes de llegar a la compra) o un 4xx sin el formato de error de la API, como el de un proxy. Mientras se mantiene, no se puede cambiar de tarjeta, editar la entrega o el carrito ni generar una llave nueva, y `/pago` muestra solo "Estamos confirmando tu pago anterior": reenvía la compra con la misma `Idempotency-Key`, tokens de aceptación nuevos y los datos guardados, sin volver a cotizar, cada 3 s y hasta 10 veces (un `RATE_LIMITED` cuenta como sin respuesta y se reintenta igual), y el backend devuelve la misma transacción sin cobrar dos veces. Con la respuesta, la página pasa a `/pedidos/:id`. Así el comprador ve su pedido aunque el pago en curso haya apartado las últimas copias y una cotización nueva ya no alcance. Un error que borra `payAttempted` se maneja igual que al pagar y vuelve a los pasos; si tras los intentos no hay respuesta, se conservan `payAttempted` y la llave, y aparece "Volver a intentar".

La consulta del estado del pedido pregunta cada 2 s y se rinde a los 60 s de reloj (con un tope de 30 intentos como respaldo) con "Seguimos confirmando". Cada petición a la API se corta a los 15 s y cuenta como error de red. Un pedido que la API no encuentra (404) muestra "No encontramos ese pedido" con un solo botón para volver a la colección, sin reintentos, y si era el pedido guardado, lo olvida para que `/` no vuelva a llevar a él.

### Tokenización de la tarjeta

Los datos de la tarjeta nunca pasan por el backend. El navegador pide a nuestra API la configuración pública de la pasarela activa (`GET /api/v1/payments/config`: `provider`, `displayName` y `client` con `publicKey`, `apiUrl` y `encryptionKey`, porque el endpoint de llaves de la pasarela no permite CORS) y la guarda en memoria una hora cuando llega bien (como el caché del backend); si falla no se guarda, y la tienda se monta sin esperarla. Un `CardTokenizer` elegido por `provider` cifra la tarjeta como JWE (RSA-OAEP-256 con A256GCM, con `jose`) y la envía directo a la pasarela; con este adaptador, `POST /tokens/cards`. La pasarela responde un token (`tok_...`) y ese token es lo único que viaja después a nuestra API. Para sumar una pasarela se agrega su adaptador en `src/services/payments/` y una línea en `card-tokenizer.factories.map.ts`.

Se aceptan tarjetas de crédito Visa, Mastercard y American Express, como la pasarela; no se aceptan tarjetas virtuales, y el formulario lo dice desde el inicio. La marca sale del prefijo: American Express empieza por 34 o 37, tiene 15 dígitos agrupados 4-6-5 y un CVC de 4; Visa y Mastercard tienen 16 dígitos y un CVC de 3. Mientras se valida la tarjeta, todo el formulario queda bloqueado.

El pedido (`/pedidos/:id`) conserva el marco de `/pago`: la misma cabecera y la misma grilla, con el estado a la izquierda y «Tu pedido» a la derecha (debajo en el celular). Al llegar desde el pago, el cambio se hace con un fundido de la View Transitions API; sin soporte o con «reducir movimiento» es instantáneo. Un pedido aprobado muestra un check en pixel, las copias numeradas y la entrega estimada: de 2 a 3 días hábiles en Bogotá y de 4 a 6 en las demás ciudades.

### Cómo correrlo

```sh
pnpm run dev
```

Abre `http://localhost:5173`. Necesita el backend y la base arriba, que `pnpm run dev` levanta junto con el front.

### Tests y cobertura del front

```sh
pnpm --filter frontend test
pnpm --filter frontend test:cov
```

Son 979 tests en 122 archivos, con Vitest y Vue Test Utils (el dominio y los servicios corren en Node; el resto en jsdom). La cobertura mide `frontend/src` sin los componentes generados de `src/components/ui`, `main.ts` (la lógica de arranque está en `boot.ts`, que sí cuenta), los tests ni los ayudantes de test.

| Medida     | Resultado | Umbral     |
| ---------- | --------- | ---------- |
| Líneas     | 99,39 %   | 80 %       |
| Funciones  | 99,07 %   | 80 %       |
| Ramas      | 95,98 %   | 75 %       |
| Sentencias | 99,09 %   | sin umbral |

### E2E con Playwright

La prueba de punta a punta compra de verdad contra el sandbox de la pasarela, así que necesita las llaves reales en el `.env` y el stack corriendo. Una sola vez, instala el navegador:

```sh
pnpm --filter frontend exec playwright install chromium
```

Luego, con `pnpm run dev` corriendo en otra terminal:

```sh
pnpm --filter frontend test:e2e
```

Corre en dos proyectos, `iphone-se` (375×667) y `desktop` (1280×800), con un solo worker porque ambos compran de la misma base. Las pruebas de desbordes solo corren en `iphone-se`. Son cuatro archivos:

- `cart.e2e.ts`: agregar una obra desde su página, abrir el carrito lateral y seguir a `/pago`; un carrito guardado con más copias que el stock, que `/pago` baja y avisa (se salta si ninguna obra tiene entre 1 y 4 copias); y que el carrito abierto no se desborde en el iPhone SE.
- `home.e2e.ts`: la búsqueda del encabezado sin acentos, que sigue ahí tras recargar; el estado vacío y «Limpiar búsqueda»; los filtros por chips y su reflejo en la URL; la franja de últimas copias solo con las obras de 1 a 3 copias; y que la portada con la búsqueda abierta no se desborde en el iPhone SE ni deje el botón de cerrar bajo el carrito, ni siquiera con el estado vacío de una búsqueda de 60 letras sin espacios. No compra nada ni usa stock.
- `obra-transition.e2e.ts`: que la imagen de la card viaja hasta la obra y regresa a su card (con el enlace «‹ Colección» y con el botón atrás del navegador) y que el scroll vuelve a donde estaba; que los filtros sobreviven al volver; que con «reducir movimiento» no se anima nada; y que una obra abierta directamente enlaza a la colección. No compra nada ni usa stock.
- `pay.e2e.ts`: la compra aprobada de dos obras (dos copias de una y una de la otra), con las copias numeradas en el pedido, el stock descontado y la tarjeta nunca guardada en `localStorage`, revisado antes y después de pagar; el rechazo con la tarjeta `4111 1111 1111 1111`, que ofrece otra tarjeta y conserva la entrega; la recarga durante el pago (con la tarjeta rechazada); la recarga en "Revisar y pagar", que vuelve a ese paso sin pedir la tarjeta ni cobrar; y que los tres pasos de `/pago` no se desborden en el iPhone SE.

Cada prueba lee `GET /api/v1/products` al empezar y usa las obras con más stock en ese momento. Solo la compra aprobada consume stock (`home.e2e.ts` no consume nada): 3 copias por proyecto (2 de la obra con más stock y 1 de la siguiente), así que cada corrida completa gasta 6. Los rechazos devuelven las copias reservadas y las demás pruebas no pagan. `db:seed` no restablece el stock (inserta con `ON CONFLICT DO NOTHING`), así que, cuando no alcanza, las pruebas fallan de entrada con un mensaje que pide reiniciar la base local:

```sh
pnpm run db:reset
```

`db:reset` corre `scripts/compose.sh down -v` (borra el contenedor y el volumen de PostgreSQL, con todos los datos locales, incluida la base de pruebas), y luego `db:up`, `db:migrate` y `db:seed`.

## Decisiones

- **Copia numerada:** el "producto asignado" es una copia concreta de la edición. Al aprobarse el pago se asignan las siguientes copias libres en orden desde `products.next_copy_number` (con tres vendidas de diez, una compra de dos recibe la #4 y la #5). La llave primaria `(product_id, copy_number)` garantiza que ninguna se repita.
- **Reserva de 15 minutos:** como un boleto de cine, el stock queda apartado mientras se paga. Si el pago no se completa, la reserva vence y la copia vuelve a estar disponible. Una transacción `EXPIRED` todavía puede pasar a `APPROVED` si la pasarela aprueba tarde, y solo el webhook aplica ese paso.
- **Tokens de aceptación de un solo uso:** La pasarela rechaza con 422 un `acceptance_token` ya usado, así que el backend no los cachea y el cliente pide unos nuevos antes de cada intento de compra.
- **`Idempotency-Key`:** `POST /transactions` exige un uuid v4 en este header. Repetir la misma clave con la misma compra devuelve la misma transacción sin reservar ni cobrar de nuevo. La misma clave con otra compra (se compara un sha256 del cuerpo sin los tokens de aceptación, `request_fingerprint`) responde 422. Los tokens son de un solo uso y cambian en cada intento, por eso no cuentan.
- **Comercio compartido y webhook:** las llaves del sandbox son de un comercio que usan muchas personas, y su URL de eventos se configura en el panel de la pasarela, así que no se puede apuntar a este servidor. El endpoint `/webhooks/acquirer` está implementado y probado: verifica la firma (`signature.checksum` contra `ACQUIRER_EVENTS_SECRET`) y, además, confirma el estado consultando a la pasarela por el id firmado, en lugar de fiarse solo del cuerpo del evento. Una firma inválida responde 401.
- **Reconciliador:** una tarea programada cada minuto toma las transacciones `PENDING` de más de 30 s y consulta primero a la pasarela por cada una (por id, o por referencia si no hay id). Si la pasarela devuelve un estado final, la cierra con el mismo caso de uso de cierre. Si la pasarela no tiene la transacción o sigue `PENDING` y la reserva ya venció, la expira. Si la pasarela responde con error, salta esa orden y la reintenta el minuto siguiente; la transacción sigue `PENDING` y no se marca como fallida, porque la pasarela pudo haberla creado. Un guard evita que dos corridas se solapen. No hay reintento automático del cobro, para no arriesgar un doble cobro.
- **Aprobado sin stock:** si una transacción `EXPIRED` se aprueba tarde y entretanto la edición se agotó, el pago ya está hecho. La transacción queda `APPROVED` con `needs_review = true`, la entrega queda `CANCELLED` con el motivo `OUT_OF_STOCK_AFTER_PAYMENT` y no se asigna ninguna copia. Es un caso extremo que requiere intervención manual (contactar al comprador).
- **Monto confirmado:** antes de aprobar, el backend compara el monto y la moneda que informa la pasarela con el total guardado de la transacción. Si no coinciden no se asigna ninguna copia: la transacción termina en `ERROR` con `needs_review = true` y el motivo `AMOUNT_MISMATCH`, y el stock se libera. Si ya estaba `EXPIRED`, se queda así y solo se marca para revisión.
- **Credencial del pedido:** no hay cuentas, así que cada pedido tiene su propia credencial: un HMAC-SHA256 del id con `ORDER_TOKEN_SECRET`. `POST /transactions` la devuelve (también al repetir la compra con la misma `Idempotency-Key`) y `GET /transactions/:id` la exige. Sin ella, o con la de otro pedido, responde 404 y no consulta a la pasarela. No se guarda en la base: se recalcula.
- **Datos del cliente:** una compra con un correo que ya existe no cambia el nombre ni el teléfono guardados de ese cliente. Cada pedido muestra el nombre que se dio con su entrega.
- **Usuarios de base de datos:** la app se conecta como `pixel_app`, que no es dueño del esquema; migraciones y seed corren como `pixel`.
- **Cabecera de origen:** con `ORIGIN_VERIFY_SECRET` definido, la API rechaza con 403 lo que no traiga `X-Origin-Verify`. Está pensado para el tramo CloudFront a servidor en el despliegue.

## Despliegue

Todo vive en una cuenta personal de AWS, en `us-east-1`. Los scripts de `deploy/` se detienen si la cuenta no es la de `deploy/config.sh`.

```
CloudFront ─┬─ /api/*   → EC2 t4g.micro (Caddy con TLS en el 443 solo para CloudFront → API en Docker) → RDS Postgres privada
            ├─ /media/* → S3 con las obras
            └─ /*       → S3 con el front (rutas de la SPA a index.html)
```

- **Secretos:** en SSM Parameter Store, bajo `/pixel-coffee/*`. Las llaves de la pasarela y las contraseñas son SecureString. La EC2 arma su archivo de entorno desde ahí en cada despliegue. La contraseña del usuario de migraciones solo llega a los contenedores efímeros que crean el rol, migran y siembran; el contenedor de la API arranca sin `DB_MIGRATION_*`.
- **Sin SSH:** la EC2 no tiene el puerto 22 abierto. Un timer de systemd revisa cada 15 s el parámetro `/pixel-coffee/deploy/image`. Si cambió, crea el rol `pixel_app`, corre migraciones y seed, reemplaza el contenedor, comprueba `/api/v1/health` y deja el resultado en `/pixel-coffee/deploy/status` y `/deploy/log`. Es por pull porque el plan Free de AWS no permite SSM Run Command.
- **CloudFront a EC2:** va cifrado. Un contenedor de Caddy termina TLS en el 443 con un certificado de Let's Encrypt para un subdominio gratuito de DuckDNS que apunta a la IP elástica, y reenvía a la API por la red interna de Docker conservando el `X-Forwarded-For` de CloudFront. El grupo de seguridad solo acepta el 443 desde la lista de prefijos de CloudFront; el 80 queda abierto porque Let's Encrypt valida y renueva por ahí, y Caddy solo responde el reto y redirige. La API sigue exigiendo la cabecera `X-Origin-Verify`. El subdominio vive en SSM (`/pixel-coffee/ORIGIN_DOMAIN`), no en el repositorio. Sin ese parámetro, el despliegue queda como recién creado: HTTP por el puerto 3000, solo desde CloudFront.

- **Cabeceras del front:** `deploy/security-headers.sh` crea en CloudFront la política `pixel-coffee-front` y la asocia al front y a las obras. Envía `Content-Security-Policy` (scripts, estilos, imágenes y fuentes solo del propio sitio; conexiones solo al sitio y al origen de la pasarela, que sale de `ACQUIRER_API_URL` en SSM; sin marcos ni `object`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` y `Permissions-Policy`. `style-src` admite estilos en línea porque los componentes de interfaz los usan. `/api/*` conserva las cabeceras que pone la API con helmet.
- **Rama `main`:** una regla del repositorio exige pull request y que pasen los checks `verify` y `backend-image`, y bloquea el force-push y el borrado. Nada llega al despliegue sin pasar por el CI.

### Despliegue automático

Cada push a `main` corre el CI (`.github/workflows/ci.yml`). Si pasa, `.github/workflows/deploy.yml` construye la imagen ARM en un runner ARM de GitHub, la sube a ECR, publica la etiqueta en SSM, espera a que la EC2 reporte `ok`, sube el front y las obras a S3 e invalida CloudFront. GitHub entra a AWS por OIDC con el rol `pixel-coffee-github-deploy`, que solo acepta este repositorio en `main`; no hay llaves guardadas en GitHub.

### Desde cero, a mano

Con el perfil `pixel-coffee` del AWS CLI:

```bash
ENV_FILE=.env bash deploy/secrets.sh
bash deploy/infra.sh
bash deploy/github-oidc.sh
ALERT_EMAIL=tu@correo bash deploy/budget.sh
bash deploy/release-backend.sh
bash deploy/release-front.sh
```

Para cifrar el tramo de CloudFront a la EC2, crea un subdominio en [DuckDNS](https://www.duckdns.org), apúntalo a la IP elástica de la API y corre:

```bash
ORIGIN_DOMAIN=mi-subdominio.duckdns.org bash deploy/origin-tls.sh
```

Con `DUCKDNS_TOKEN=...` delante, el script también actualiza la IP en DuckDNS; el token no se guarda en ningún lado. El cambio es sin corte: abre el 80 y, de forma temporal, el 443; arranca Caddy redesplegando la misma imagen; espera a que `https://<subdominio>/api/v1/health` responda con certificado válido; cambia el origen de CloudFront a `https-only`; y al final cierra el 3000 y deja el 443 solo para CloudFront. Si algo falla antes del cambio de origen, CloudFront sigue por el 3000. Se puede repetir.

Para las cabeceras de seguridad del front, con `Content-Security-Policy`:

```bash
bash deploy/security-headers.sh
```

Hay que repetirlo si cambia `ACQUIRER_API_URL`, porque la política nombra el origen de la pasarela.

`infra.sh` se puede repetir sin duplicar recursos. La RDS tarda unos 10 minutos en crearse y CloudFront entre 5 y 15.
