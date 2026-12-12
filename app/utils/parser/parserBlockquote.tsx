import { Blockquote } from '~/components/ui/blockquote';
import type { MnBlockquote } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserBlockquote = (mn: MnBlockquote) => (
  <Blockquote>{renderNodes(mn.children)}</Blockquote>
);

export default parserBlockquote;
