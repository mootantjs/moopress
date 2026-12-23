import { describe, expect, it } from 'vitest'

import { getTurnOffConfig } from '../../../app/utils/get-turn-off-config'

describe('getTurnOffConfig', () => {
  it('adds the mutator before the plugins when presets turn it on', () => {
    let config = [
      "import { react } from '@mootant/plugin-react'",
      "import { defineConfig } from 'mootant'",
      '',
      'export default defineConfig({',
      '  extends: [',
      "    'recommended',",
      "    'react/recommended',",
      '  ],',
      '  plugins: {',
      '    react,',
      '  },',
      '})',
      '',
    ].join('\n')

    expect(getTurnOffConfig(config, 'react/effect-dependencies')).toBe(
      [
        "import { react } from '@mootant/plugin-react'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  extends: [',
        "    'recommended',",
        "    'react/recommended',",
        '  ],',
        '  mutators: {',
        "    'react/effect-dependencies': 'off',",
        '  },',
        '  plugins: {',
        '    react,',
        '  },',
        '})',
        '',
      ].join('\n'),
    )
  })

  it('turns off a mutator that the example turns on', () => {
    let config = [
      "import timers from 'mootant-plugin-timers'",
      "import { defineConfig } from 'mootant'",
      '',
      'export default defineConfig({',
      '  mutators: {',
      "    'timers/timer-delay': 'on',",
      "    'timers/timer-removal': 'on',",
      '  },',
      '  plugins: {',
      '    timers,',
      '  },',
      '})',
      '',
    ].join('\n')

    expect(getTurnOffConfig(config, 'timers/timer-delay')).toBe(
      [
        "import timers from 'mootant-plugin-timers'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  mutators: {',
        "    'timers/timer-delay': 'off',",
        "    'timers/timer-removal': 'on',",
        '  },',
        '  plugins: {',
        '    timers,',
        '  },',
        '})',
        '',
      ].join('\n'),
    )
  })
})
