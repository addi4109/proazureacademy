import { Router } from 'express'
import adminRoutes from './adminRoutes.js'
import authRoutes from './authRoutes.js'
import awardsRoutes from './awardsRoutes.js'
import executiveTeamRoutes from './executiveTeamRoutes.js'
import newsRoutes from './newsRoutes.js'
import partnersRoutes from './partnersRoutes.js'
import universitiesRoutes from './universitiesRoutes.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/admin', adminRoutes)
router.use('/executive-team', executiveTeamRoutes)
router.use('/awards-certificates', awardsRoutes)
router.use('/corporate-partners', partnersRoutes)
router.use('/nodal-universities', universitiesRoutes)
router.use('/news', newsRoutes)

export default router