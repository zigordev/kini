import { randomInt } from 'node:crypto';

const characters = '23456789bcdfghjkmnpqrstvwxyz';
const length = 8;

export type NewShortId = () => string;

export function newShortId(): string {
  return Array.from({ length }, () => characters.charAt(randomInt(characters.length))).join('');
}
