/** Values shared between the pipeline steps. */

export const DEMO_USERS = {
  viewer: { email: 'mira.sommer@gruenhof.example', name: 'Mira Sommer', role: 'viewer' },
  admin: { email: 'jonas.feld@gruenhof.example', name: 'Jonas Feld', role: 'admin' },
} as const

export interface SeedResult {
  brandId: number
  templates: { id: number; name: string }[]
}

export interface PipelineState extends SeedResult {
  baseUrl: string
  password: string
  /** Temporary directory holding the staging copy, database and intermediate files */
  workDir: string
  /** The developer's checkout, where the results are written */
  repoDir: string
}
