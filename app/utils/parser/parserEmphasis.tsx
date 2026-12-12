import type { MnEmphasis } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserEmphasis = (mn: MnEmphasis) => <em>{renderNodes(mn.children)}</em>;

export default parserEmphasis;
