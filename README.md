# Pixel Coffee

Tienda de láminas impresas de ilustraciones de café en pixel art, en ediciones limitadas y numeradas, con precios en pesos colombianos (COP) y pago con tarjeta a través del sandbox de Wompi. Es un proyecto de práctica: un backend hexagonal con casos de uso estilo ROP, pagos reales en sandbox y manejo cuidadoso del stock.

Cada obra es una edición limitada. Al aprobarse el pago, el comprador recibe una copia numerada (por ejemplo, la #4 de 10) y esa copia no se repite jamás.

Estado actual: el backend está completo. El front y el despliegue están pendientes (ver más abajo).

## Requisitos

- Node 24 (ver `.nvmrc`).
- pnpm 12.4.1.
- Podman o Docker. `scripts/compose.sh` usa `podman compose` si existe y, si no, `docker compose`. SonarQube local solo corre con Podman.
- Llaves del sandbox de Wompi (pública, privada, secreto de integridad y secreto de eventos).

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

1. Completa en `.env` las cuatro variables `WOMPI_*`. El archivo `.env` está ignorado por git.
2. `db:up` levanta PostgreSQL 17 en el puerto 5433 y crea los usuarios `pixel` (dueño del esquema) y `pixel_app` (solo lee y escribe datos).
3. `db:migrate` corre con el usuario `pixel`; `db:seed` carga las ocho obras de prueba de forma idempotente.
4. `media:build` convierte las cuadrículas de `media/source/` en las imágenes WebP de `media/products/`.
5. `dev` levanta la base y el backend con recarga automática.

Con el backend corriendo:

- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/api/docs`
- Imágenes: `http://localhost:3000/media/products/<archivo>`

Para comprobar que las llaves de Wompi funcionan: `pnpm --filter backend wompi:check`.

## Variables de entorno

Todas viven en el `.env` de la raíz. `.env.example` trae los nombres con valores locales o vacíos; nunca se suben llaves reales.

| Variable                 | Obligatoria                   | Por defecto                               | Descripción                                                                                                    |
| ------------------------ | ----------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`               | no                            | `development`                             | `development`, `test` o `production`.                                                                          |
| `PORT`                   | no                            | `3000`                                    | Puerto HTTP de la API.                                                                                         |
| `DB_HOST`                | no                            | `localhost`                               | Host de PostgreSQL.                                                                                            |
| `DB_PORT`                | no                            | `5433`                                    | Puerto de PostgreSQL.                                                                                          |
| `DB_USER`                | sí                            |                                           | Usuario de la app (`pixel_app` en local).                                                                      |
| `DB_PASSWORD`            | sí                            |                                           | Contraseña del usuario de la app.                                                                              |
| `DB_NAME`                | sí                            |                                           | Nombre de la base.                                                                                             |
| `DB_SSL`                 | no                            | `false`                                   | Activa TLS hacia la base.                                                                                      |
| `DB_SSL_CA_PATH`         | no                            | vacío                                     | Ruta del certificado de la autoridad certificadora de la base.                                                 |
| `DB_MIGRATION_USER`      | para `db:migrate` y `db:seed` |                                           | Usuario dueño del esquema, solo para migraciones y seed (`pixel` en local).                                    |
| `DB_MIGRATION_PASSWORD`  | para `db:migrate` y `db:seed` |                                           | Contraseña del usuario de migraciones.                                                                         |
| `WOMPI_API_URL`          | no                            | `https://api-sandbox.co.uat.wompi.dev/v1` | URL base de Wompi.                                                                                             |
| `WOMPI_PUBLIC_KEY`       | sí                            |                                           | Llave pública del sandbox.                                                                                     |
| `WOMPI_PRIVATE_KEY`      | sí                            |                                           | Llave privada del sandbox.                                                                                     |
| `WOMPI_INTEGRITY_SECRET` | sí                            |                                           | Secreto para la firma de integridad de cada cobro.                                                             |
| `WOMPI_EVENTS_SECRET`    | sí                            |                                           | Secreto para verificar la firma de los webhooks.                                                               |
| `MEDIA_BASE_URL`         | no                            | `/media`                                  | Prefijo con el que la API arma las `imageUrl`.                                                                 |
| `SERVE_MEDIA`            | no                            | `false` (`true` en `.env.example`)        | La API sirve `media/` en `/media`.                                                                             |
| `ORIGIN_VERIFY_SECRET`   | no                            | vacío                                     | Si se define, toda request a `/api` debe traer el header `X-Origin-Verify` con ese valor; si no, responde 403. |
| `TRUST_PROXY`            | no                            | `false`                                   | Confía en el primer proxy para la IP del cliente.                                                              |
| `RECONCILIATION_ENABLED` | no                            | `true` (`false` con `NODE_ENV=test`)      | Activa la tarea automática que concilia pagos pendientes.                                                      |

Si falta una variable obligatoria o tiene un valor inválido, el backend no arranca y lista todos los problemas juntos.

## Arquitectura

El repositorio es un monorepo de pnpm y `backend/` es uno de sus paquetes: NestJS 11, TypeScript estricto, TypeORM y PostgreSQL. Sigue arquitectura hexagonal por módulos:

- **Dominio:** funciones y tipos puros, sin NestJS ni TypeORM.
- **Aplicación:** casos de uso que solo dependen del dominio y de puertos (interfaces).
- **Infraestructura:** adaptadores de los puertos: TypeORM, Wompi por `fetch`, tarea programada.
- **Interfaz HTTP:** controladores delgados que traducen la request al caso de uso y el resultado a una respuesta.

Los casos de uso siguen Railway Oriented Programming: devuelven `Result<T, E>` propio, el primer error corta la cadena y no se lanzan excepciones por errores de negocio. Un solo presenter traduce cada error a su código HTTP con un cuerpo uniforme `{ "error": { "code", "message", "fields?" } }`.

```mermaid
flowchart LR
  subgraph interfaz[Interfaz HTTP]
    products[ProductsController]
    delivery[DeliveryController]
    payments[PaymentsController]
    transactions[TransactionsController]
    webhooks[WebhooksController]
  end
  subgraph aplicacion[Aplicación: casos de uso y puertos]
    catalogUc[ListProducts / GetProduct]
    checkoutUc[Quote / Create / Get / Finalize / HandlePaymentEvent / ReconcilePending]
    paymentsUc[GetAcceptanceTokens]
    storePort[[ProductRepository / CheckoutStore]]
    gatewayPort[[PaymentGateway / PaymentEventVerifier]]
    clockPort[[Clock / IdGenerator]]
  end
  subgraph dominio[Dominio]
    domain[Pricing, Copies, Cities, TransactionStatus, Masking]
  end
  subgraph infra[Infraestructura]
    typeorm[TypeORM repositories]
    wompi[WompiPaymentGateway / WompiEventVerifier]
    job[ReconciliationJob]
  end
  db[(PostgreSQL)]
  wompiApi((Wompi sandbox))

  products --> catalogUc
  delivery --> checkoutUc
  payments --> paymentsUc
  transactions --> checkoutUc
  webhooks --> checkoutUc
  catalogUc --> storePort
  checkoutUc --> storePort
  checkoutUc --> gatewayPort
  checkoutUc --> clockPort
  paymentsUc --> gatewayPort
  catalogUc --> domain
  checkoutUc --> domain
  typeorm -.implementa.-> storePort
  wompi -.implementa.-> gatewayPort
  job --> checkoutUc
  typeorm --> db
  wompi --> wompiApi
```

El código está en `backend/src/modules/` (`catalog`, `checkout`, `payments`), con `config/`, `database/` y `shared/` al lado. Los módulos de NestJS solo conectan cada puerto con su adaptador. El reloj es un puerto (`Clock`): el backend nunca usa `now()` de la base para decidir nada.

## Modelo de datos

```mermaid
erDiagram
  customers ||--o{ transactions : realiza
  products ||--o{ transactions : "se compra en"
  transactions ||--|| deliveries : tiene
  transactions ||--o{ assigned_copies : asigna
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
    uuid product_id FK
    integer quantity
    bigint unit_price_in_cents
    bigint base_fee_in_cents
    bigint delivery_fee_in_cents
    bigint total_in_cents
    char3 currency
    text status
    timestamptz reservation_expires_at
    char64 request_fingerprint
    boolean needs_review
    text wompi_transaction_id UK
    text status_message
    text card_brand
    char4 card_last4
    integer installments
    timestamptz created_at
    timestamptz updated_at
    timestamptz finalized_at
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
    uuid transaction_id FK
    uuid product_id PK, FK
    integer copy_number PK
  }
```

Notas del modelo:

- Los montos son enteros en centavos (`bigint` en Postgres, `number` en TypeScript). Moneda `COP`.
- `products.stock` son las copias disponibles: ni vendidas ni reservadas. La base lo protege con `CHECK (stock >= 0 AND stock <= edition_size)`.
- `assigned_copies` tiene como llave primaria `(product_id, copy_number)`: la base impide que dos compradores reciban la misma copia.
- Las ciudades y sus tarifas de envío son una constante del dominio, no una tabla.
- La referencia (`PC-000001-3F9A1C`) une una secuencia de Postgres con un sufijo aleatorio de 6 caracteres hexadecimales en mayúscula; el sufijo existe porque el comercio compartido de Wompi rechaza referencias reutilizadas y una base nueva reiniciaría la secuencia en `PC-000001`.

## Flujo de reserva y estados

Al crear una transacción se reserva el stock durante 15 minutos con un `UPDATE ... WHERE stock >= :cantidad`. Si no afecta ninguna fila, la respuesta es 409 y no se cobra nada. Después se cobra en Wompi, fuera de la transacción de base de datos.

```mermaid
stateDiagram-v2
  [*] --> PENDING: crear transacción, reserva el stock
  PENDING --> APPROVED: Wompi aprueba, asigna copias
  PENDING --> DECLINED: Wompi rechaza, libera el stock
  PENDING --> VOIDED: Wompi anula, libera el stock
  PENDING --> ERROR: error del cobro, libera el stock
  PENDING --> EXPIRED: pasan 15 minutos, libera el stock
  EXPIRED --> APPROVED: el webhook de Wompi informa la aprobación tarde
```

Toda transición es un `UPDATE` condicional sobre el estado actual (`APPROVED` acepta `PENDING` y `EXPIRED`; los demás solo `PENDING`). Procesar dos veces el mismo resultado, sea por consulta, webhook o tarea automática, no repite efectos.

La transacción se confirma por tres caminos que terminan en el mismo caso de uso. El paso de `EXPIRED` a `APPROVED` solo lo aplica el webhook de Wompi; la consulta del `GET` y la tarea automática solo miran transacciones `PENDING`:

1. `GET /transactions/:id`: si sigue `PENDING`, el backend le pregunta a Wompi antes de responder.
2. La tarea automática, cada minuto.
3. El webhook `POST /webhooks/wompi`.

## Endpoints

Todas las rutas llevan el prefijo `/api/v1`. La documentación interactiva está en [`/api/docs`](http://localhost:3000/api/docs) y la colección de Postman en [`docs/postman/pixel-coffee.postman_collection.json`](docs/postman/pixel-coffee.postman_collection.json), con el entorno [`docs/postman/pixel-coffee.local.postman_environment.json`](docs/postman/pixel-coffee.local.postman_environment.json).

| Método | Ruta                                 | Uso                                                                               |
| ------ | ------------------------------------ | --------------------------------------------------------------------------------- |
| GET    | `/api/v1/health`                     | Salud de la app y de la base.                                                     |
| GET    | `/api/v1/products`                   | Catálogo con stock e `imageUrl`.                                                  |
| GET    | `/api/v1/products/:slug`             | Detalle de una obra.                                                              |
| GET    | `/api/v1/delivery/cities`            | Ciudades con su tarifa de envío y la tarifa base.                                 |
| GET    | `/api/v1/payments/acceptance-tokens` | Tokens y enlaces de aceptación de Wompi.                                          |
| POST   | `/api/v1/transactions/quote`         | Calcula subtotal, tarifa base, envío y total, sin crear nada.                     |
| POST   | `/api/v1/transactions`               | Reserva el stock, crea la transacción y cobra. Exige `Idempotency-Key` (uuid v4). |
| GET    | `/api/v1/transactions/:id`           | Estado de la transacción, con entrega, copias asignadas y cliente enmascarado.    |
| POST   | `/api/v1/webhooks/wompi`             | Eventos `transaction.updated` de Wompi, con firma verificada.                     |

Reglas de negocio: cantidad de 1 a 5, cuotas de 1 a 36, tarifa base de $3.000 y envío de $8.000 a Bogotá o $14.000 a las otras nueve ciudades de la lista. El total siempre lo calcula el backend.

Los tokens de aceptación de Wompi son de un solo uso. La API no los guarda en caché: cada llamada a `GET /api/v1/payments/acceptance-tokens` pide tokens nuevos a Wompi, y el cliente debe pedir unos nuevos en cada intento de compra. Reintentar con el mismo `Idempotency-Key` debe reenviar la misma compra y devuelve la transacción existente sin cobrar de nuevo; los tokens de aceptación del reintento pueden ser nuevos y no entran en la comparación.

En Postman, ejecuta en orden `Products`, `Acceptance tokens`, `Quote`, `Create transaction` y `Get transaction`. Los tests de `Acceptance tokens` guardan `acceptanceToken` y `personalAuthToken` en variables de la colección, y `Create transaction` los usa. La variable de entorno `cardToken` viene vacía: pégala con un token `tok_...` generado contra el sandbox de Wompi. El `Idempotency-Key` se genera solo en un script de pre-request.

Seguridad en el borde: `helmet`, validación con `class-validator` (`whitelist` y `forbidNonWhitelisted`), cuerpo limitado a 16 kb, límite de peticiones por minuto (10 al crear transacciones, 30 al cotizar, 60 en el webhook y 20 al pedir tokens de aceptación), logs sin datos de tarjeta y con el correo enmascarado. La tarjeta nunca pasa por este backend: solo recibe el token.

## Tests y cobertura

```sh
pnpm test
pnpm run test:cov
pnpm run verify
pnpm --filter backend test -- --testPathPatterns <patrón>
```

- `pnpm test`: pruebas de los scripts y de `media/`, y las tres suites del backend (unitarias, integración y e2e). Las de integración y e2e usan la base `pixel_coffee_test`, que crea `db:up`.
- `pnpm run test:cov`: las tres suites en serie con cobertura combinada. Falla si las líneas o las funciones bajan de 80 % o las ramas de 75 %.
- `pnpm run lint`: Biome (formato, reglas y orden de imports) en todo el repositorio, y `tsc --noEmit` para los tipos del backend y de `media/`.
- `pnpm run format`: aplica el formato de Biome y los arreglos seguros.
- `pnpm run verify`: lint, chequeo de comentarios, tests, cobertura y `pnpm audit --audit-level high`.
- Para correr solo algunos archivos: `pnpm --filter backend test -- --testPathPatterns checkout`.

Resultados de la última corrida:

| Medida     | Resultado | Umbral     |
| ---------- | --------- | ---------- |
| Líneas     | 96,12 %   | 80 %       |
| Funciones  | 96,78 %   | 80 %       |
| Ramas      | 90,23 %   | 75 %       |
| Sentencias | 95,55 %   | sin umbral |

| Suite                    | Archivos | Tests |
| ------------------------ | -------- | ----- |
| Unitarias                | 26       | 199   |
| Integración (PostgreSQL) | 5        | 31    |
| e2e (Supertest)          | 8        | 73    |
| Total                    | 39       | 303   |

La cobertura mide `backend/src` sin los archivos de test ni `main.ts`.

Auditoría: `pnpm audit --audit-level high` termina sin vulnerabilidades altas ni críticas. Reporta 5 de severidad moderada en dependencias transitivas de herramientas de desarrollo (`glob` y `minimatch`, a través de `@nestjs/cli`, `typeorm` y `ts-jest`). Los avisos piden `glob >= 14.0.6` y `minimatch >= 11.0.8`, versiones que esas herramientas todavía fijan por debajo. No se silencian: se revisan en cada `verify` y se actualizan cuando las herramientas suban esas dependencias. `@sonar/scan` fija `node-forge` en 1.4.3, con un aviso bajo; un override en `pnpm-workspace.yaml` lo sube a 1.4.5.

### Prueba real contra el sandbox

Con el backend corriendo y las llaves de Wompi en `.env`:

```sh
pnpm --filter backend sandbox:e2e
```

El script tokeniza la tarjeta `4242424242424242` en Wompi, compra una copia de Moka cohete a Bogotá y espera hasta 60 s a que quede `APPROVED` con una copia asignada y una unidad menos de stock. Luego repite con `4111111111111111` y espera `DECLINED` con el stock restablecido. Imprime solo estados, referencias y números, nunca llaves ni tokens, y termina con código 1 si falla una expectativa. La URL de la API sale de `SANDBOX_API_URL` (por defecto `http://localhost:3000/api/v1`). Si una transacción termina en `ERROR`, el detalle del adaptador queda en el log del servidor de la API.

## Calidad con SonarQube

Antes de mergear un PR, la rama pasa por un SonarQube local que corre en Podman. GitHub no llega a ese servidor, así que el chequeo se corre a mano en la rama del PR y el merge espera a que el quality gate dé `OK`.

```sh
pnpm run sonar
pnpm run sonar -- --skip-tests
```

`pnpm run sonar` hace todo en orden:

1. Levanta SonarQube Community Build 26.12 y su Postgres con `podman compose -f compose.sonar.yaml` (proyecto `pixel-coffee-sonar`, en `http://localhost:9000`, escuchando solo en `127.0.0.1`).
2. La primera vez cambia la contraseña `admin/admin` por una aleatoria y la guarda en `.sonar-local/admin-password` (ignorado por git). Con ella se entra al panel.
3. Crea o actualiza el quality gate `Pixel Coffee`, lo deja por defecto y crea el proyecto `pixel-coffee`.
4. Corre `pnpm run test:cov` para tener cobertura fresca (`--skip-tests` reutiliza la última).
5. Analiza con `@sonar/scan` (dependencia de desarrollo) desde el Mac, con un token de análisis que se crea para esa corrida y se revoca al terminar. El scanner descarga su propio Java desde el servidor local a `.sonar-local/scanner`, así que no hay que instalar nada.
6. Espera a que SonarQube procese el análisis.
7. Imprime cada condición del gate y termina con código 1 si alguna falla.

El quality gate `Pixel Coffee` mide el código completo, no solo lo nuevo, porque Community Build no analiza ramas ni PRs por separado: cada corrida reemplaza la anterior.

| Condición                       | Umbral         |
| ------------------------------- | -------------- |
| Cobertura                       | al menos 80 %  |
| Líneas duplicadas               | como mucho 3 % |
| Confiabilidad                   | A              |
| Seguridad                       | A              |
| Mantenibilidad                  | A              |
| Hotspots de seguridad revisados | 100 %          |

La cobertura viene del `lcov` de Jest (`backend/coverage/lcov.info`). `main.ts`, `backend/scripts`, `media/` y `scripts/` se analizan pero no cuentan para la cobertura, igual que en `test:cov`. Los hotspots se revisan en el panel y se marcan como seguros o se corrigen.

Otros comandos: `pnpm run sonar:up` y `pnpm run sonar:down` levantan y apagan el servidor sin perder datos; `pnpm run sonar:reset` borra los volúmenes y la contraseña guardada para empezar de cero. El servidor corre en Podman y el scanner corre fuera: la imagen oficial del scanner solo existe para amd64 y, emulada en Apple Silicon, el analizador de TypeScript no arranca; dentro de la máquina de Podman (4 GiB) tampoco alcanza la memoria para el servidor y el análisis a la vez. SonarQube necesita unos 2 GB de RAM en esa máquina.

## Decisiones

- **Copia numerada:** el "producto asignado" es una copia concreta de la edición. Al aprobarse el pago se asignan las siguientes copias libres en orden desde `products.next_copy_number` (con tres vendidas de diez, una compra de dos recibe la #4 y la #5). La llave primaria `(product_id, copy_number)` garantiza que ninguna se repita.
- **Reserva de 15 minutos:** como un boleto de cine, el stock queda apartado mientras se paga. Si el pago no se completa, la reserva vence y la copia vuelve a estar disponible. Una transacción `EXPIRED` todavía puede pasar a `APPROVED` si Wompi aprueba tarde, y solo el webhook aplica ese paso.
- **Tokens de aceptación de un solo uso:** Wompi rechaza con 422 un `acceptance_token` ya usado, así que el backend no los cachea y el cliente pide unos nuevos antes de cada intento de compra.
- **`Idempotency-Key`:** `POST /transactions` exige un uuid v4 en este header. Repetir la misma clave con la misma compra devuelve la misma transacción sin reservar ni cobrar de nuevo. La misma clave con otra compra (se compara un sha256 del cuerpo sin los tokens de aceptación, `request_fingerprint`) responde 422. Los tokens son de un solo uso y cambian en cada intento, por eso no cuentan.
- **Comercio compartido y webhook:** las llaves del sandbox son de un comercio que usan muchas personas, y su URL de eventos se configura en el panel de Wompi, así que no se puede apuntar a este servidor. El endpoint `/webhooks/wompi` está implementado y probado: verifica la firma (`signature.checksum` contra `WOMPI_EVENTS_SECRET`) y, además, confirma el estado consultando a Wompi por el id firmado, en lugar de fiarse solo del cuerpo del evento. Una firma inválida responde 401.
- **Reconciliador:** una tarea programada cada minuto toma las transacciones `PENDING` de más de 30 s y consulta primero a Wompi por cada una (por id, o por referencia si no hay id). Si Wompi devuelve un estado final, la cierra con el mismo caso de uso de cierre. Si Wompi no tiene la transacción o sigue `PENDING` y la reserva ya venció, la expira. Si Wompi responde con error, salta esa orden y la reintenta el minuto siguiente; la transacción sigue `PENDING` y no se marca como fallida, porque Wompi pudo haberla creado. Un guard evita que dos corridas se solapen. No hay reintento automático del cobro, para no arriesgar un doble cobro.
- **Aprobado sin stock:** si una transacción `EXPIRED` se aprueba tarde y entretanto la edición se agotó, el pago ya está hecho. La transacción queda `APPROVED` con `needs_review = true`, la entrega queda `CANCELLED` con el motivo `OUT_OF_STOCK_AFTER_PAYMENT` y no se asigna ninguna copia. Es un caso extremo que requiere intervención manual (contactar al comprador).
- **Usuarios de base de datos:** la app se conecta como `pixel_app`, que no es dueño del esquema; migraciones y seed corren como `pixel`.
- **Cabecera de origen:** con `ORIGIN_VERIFY_SECRET` definido, la API rechaza con 403 lo que no traiga `X-Origin-Verify`. Está pensado para el tramo CloudFront a servidor en el despliegue.

## Pendiente (plan 2/3)

### Front

Vue 3 con Vite, Vuex por módulos, Tailwind y shadcn-vue, con el flujo de cinco pasos (producto, tarjeta y entrega, resumen, estado final y producto actualizado), tokenización de la tarjeta directo contra Wompi y persistencia segura del progreso. Consumirá esta API sin cambios. Se agregará a `pnpm run dev` cuando exista.

### Despliegue

CloudFront con un bucket de S3 para el front y otro para las imágenes, el backend en una instancia EC2 y PostgreSQL en RDS, con secretos en SSM Parameter Store y migraciones y seed en el servidor. Este documento se completará con esos pasos.
