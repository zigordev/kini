'use client';

import { createContext, type ReactNode, useContext } from 'react';

const Drawn = createContext(0);

export interface DrawnAtProps {
  readonly time: number;
  readonly children: ReactNode;
}

export function DrawnAt({ time, children }: DrawnAtProps) {
  return <Drawn value={time}>{children}</Drawn>;
}

export function useDrawnAt(): number {
  return useContext(Drawn);
}
