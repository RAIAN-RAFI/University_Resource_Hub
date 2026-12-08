// Single-Admin RBAC System for University Resource Hub (URH)
// Strictly ONLY two roles: 'admin' and 'student'.

export const ROLES = {
  ADMIN: 'admin',
  STUDENT: 'student',
};

export const ROLE_META = {
  [ROLES.ADMIN]: {
    label: 'Admin',
    badgeClass: 'role-admin',
    description: 'Full platform control: users, academic hierarchy, general topics, research papers, routines, announcements, reports, and audit logs.',
  },
  [ROLES.STUDENT]: {
    label: 'Student',
    badgeClass: 'role-student',
    description: 'Upload academic/general/research resources, like, favorite, comment, reply, ask/answer questions, and report issues.',
  },
};

export function normalizeRole(role) {
  if (String(role || '').toLowerCase().trim() === ROLES.ADMIN) {
    return ROLES.ADMIN;
  }
  return ROLES.STUDENT;
}

export function isAdminRole(userProfile) {
  if (!userProfile) return false;
  if (userProfile.accountStatus === 'suspended' || userProfile.accountStatus === 'banned') {
    return false;
  }
  return normalizeRole(userProfile.role) === ROLES.ADMIN;
}

export function canManageContent(userProfile, currentUid, item) {
  if (!userProfile || !currentUid || !item) return false;
  if (userProfile.accountStatus === 'suspended' || userProfile.accountStatus === 'banned') {
    return false;
  }
  if (isAdminRole(userProfile)) return true;
  const ownerId = item.ownerId || item.uploadedById || item.askedById || item.userId;
  return ownerId === currentUid;
}

export const REPORT_REASONS = [
  'Spam',
  'Incorrect information',
  'Duplicate content',
  'Broken link',
  'Copyright issue',
  'Inappropriate content',
  'Misleading content',
  'Other',
];

export const REPORT_STATUSES = ['Pending', 'Under Review', 'Resolved', 'Rejected'];
