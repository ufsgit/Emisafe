const express = require('express');
const { body, param } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticateAdmin, requireRole } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// Users management is restricted to admins
router.use(authenticateAdmin, requireRole('admin'));

const idRules = [param('id').isInt().withMessage('Valid user ID required.'), handleValidationErrors];

const usernameRule = (optional = false) => {
  const chain = body('username');
  const base = optional ? chain.optional() : chain;
  return base
    .trim()
    .notEmpty()
    .withMessage('Username is required.')
    .matches(/^[a-zA-Z0-9._-]{2,64}$/)
    .withMessage('Username must be 2-64 characters using letters, numbers, dots, underscores, or hyphens.');
};

const createUserRules = [
  body('name').trim().notEmpty().withMessage('Name is required.'),
  usernameRule(false),
  body('password').notEmpty().withMessage('Password is required.'),
  body('role')
    .isIn(['admin', 'certification_manager', 'examiner', 'technical_coordinator'])
    .withMessage('Role must be admin, certification_manager, examiner or technical_coordinator.'),
  handleValidationErrors
];

const updateUserRules = [
  ...idRules,
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.'),
  usernameRule(true),
  body('password').optional().notEmpty().withMessage('Password cannot be empty.'),
  body('role')
    .optional()
    .isIn(['admin', 'certification_manager', 'examiner', 'technical_coordinator'])
    .withMessage('Role must be admin, certification_manager, examiner or technical_coordinator.'),
  handleValidationErrors
];

router.get('/', userController.listUsers);
router.post('/', createUserRules, userController.createUser);
router.patch('/:id', updateUserRules, userController.updateUser);
router.put('/:id/signature', idRules, userController.updateUserSignature);

module.exports = router;
