const express = require('express')
const authenticateToken = require('../middleware/authMiddleware')
const {
  createProjectTask,
  deleteTask,
  getTask,
  listProjectTasks,
  updateTask,
} = require('../controllers/taskController')

const router = express.Router()

router.post(
  '/projects/:projectId/tasks',
  authenticateToken,
  createProjectTask,
)
router.get(
  '/projects/:projectId/tasks',
  authenticateToken,
  listProjectTasks,
)
router.get('/tasks/:id', authenticateToken, getTask)
router.put('/tasks/:id', authenticateToken, updateTask)
router.delete('/tasks/:id', authenticateToken, deleteTask)

module.exports = router
