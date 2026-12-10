const express = require('express')
const authenticateToken = require('../middleware/authMiddleware')
const {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} = require('../controllers/projectController')

const router = express.Router()

router.use(authenticateToken)
router.post('/', createProject)
router.get('/', listProjects)
router.get('/:id', getProject)
router.put('/:id', updateProject)
router.delete('/:id', deleteProject)

module.exports = router
