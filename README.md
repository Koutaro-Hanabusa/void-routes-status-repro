# Void の routes/ で c.status() と c.header() が消える再現

Void 1.18.1 では、`defineHandler` のハンドラが値を返すと、その前に呼んだ `c.status()` と `c.header()` が `routes/` の API に反映されません。この問題の最小再現です。ページの loader では、同じコードで反映されます（[#784](https://github.com/voidzero-dev/void/issues/784)・[#788](https://github.com/voidzero-dev/void/pull/788)）。

## 構成

3つとも、`c.status(503)` と `c.header('Retry-After', '120')` を呼んでから返します。ページの loader は、Void のドキュメントの [Response Status](https://github.com/voidzero-dev/void/blob/03a7c9a8a6530aa343df89dfb8a35556a9ed48fa/docs/guide/pages-routing/loaders.md#L105-L120) の例と同じ中身です（import 元だけ `void` にしています）。

| ファイル | 返し方 | 期待 | 実際 |
| --- | --- | --- | --- |
| `pages/maintenance.server.ts` | 値を返す | 503・`Retry-After: 120` | 503・`Retry-After: 120` |
| `routes/api/maintenance.ts` | 値を返す | 503・`Retry-After: 120` | **200・`Retry-After` なし** |
| `routes/api/maintenance-c-json.ts` | `c.json()` で返す | 503・`Retry-After: 120` | 503・`Retry-After: 120` |

## 実行方法

```sh
npm ci
npm run repro
```

`repro` は `vite dev` を起動し、3つの URL のステータスと `Retry-After` を表にして出します。3件とも 503 と `Retry-After: 120` なら終了コード0です。1.18.1 では `/api/maintenance` が 200 になるので、終了コード1になります。

本番ビルドでも同じ結果になります。

```sh
npx vite build
npx vite preview
curl -i http://localhost:4173/api/maintenance
```

## 実測結果

次の環境で確認しました。

- void 1.18.1、@void/react 1.18.1、hono 4.13.27、vite 8.4.5
- Node.js 26.15.1、npm 11.21.3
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

`vite build` と `vite preview` でも、3件とも同じステータスとヘッダーでした。

## 原因

`routes/` のハンドラが返した値は、[`convertReturnValue`](https://github.com/voidzero-dev/void/blob/03a7c9a8a6530aa343df89dfb8a35556a9ed48fa/packages/void/src/runtime/handler/response.ts#L21-L39) に[そのまま渡ります](https://github.com/voidzero-dev/void/blob/03a7c9a8a6530aa343df89dfb8a35556a9ed48fa/packages/void/src/runtime/routing/index.ts#L913)。`convertReturnValue` は `Response.json(value)` で新しい Response を作るので、`c` に設定したステータスとヘッダーが使われません。main（`03a7c9a`）でも同じコードです。

ページの loader は、#788 で `c` のステータスとヘッダーを使うようになりました。

Hono 5 の `defineHandler` は、返した値を [`c.json()` に通す](https://github.com/honojs/hono/blob/v5.0.0/src/helper/handler/define-handler.ts#L257)ので、`c.status()` が反映されます。
