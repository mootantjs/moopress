---
title: promise-all
description:
  Replaces Promise.all with Promise.allSettled. Tests catch these mutants by
  rejecting one of the promises and checking that the call fails.
shortDescription: Replaces Promise.all with Promise.allSettled.
example:
  before: 'await Promise.all(tasks)'
  after: 'await Promise.allSettled(tasks)'
keywords:
  - mutation testing
  - promises
  - Promise.all
---

This mutator replaces `Promise.all` with `Promise.allSettled`. Tests catch these
mutants by rejecting one of the promises and checking that the call fails.

## Changes

| Code                        | Mutant                             |
| --------------------------- | ---------------------------------- |
| `Promise.all(tasks)`        | `Promise.allSettled(tasks)`        |
| `await Promise.all([a, b])` | `await Promise.allSettled([a, b])` |

A rejected task no longer rejects the whole call, and the results become objects
with a `status`.

## Kill a surviving mutant

Take this function in `run-all.ts`:

```ts
export async function runAll(tasks: Promise<void>[]): Promise<void> {
  await Promise.all(tasks)
}
```

The mutant `Promise.all(tasks)` → `Promise.allSettled(tasks)` survives while
every task works. Reject one of them and expect the call to reject:

```ts
it('fails when a task fails', async () => {
  await expect(runAll([Promise.reject(new Error('Down'))])).rejects.toThrow(
    'Down',
  )
})
```

With the mutant, `runAll()` resolves and hides the failed task.

## Configuration

The [recommended preset](../readme.md) turns this mutator on. To turn it off:

```ts
export default defineConfig({
  mutators: {
    'example/promise-all': 'off',
  },
  plugins: { example },
})
```
