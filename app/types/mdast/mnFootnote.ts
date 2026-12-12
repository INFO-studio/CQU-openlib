import type { Mn } from '.';

export type MnFootnoteReference = {
  type: 'footnoteReference';
  identifier: string;
  label?: string | null;
  refId?: string;
};

export type MnFootnoteDefinition = {
  type: 'footnoteDefinition';
  identifier: string;
  label?: string | null;
  children: Mn[];
};
