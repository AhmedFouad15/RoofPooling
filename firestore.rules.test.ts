/**
 * SolPool Firestore Security Rules Verification Suite (Phase 0 TDD)
 * Validates all 12 "Dirty Dozen" adversarial payloads against /users/{userId}.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create blocked',
    operation: 'create',
    path: '/users/userA',
    auth: null,
    payload: {
      uid: 'userA',
      displayName: 'Anon',
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email write blocked',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: false },
    payload: {
      uid: 'userA',
      displayName: 'Unverified User',
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user profile read blocked',
    operation: 'get',
    path: '/users/userB',
    auth: { uid: 'userA', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Users collection listing blocked',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing via mismatched uid field blocked',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      uid: 'userB',
      displayName: 'Spoofer',
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-user document creation blocked',
    operation: 'create',
    path: '/users/userB',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      uid: 'userA',
      displayName: 'Attacker',
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow field (isAdmin) injection blocked',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      uid: 'userA',
      displayName: 'Shadow',
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID poisoning blocked',
    operation: 'create',
    path: '/users/bad$id!chars',
    auth: { uid: 'bad$id!chars', emailVerified: true },
    payload: {
      uid: 'bad$id!chars',
      displayName: 'BadId',
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized displayName (>100 chars) blocked',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      uid: 'userA',
      displayName: 'A'.repeat(5000),
      role: 'solar_company',
      onboardingCompleted: false,
      onboardingStep: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid role enum & out-of-range onboardingStep blocked',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      role: 'superadmin',
      onboardingStep: 999,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable createdAt tampering blocked',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client-forged updatedAt timestamp blocked',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', emailVerified: true },
    payload: {
      role: 'developer',
      updatedAt: '2099-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
];
