const express = require('express');
const { body, param } = require('express-validator');
const employeeController = require('../controllers/employeeController');
const { authenticateAdmin, requireRole } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(authenticateAdmin);

const emiratesIdRule = body('emirates_id')
  .trim()
  .matches(/^784-\d{4}-\d{7}-\d$/)
  .withMessage('Emirates ID must match standard UAE format: 784-YYYY-XXXXXXX-X.');

const commonRules = [
  body('name').trim().notEmpty().withMessage('Candidate name is required.'),
  // email/phone/dob/nationality/designation are now optional
  body('email')
    .optional({ checkFalsy: true })
    .isEmail()
    .withMessage('A valid email address is required.')
    .normalizeEmail(),
  body('phone').optional({ checkFalsy: true }).trim(),
  emiratesIdRule,
  body('gender')
    .optional({ checkFalsy: true })
    .isIn(['Male', 'Female', 'Other'])
    .withMessage('Gender must be Male, Female, or Other.'),
  body('date_of_birth')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('Date of birth must be a valid date (YYYY-MM-DD).')
];

// Photo is mandatory when creating a candidate (handler always runs last)
const createEmployeeRules = [
  ...commonRules,
  body('photo').notEmpty().withMessage('Photo is required.'),
  handleValidationErrors
];

const updateEmployeeRules = [...commonRules, handleValidationErrors];

const idRule = [param('id').isInt().withMessage('Valid candidate ID required.'), handleValidationErrors];

const CANDIDATE_VIEW_EDIT_ROLES = ['admin', 'certification_manager', 'technical_coordinator'];

router.get('/', requireRole(...CANDIDATE_VIEW_EDIT_ROLES), employeeController.listEmployees);
// NOTE: lookup must be registered BEFORE '/:id' (Examiner uses exact Emirates ID lookup when issuing certificates)
router.get('/lookup', employeeController.lookupEmployee);
router.get('/:id', requireRole(...CANDIDATE_VIEW_EDIT_ROLES), idRule, employeeController.getEmployeeById);
// All staff roles (including Examiner and Technical Coordinator) may add new candidates
router.post('/', createEmployeeRules, employeeController.createEmployee);
// Viewing/editing existing candidates is allowed for Admin, Manager, and Technical Coordinator (not Examiner)
router.put('/:id', requireRole(...CANDIDATE_VIEW_EDIT_ROLES), [...idRule, ...updateEmployeeRules], employeeController.updateEmployee);
router.patch('/:id/toggle-status', requireRole('admin'), idRule, employeeController.toggleEmployeeStatus);
router.delete('/:id', requireRole('admin'), idRule, employeeController.deleteEmployee);

// Candidate documents (hidden from Examiner; deletion restricted to Admin)
router.get('/:id/documents', requireRole(...CANDIDATE_VIEW_EDIT_ROLES), idRule, employeeController.listDocuments);
router.post('/:id/documents', requireRole(...CANDIDATE_VIEW_EDIT_ROLES), idRule, employeeController.uploadDocuments);
router.delete('/:id/documents/:docId', requireRole('admin'), [
  param('id').isInt().withMessage('Valid candidate ID required.'),
  param('docId').isInt().withMessage('Valid document ID required.'),
  handleValidationErrors
], employeeController.deleteDocument);

module.exports = router;
