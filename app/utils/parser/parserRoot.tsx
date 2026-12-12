import type { MnRoot } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserRoot = (mn: MnRoot) => (
  <div className="docs-prose">{renderNodes(mn.children)}</div>
);

export default parserRoot;
