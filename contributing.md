# Contributing

You can help by reporting bugs, suggesting features or submitting a pull
request.

## How to Contribute

### Reporting Issues

Search [existing issues](https://github.com/mootantjs/moopress/issues) before
opening a new one. For a bug report, name the failing behavior in the title and
include:

- Your versions of Moopress, Mootant and Node.js
- Your `moopress.config.ts`, if you have one, and the plugin's `package.json`
- The smallest plugin and steps that reproduce the problem
- The expected result and the actual result, including error output

For a page that looks wrong, include the Markdown of the page and a screenshot.
A problem with the components or styles that mootant.org shares belongs to
[Mootant Design](https://github.com/mootantjs/design/issues).

### Suggesting Features

Describe the plugin and what its site needs that Moopress does not give it. A
feature should work for every plugin and keep the site close to mootant.org.

## Pull Requests

### Prerequisites

- Node.js 26, matching the version used in CI
- pnpm 12
- Git

### Submit a Pull Request

1. **Fork & Clone**

   ```bash
   git clone https://github.com/your-username/moopress.git
   cd moopress
   ```

2. **Install Dependencies**

   ```bash
   pnpm install
   pnpm exec astro sync
   ```

   `astro sync` writes the types of the content collections to `.astro/`. The
   type check and ESLint need them.

3. **Create Feature Branch**

   ```bash
   git checkout -b feature/your-feature-name
   ```

4. **Make Changes**
   - Follow existing code style
   - Add or update tests
   - Update the readme if required

5. **Run Tests & Checks**

   ```bash
   pnpm test
   ```

6. **Commit Changes**

   ```bash
   git commit -m "feat: add presets to the mutators table"
   ```

   Follow [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat:` New feature
   - `fix:` Bug fix
   - `docs:` Documentation changes
   - `style:` Code style changes (formatting, etc)
   - `refactor:` Code refactoring
   - `test:` Test changes
   - `chore:` Build process or auxiliary tool changes
   - `perf:` Performance improvements

7. **Push & Create PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## Development Setup

### Project Structure

```
moopress/
├── app/               # Astro app of the site, shipped as source
│   ├── components/    # Components of the pages
│   ├── data/          # Plugin, mutator pages and navigation for the pages
│   ├── layouts/       # Layouts of the pages
│   ├── netlify/       # Markdown by Accept on Netlify and in moopress dev
│   ├── pages/         # Pages, their Markdown versions and other outputs
│   │   ├── community/ # Community, Contributing and Changelog
│   │   ├── guide/     # Getting started
│   │   └── mutators/  # List of mutators and the page of each mutator
│   ├── public/        # Icons and .nojekyll, copied to every site
│   ├── routes/        # robots.txt.ts, added for a site at the root of a host
│   └── utils/         # Helpers of the pages
├── bin/               # CLI launcher pointing to dist
├── cli/               # CLI entry point and its arguments
├── core/              # Commands and the JavaScript API
│   ├── astro/         # Astro configuration, Vite plugins, integration
│   ├── commands/      # build, develop and preview
│   ├── config/        # moopress.config.ts: finding, loading and checking
│   ├── markdown/      # Remark and rehype plugins of the pages
│   ├── netlify/       # _headers, _redirects and edge function for Netlify
│   └── project/       # Settings from the configuration and package.json
├── test/              # Tests (Vitest), at the path of the file under test
│   ├── fixtures/      # Example plugins
│   └── helpers/       # Test helpers
└── astro.config.ts    # Playground: the site of the example plugin
```

The build compiles `cli/` and `core/` into `dist/`. `app/` is published as
source: Astro compiles it in the project of each plugin. Code in `app/` must not
import `cli/` or `core/`, except for types. The pages get the plugin and the
facts about the site from the virtual modules `virtual:moopress/plugin`,
`virtual:moopress/data` and `virtual:moopress/paths`. The last one holds local
paths: never import it in a script that runs in the browser.

### Available Scripts

```bash
# Playground
pnpm start          # Site of test/fixtures/plugin from the sources of app/

# Build
pnpm build          # Build cli/ and core/ into dist/ (Vite)

# Full test suite
pnpm test           # Runs all test:* scripts

# Focused checks
pnpm test:unit      # Unit tests with coverage (Vitest)
pnpm test:astro     # Astro component diagnostics
pnpm test:css       # Stylelint for CSS and Astro files
pnpm test:js        # ESLint
pnpm test:types     # TypeScript type check (no emit)
pnpm test:format    # Prettier formatting check
pnpm test:spelling  # Spell check (cspell)
pnpm test:usage     # Unused files/exports/deps (knip)
pnpm test:packages  # Dependency dedupe check

# Local CLI run (after build)
node bin/moopress.js build --root test/fixtures/plugin
node bin/moopress.js dev --root test/fixtures/minimal
```

The CLI runs `dist/`, so run `pnpm build` after changes in `cli/` or `core/`. It
reads `app/` from the sources, so changes there need no build, except in the
modules of `app/` that `core/` imports, such as `app/utils/resolve-link.ts`. The
build compiles them into `dist/app/` too: the HTML pages use that copy, while
the Markdown versions use the sources. `moopress dev` answers requests for
Markdown with the copy of `app/netlify/negotiate-markdown.ts`, and the build for
Netlify puts its source into the edge function.

Every start of `build` and `dev` renders all the Markdown anew, so after a
change in `core/markdown/`, run `pnpm build` and start the command again.

### Fixtures

`test/fixtures/` holds plugins for the playground and the tests:

- `plugin/`: an example plugin in TypeScript with three mutators, the presets
  `recommended` and `strict`, a changelog, a contributing guide, a license file,
  an author with an address, a repository, a banner and Fathom Analytics. A wide
  picture and a table with long code in its docs show whether both fit the
  column. The playground and `astro check` use it.
- `minimal/`: a plugin with a default export, the base `/docs/` and no
  changelog, contributing guide, repository or presets.
- `smoke/`: a plugin for the Smoke jobs of CI. They install the packed package
  into it with npm, or with pnpm in a copy outside the repository. `check.js`
  builds the site with `npx moopress build`, checks its files, links and search,
  and opens its pages on the servers of `preview()` and `develop()`. The pnpm
  job also checks the types of the package with `check-types.ts`. To run it,
  pack the package and install it into the plugin as the jobs in
  `.github/workflows/test.yml` do.

## Testing Guidelines

- Write tests for new features
- Keep coverage at 100% of `cli/`, `core/`, `app/netlify/`, `app/utils/` and
  `app/content.config.ts`: statements, branches, functions and lines
- Test edge cases and the errors a user sees
- Use descriptive test names
- Put the test at the path of the file under test: `core/project/get-title.ts`
  is tested in `test/core/project/get-title.test.ts`

Keep the logic of the pages in `app/utils/` as pure functions with tests of
their own. Tests of the commands mock Astro, except `build.test.ts` and
`format-error.test.ts` in `test/core/commands/`, which build fixtures. Astro
compiles the components of Moopress only for a project that shares a parent
directory with them, so `copyFixture` from `test/helpers/` copies a fixture into
`.moopress/test` of the repository before a build.

## Shared Files

Moopress keeps its own copies of a few files of Mootant and mootant.org, so
carry a fix over to every project that has the file. The commands run from this
repository with mootantjs/mootant and mootantjs/website cloned next to it as
`mootant` and `mootant-website`, and print nothing when the copies match:

```bash
for f in narrow-change is-joined; do cmp ../mootant/cli/diff/$f.ts core/markdown/$f.ts; done
for f in get-elements get-text get-text-node get-titles is-mutant-column; do cmp ../mootant-website/plugins/$f.ts core/markdown/$f.ts; done
cmp ../mootant-website/utils/get-changed-range.ts core/markdown/get-changed-range.ts
cmp ../mootant-website/utils/to-code-block.ts app/utils/to-code-block.ts
for f in app/public/*; do cmp ../mootant-website/public/${f##*/} $f; done
```

Many other files of `app/` and `core/markdown/` began as files of mootant.org
with the same names and now work for any plugin, such as
`core/markdown/rehype-mutant-changes.ts`. After a change on mootant.org, compare
them by eye:

```bash
diff ../mootant-website/plugins/rehype-mutant-changes.ts core/markdown/rehype-mutant-changes.ts
```

## Code Style

### TypeScript

- Use `let` for variables; `const` only for true constants such as
  `CONFIG_FILE_NAMES`
- Use relative imports without extensions
- Prefer early returns
- Use meaningful names without abbreviations, such as `directory`, not `dir`
- Give a function at most three parameters; pass an object for more
- Add JSDoc comments to functions, types and their fields

### Formatting

- 2 spaces for indentation
- No semicolons
- Single quotes for strings
- Trailing commas in multiline structures
- Max line length: 80 characters

### File Naming

- Kebab case for files: `get-page-urls.ts`
- Pascal case for components: `Breadcrumbs.astro`

## Security

Report vulnerabilities through a
[private vulnerability report](https://github.com/mootantjs/moopress/security).
Do not publish the details in a public issue. Allow time for a patch before
disclosure.

## Tips

- Commit messages follow Conventional Commits. A commit-msg hook is configured
  via `simple-git-hooks`. To enable hooks locally after install, run:
  `pnpm exec simple-git-hooks`.
- Use `pnpm` v12 to ensure script features like regex runs (e.g.
  `pnpm run /^test:/`).
