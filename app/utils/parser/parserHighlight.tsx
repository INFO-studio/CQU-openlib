import { Mark } from '~/components/ui/mark';
import type { MnHighlight } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserHighlight = (mn: MnHighlight) => (
  <Mark tone={mn.tone}>{renderNodes(mn.children)}</Mark>
);

export default parserHighlight;
