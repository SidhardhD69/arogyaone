export const ADMIN_BFF_BASE = process.env.ADMIN_BFF_BASE_URL ?? 'http://localhost:3000';
export const ADMIN_ACTOR_ID = process.env.ADMIN_ACTOR_ID ?? 'admin-demo';
export const ADMIN_ACTOR_ROLE = process.env.ADMIN_ACTOR_ROLE ?? 'OPS';

export const adminHeaders = {
  'x-admin-id': ADMIN_ACTOR_ID,
  'x-admin-role': ADMIN_ACTOR_ROLE
};
