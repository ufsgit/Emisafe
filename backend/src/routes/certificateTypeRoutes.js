const express = require('express');
const { body, param } = require('express-validator');
const certificateTypeController = require('../controllers/certificateTypeController');
const { authenticateAdmin, requireRole } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(authenticateAdmin);

const typeValidationRules = [
  body('name').trim().notEmpty().withMessage('Scope name is required.'),
  body('accreditation_status')
    .optional()
    .isIn(['EIAC', 'Non-EIAC'])
    .withMessage("Accreditation status must be 'EIAC' or 'Non-EIAC'."),
  handleValidationErrors
];

const SCOPE_MANAGE_ROLES = ['admin', 'certification_manager', 'technical_coordinator'];

router.get('/', certificateTypeController.listCertificateTypes);
router.get('/:id', [param('id').isInt().withMessage('Valid ID required.'), handleValidationErrors], certificateTypeController.getCertificateTypeById);
// Technical Coordinator, Certification Manager, and Admin may add/edit scopes (Examiner is read-only for dropdowns)
router.post('/', requireRole(...SCOPE_MANAGE_ROLES), typeValidationRules, certificateTypeController.createCertificateType);
router.put('/:id', requireRole(...SCOPE_MANAGE_ROLES), [param('id').isInt().withMessage('Valid ID required.'), ...typeValidationRules], certificateTypeController.updateCertificateType);
router.patch('/:id/toggle-status', requireRole(...SCOPE_MANAGE_ROLES), [param('id').isInt().withMessage('Valid ID required.'), handleValidationErrors], certificateTypeController.toggleCertificateTypeStatus);

module.exports = router;

