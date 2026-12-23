---
title: timer-delay
description:
  Changes the delay of setTimeout and setInterval. Tests catch these mutants
  with fake timers that check when the callback runs.
shortDescription: Changes the delay of a timer.
example:
  before: 'setTimeout(save, 1000)'
  after: 'setTimeout(save, 0)'
---

This mutator changes the delay of `setTimeout` and `setInterval` to `0`.

![The callback runs a second after the call](./images/timeline.png)

## Changes

| Code                     | Mutant                |
| ------------------------ | --------------------- |
| `setTimeout(save, 1000)` | `setTimeout(save, 0)` |

## Kill a surviving mutant

Take this function in `schedule-save.ts`:

```ts
export function scheduleSave(): void {
  setTimeout(save, 1000)
}
```

The mutant `setTimeout(save, 1000)` → `setTimeout(save, 0)` survives a test that
only runs all timers. Check that the callback has not run before the delay:

```ts
it('saves after a second', () => {
  vi.useFakeTimers()
  scheduleSave()

  vi.advanceTimersByTime(999)
  expect(save).not.toHaveBeenCalled()

  vi.advanceTimersByTime(1)
  expect(save).toHaveBeenCalledOnce()
})
```

With the mutant, `save` runs too early, so `expect(save).not.toHaveBeenCalled()`
fails.
