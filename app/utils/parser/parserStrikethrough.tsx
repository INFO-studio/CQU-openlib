import type { MnStrikethrough } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserStrikethrough = (mn: MnStrikethrough) => (
  <del className="text-muted line-through">{renderNodes(mn.children)}</del>
);
export default parserStrikethrough;
