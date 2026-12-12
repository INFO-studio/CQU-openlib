import type { MnDelete } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserDelete = (mn: MnDelete) => (
  <del className="text-muted line-through">{renderNodes(mn.children)}</del>
);

export default parserDelete;
