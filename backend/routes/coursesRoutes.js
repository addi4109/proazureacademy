import { Router } from 'express'
import { createCourse, deleteCourse, getCourse, listCourses, updateCourse } from '../controllers/coursesController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { uploadCourseAssets } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listCourses)
router.get('/:id', publicReadCache(), getCourse)
router.post('/', requireAdmin, uploadCourseAssets.any(), createCourse)
router.put('/:id', requireAdmin, uploadCourseAssets.any(), updateCourse)
router.delete('/:id', requireAdmin, deleteCourse)

export default router
