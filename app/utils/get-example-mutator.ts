import type { PresetData } from './get-plugin'

/**
 * Picks the mutator that the pages show as an example: the first one that the
 * preset of the setup turns on, so the example works with the configuration the
 * pages give. Without a preset, or when its preset turns none of them on, it
 * picks the first mutator.
 *
 * @param mutators - Mutators with their pages, sorted by name.
 * @param preset - Preset that the configuration of the pages turns on, or null.
 * @returns The mutator of the examples, or undefined for a plugin without
 *   mutators.
 */
export function getExampleMutator<Page extends { mutator: { name: string } }>(
  mutators: readonly Page[],
  preset: Pick<PresetData, 'mutators'> | null,
): undefined | Page {
  return (
    mutators.find(
      ({ mutator }) => preset?.mutators.includes(mutator.name) ?? false,
    ) ?? mutators[0]
  )
}
