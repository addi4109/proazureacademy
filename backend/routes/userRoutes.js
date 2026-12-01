import { Router } from 'express'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { deleteUser, listUsers, setUserActive } from '../controllers/userController.js'

const router = Router()

router.use(requireAdmin)

router.get('/', listUsers)
router.delete('/:source/:id', deleteUser)
router.post('/:source/:id/deactivate', setUserActive(false))
router.post('/:source/:id/activate', setUserActive(true))

export default router
