// Student-only role helpers for University Resource Hub (URH).
// Every account is a student; content can only be managed by the student who owns it.

export const ROLES = {
  STUDENT: 'student',
};

export const ROLE_META = {
  [ROLES.STUDENT]: {
    label: 'Student',
    badgeClass: 'role-student',
    description: 'Upload academic/general/research resources, like, favorite, comment, reply, and ask/answer questions.',
  },
};

export function normalizeRole() {
  return ROLES.STUDENT;
}

export function canManageContent(userProfile, currentUid, item) {
  if (!userProfile || !currentUid || !item) return false;
  if (userProfile.accountStatus === 'suspended' || userProfile.accountStatus === 'banned') {
    return false;
  }
  const ownerId = item.ownerId || item.uploadedById || item.askedById || item.userId;
  return ownerId === currentUid;
}
