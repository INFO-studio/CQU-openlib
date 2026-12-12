import type { MnStrong } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserStrong = (mn: MnStrong) => (
  <strong>{renderNodes(mn.children)}</strong>
);
export default parserStrong;
