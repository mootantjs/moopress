---
title: await-removal
description:
  Removes await before a call. Tests catch these mutants by checking the result
  of the awaited work, not only that the function returned.
shortDescription: Removes await before a call.
example:
  before: 'await saveUser(user)'
  after: 'saveUser(user)'
keywords:
  - mutation testing
  - async
  - await
  - promises
---

This mutator removes `await` before a call: `await saveUser(user)` becomes
`saveUser(user)`. Tests catch these mutants by checking the result of the
awaited work, not only that the function returned.

## Changes

### Remove await

An awaited call runs without waiting for its promise:

| Code                          | Mutant                  |
| ----------------------------- | ----------------------- |
| `await saveUser(user)`        | `saveUser(user)`        |
| `let user = await load(id)`   | `let user = load(id)`   |
| `return await fetchItems(id)` | `return fetchItems(id)` |

The function goes on before the promise settles, and a rejection is no longer
thrown where the call was. Removing `await` inside
[promise-all](./promise-all.md) changes the same call, so each change is a
separate mutant.

## Kill a surviving mutant

A test that only checks that the function resolves misses the change. Check what
the awaited call did. Take this function in `register.ts`:

```ts
export async function register(user: User): Promise<void> {
  await saveUser(user)
  await sendWelcome(user.email)
}
```

The mutant `await saveUser(user)` → `saveUser(user)` resolves too. Assert on the
order of the calls:

```ts
it('saves the user before sending the welcome email', async () => {
  let calls: string[] = []
  vi.mocked(saveUser).mockImplementation(async () => {
    await Promise.resolve()
    calls.push('save') // [!code highlight]
  })
  vi.mocked(sendWelcome).mockImplementation(async () => {
    calls.push('welcome')
  })

  await register(user)

  expect(calls).toEqual(['save', 'welcome'])
})
```

With the mutant, the welcome email goes out before the user is saved, so the
order of the calls changes.

![The welcome email waits for the saved user only with await](./await-timeline.svg)

In HTML, a picture can have a size:

<img src="./await-timeline.svg" width="300" alt="The same timeline, smaller">

## Configuration

Register the plugin and add its preset after Mootant's own
[preset](https://mootant.org/guide/configuration#presets):

```ts
import { example } from '@mootant/plugin-example'
import { defineConfig } from 'mootant'

export default defineConfig({
  extends: ['recommended', 'example/recommended'],
  plugins: { example },
})
```

This mutator has no options.

## Skipped changes

Mootant leaves out these changes.

| Reason                                    | Example              | Rule                    |
| ----------------------------------------- | -------------------- | ----------------------- |
| The awaited value is not a promise        | `await 1` → `1`      | `equivalent`, heuristic |
| Same code as the removal of the statement | `await save()` → `;` | `duplicate`, duplicate  |
