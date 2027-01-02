import type { Team, TeamActivity, TeamMember } from '../src/lib/teams.ts';

function id(last: string): string {
  return `01938c2e-0000-7000-8000-0000000000${last}`;
}

const made = '2026-10-12T10:30:00.000Z';
const times = { joinedAt: made, createdAt: made, updatedAt: made };

export const rondo: Team = {
  id: id('f1'),
  shortId: 'k7qp4dxm',
  name: 'El Rondo',
  memberCount: 3,
  role: 'admin',
  ...times,
};

export const village: Team = {
  id: id('f2'),
  shortId: 'm3t8wz2c',
  name: 'Los del pueblo',
  memberCount: 1,
  role: 'owner',
  ...times,
};

export const rondoMembers: readonly TeamMember[] = [
  { id: id('91'), name: 'Bea Sanz', role: 'owner', you: false, joinedAt: made },
  { id: id('92'), name: 'Ada Lovelace', role: 'admin', you: true, joinedAt: made },
  { id: id('93'), name: 'Javi Ruiz', role: 'member', you: false, joinedAt: made },
];

export const rondoMade: TeamActivity = {
  id: id('81'),
  kind: 'team_made',
  by: 'Bea Sanz',
  createdAt: made,
};
