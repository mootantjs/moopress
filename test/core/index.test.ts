import { expectTypeOf, describe, expect, it } from 'vitest'

import type {
  SocialLinksOptions,
  MoopressConfig,
  PreviewOptions,
  DevelopOptions,
  AuthorOptions,
  FathomOptions,
  BuildOptions,
  BuildResult,
  Server,
} from '../../core/index'

import { defineConfig } from '../../core/define-config'
import { develop } from '../../core/commands/develop'
import { preview } from '../../core/commands/preview'
import { build } from '../../core/commands/build'
import * as moopress from '../../core/index'

describe('moopress', () => {
  it('exports the configuration helper and the commands', () => {
    expect({ ...moopress }).toStrictEqual({
      defineConfig,
      develop,
      preview,
      build,
    })
  })

  it('exports the types of the configuration and the commands', () => {
    expectTypeOf<MoopressConfig['author']>().toEqualTypeOf<
      AuthorOptions | undefined | string | false
    >()
    expectTypeOf<MoopressConfig['socialLinks']>().toEqualTypeOf<
      SocialLinksOptions | undefined | false
    >()
    expectTypeOf<
      NonNullable<MoopressConfig['analytics']>['fathom']
    >().toEqualTypeOf<FathomOptions | undefined>()
    expectTypeOf(build).parameter(0).toEqualTypeOf<BuildOptions | undefined>()
    expectTypeOf(build).returns.resolves.toEqualTypeOf<BuildResult>()
    expectTypeOf(develop)
      .parameter(0)
      .toEqualTypeOf<DevelopOptions | undefined>()
    expectTypeOf(develop).returns.resolves.toEqualTypeOf<Server>()
    expectTypeOf<DevelopOptions>().not.toHaveProperty('outDir')
    expectTypeOf(preview)
      .parameter(0)
      .toEqualTypeOf<PreviewOptions | undefined>()
    expectTypeOf(preview).returns.resolves.toEqualTypeOf<Server>()
  })
})
