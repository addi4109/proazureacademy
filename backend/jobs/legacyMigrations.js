import { migrateLegacyNameOnlyProfiles } from '../controllers/instituteController.js'
import { ensureInstituteIds } from '../services/instituteIdService.js'

export async function runLegacyMigrations() {
  await migrateLegacyNameOnlyProfiles()
  await ensureInstituteIds()
}
