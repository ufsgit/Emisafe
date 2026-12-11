/**
 * Helpers shared by the certificate print (A4) and alternate format documents.
 * These views are client-rendered only (admin/** is RenderMode.Client),
 * but every browser global access is still guarded for safety.
 */

export interface CertificateDocument {
  id: number | null;
  number: string;
  workOrder: string;
  workOrderDisplay: string;
  workOrderCardDisplay: string;
  scope: string;
  cardScope: string;
  scopeRemarks: string;
  accreditation: string;
  company: string;
  issueDate: string | null;
  expiryDate: string | null;
  status: string;
  approval: string;
  candidateName: string;
  candidateGender: string;
  candidateSalutationName: string;
  candidatePhoto: string;
  emiratesId: string;
  emiratesIdFormatted: string;
  emiratesIdMasked: string;
  examinerName: string;
  examinerUsername: string;
  examinerSignature: string;
  managerName: string;
  managerUsername: string;
  managerSignature: string;
}

/**
 * Formats an Emirates ID as XXX-XXXX-XXXXXXX-X when 15 digits are present.
 */
export function formatEmiratesId(value?: string | null): string {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 15) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 14)}-${digits.slice(14, 15)}`;
  }
  return raw;
}

/**
 * Formats Work Order No as XX/XXX (matching WOR-XX/XXX/DDMM-XX-C1).
 */
export function formatWorkOrderNo(
  workOrder?: string | null,
  certNumber?: string | null,
  issueDate?: string | null
): string {
  const wo = String(workOrder || '').trim();
  if (wo && wo.includes('/')) {
    return wo;
  }

  const certMatch = /^WOR-(\d{2}\/[^/]+)\//i.exec(String(certNumber || '').trim());
  if (certMatch) {
    return certMatch[1];
  }

  if (wo) {
    const isoYear = /^(\d{4})/.exec(String(issueDate || '').trim());
    if (isoYear) {
      return `${isoYear[1].slice(-2)}/${wo}`;
    }
    if (issueDate) {
      const parsed = new Date(issueDate);
      if (!Number.isNaN(parsed.getTime())) {
        return `${String(parsed.getFullYear()).slice(-2)}/${wo}`;
      }
    }
    return wo;
  }

  return '—';
}

/**
 * Formats Work Order No for the ID Card as WOR-XX/XXX (e.g. WOR-26/1433).
 */
export function formatWorkOrderCardNo(
  workOrder?: string | null,
  certNumber?: string | null,
  issueDate?: string | null
): string {
  const certMatch = /^(WOR-\d{2}\/[^/]+)\//i.exec(String(certNumber || '').trim());
  if (certMatch) {
    return certMatch[1].toUpperCase();
  }
  const wo = String(workOrder || '').trim();
  if (/^WOR-/i.test(wo)) {
    return wo.toUpperCase();
  }
  const base = formatWorkOrderNo(workOrder, certNumber, issueDate);
  return base === '—' ? '—' : `WOR-${base}`;
}

/**
 * Formats candidate name with salutation (MR./MS.) in uppercase unless already prefixed.
 */
export function formatCandidateSalutationName(
  name?: string | null,
  gender?: string | null
): string {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '—';
  if (/^(MR|MRS|MS|MISS|DR|ENG)\.?\s+/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const prefix = /^f(emale)?$/i.test(String(gender || '').trim()) ? 'MS.' : 'MR.';
  return `${prefix} ${trimmed.toUpperCase()}`;
}

/**
 * Converts scope wording for ID cards: replaces "Operations" with "Operator"
 * (applies to both standard and custom/manual scopes).
 */
export function formatCardScope(scope?: string | null): string {
  const raw = String(scope || '').trim();
  if (!raw) return '';
  return raw.replace(/\boperations\b/gi, 'Operator');
}

/**
 * Emirates ID masked to the first 7 and last 3 digits,
 * e.g. 7841988•••••671.
 */
export function maskEmiratesId(value?: string | null): string {
  if (!value) return '—';
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 10) {
    // Too short to mask meaningfully — show the middle hidden anyway.
    if (digits.length < 6) return value;
    return digits.slice(0, 3) + '•'.repeat(Math.max(1, digits.length - 6)) + digits.slice(-3);
  }
  return digits.slice(0, 7) + '•'.repeat(digits.length - 10) + digits.slice(-3);
}

/** Plain verification URL so a phone camera opens it directly. */
export function buildVerifyUrl(certNumber: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  return `${origin}/#/?certificate=${encodeURIComponent(certNumber)}`;
}

/** QR data URL for the verification URL (browser only). */
export async function makeVerifyQrDataUrl(certNumber: string): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toDataURL(buildVerifyUrl(certNumber), {
    width: 260,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF'
    }
  });
}

/** Normalizes `GET /api/certificates/:id` responses into the document model. */
export function toCertificateDocument(res: any): CertificateDocument | null {
  const c = res?.data?.certificate ?? res?.data ?? null;
  if (!c || (!c.certificate_number && !c.scope_name)) return null;

  const emp = c.employee || {};
  const emiratesId =
    c.employee_emirates_id ?? emp.emirates_id ?? c.emirates_id ?? '';
  const candidateName = c.employee_name || emp.name || '';
  const candidateGender = c.employee_gender || emp.gender || '';
  const certNumber = c.certificate_number || '';
  const scope = c.scope_name || c.certificate_type_name || c.scope || '';

  return {
    id: c.id ?? null,
    number: certNumber,
    workOrder: c.work_order || '',
    workOrderDisplay: formatWorkOrderNo(c.work_order, certNumber, c.issue_date),
    workOrderCardDisplay: formatWorkOrderCardNo(c.work_order, certNumber, c.issue_date),
    scope,
    cardScope: formatCardScope(scope),
    scopeRemarks: c.scope_remarks || '',
    accreditation: c.accreditation_status || '',
    company: c.company_name || c.employee_company || emp.company || '',
    issueDate: c.issue_date || null,
    expiryDate: c.expiry_date || null,
    status: c.status || '',
    approval: c.approval_status || '',
    candidateName,
    candidateGender,
    candidateSalutationName: formatCandidateSalutationName(candidateName, candidateGender),
    candidatePhoto: c.employee_photo || c.photo || emp.photo || '',
    emiratesId,
    emiratesIdFormatted: formatEmiratesId(emiratesId),
    emiratesIdMasked: c.emirates_id_masked || maskEmiratesId(emiratesId),
    examinerName: c.examiner_name || '',
    examinerUsername: c.examiner_username || '',
    examinerSignature: c.examiner_signature || '',
    managerName: c.manager_name || '',
    managerUsername: c.manager_username || '',
    managerSignature: c.manager_signature || ''
  };
}
