---
title: catch-removal
description:
  Removes the catch handler of a promise chain. Tests catch these mutants by
  rejecting the promise and checking how the error is handled.
shortDescription: Removes the catch handler of a promise chain.
example:
  before: 'load().catch(report)'
  after: 'load()'
---

This mutator removes the `.catch()` handler of a promise chain. Tests catch
these mutants by rejecting the promise and checking how the error is handled.

## Changes

| Code                                                                                                    | Mutant                                                                       |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `load().catch(report)`                                                                                  | `load()`                                                                     |
| `load().then(show).catch(report)`                                                                       | `load().then(show)`                                                          |
| `fetchOrders(customer).then(orders => orders.filter(order => order.isPaid)).catch(reportFailedRequest)` | `fetchOrders(customer).then(orders => orders.filter(order => order.isPaid))` |

## Kill a surviving mutant

Take this function in `start.ts`:

```ts
export async function start(): Promise<void> {
  await load().catch(report)
}
```

The mutant `load().catch(report)` → `load()` survives while the load works.
Reject the promise and check that the handler ran:

```ts
it('reports a failed load', async () => {
  vi.mocked(load).mockRejectedValue(new Error('Offline'))

  await start()

  expect(report).toHaveBeenCalledWith(new Error('Offline'))
})
```

With the mutant, `start()` rejects and `report` never runs.

## Configuration

The strict preset turns this mutator on. Set `finally` to also remove
`.finally()` handlers:

```ts
export default defineConfig({
  mutators: {
    'example/catch-removal': ['on', { finally: true }],
  },
  plugins: { example },
})
```
