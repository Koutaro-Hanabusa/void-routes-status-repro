# Void: `c.status()` and `c.header()` are dropped in `routes/` when a handler returns a value

In Void 1.18.1, a `routes/` handler that calls `c.status()` and `c.header()` and then returns a plain value answers 200 without those headers. A page loader with the same code keeps them ([#784](https://github.com/voidzero-dev/void/issues/784), [#788](https://github.com/voidzero-dev/void/pull/788)).

## What's in here

All three call `c.status(503)` and `c.header('Retry-After', '120')` first. The page loader is the [Response Status](https://github.com/voidzero-dev/void/blob/03a7c9a8a6530aa343df89dfb8a35556a9ed48fa/docs/guide/pages-routing/loaders.md#L105-L120) example from the docs, imported from `void` instead of `void/handler`.

| File | Returns | Expected | Actual |
| --- | --- | --- | --- |
| `pages/maintenance.server.ts` | a value | 503, `Retry-After: 120` | 503, `Retry-After: 120` |
| `routes/api/maintenance.ts` | a value | 503, `Retry-After: 120` | **200, no `Retry-After`** |
| `routes/api/maintenance-c-json.ts` | `c.json()` | 503, `Retry-After: 120` | 503, `Retry-After: 120` |

## Run it

```sh
npm ci
npm run repro
```

`repro` starts `vite dev`, requests the three URLs and prints their status and `Retry-After`. It exits with 0 when all three answer 503 with `Retry-After: 120`. On 1.18.1, `/api/maintenance` answers 200, so it exits with 1.

A production build behaves the same:

```sh
npm run build
npm run preview
curl -i http://localhost:4173/api/maintenance
```

## Result

Tested with:

- void 1.18.1, @void/react 1.18.1, hono 4.13.27, vite 8.4.5
- Node.js 26.15.1, npm 11.21.3
- macOS arm64

```
┌─────────┬───────────────────────────┬────────┬─────────────┬───────┐
│ (index) │ path                      │ status │ retry-after │ ok    │
├─────────┼───────────────────────────┼────────┼─────────────┼───────┤
│ 0       │ '/maintenance'            │ 503    │ '120'       │ true  │
│ 1       │ '/api/maintenance'        │ 200    │ null        │ false │
│ 2       │ '/api/maintenance-c-json' │ 503    │ '120'       │ true  │
└─────────┴───────────────────────────┴────────┴─────────────┴───────┘
```

`npm run build` with `npm run preview` gives the same three results.

## Cause

`createHttpRouteHandler` [passes the handler's return value](https://github.com/voidzero-dev/void/blob/03a7c9a8a6530aa343df89dfb8a35556a9ed48fa/packages/void/src/runtime/routing/index.ts#L913) to [`convertReturnValue`](https://github.com/voidzero-dev/void/blob/03a7c9a8a6530aa343df89dfb8a35556a9ed48fa/packages/void/src/runtime/handler/response.ts#L21-L39), which builds a new Response with `Response.json(value)`. The status and headers set on `c` are not used. `main` at `03a7c9a` has the same code.

Page loaders use the status and headers from `c` since #788.

Hono 5's `defineHandler` [passes the returned value through `c.json()`](https://github.com/honojs/hono/blob/v5.0.0/src/helper/handler/define-handler.ts#L257), so `c.status()` applies there.
