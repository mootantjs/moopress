/**
 * Mutators for timers.
 */
export let timers = {
  presets: {
    recommended: {
      mutators: { './timer-delay': 'on' },
      description: 'Mutators for timers.',
    },
  },
  mutators: {
    'timer-delay': {
      meta: {
        description: 'Changes the delay of a timer.',
      },
      create: () => ({}),
    },
  },
}
