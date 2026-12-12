import type { MnParagraph } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserParagraph = (mn: MnParagraph) => (
  <p className="my-[0.35rem]">{renderNodes(mn.children)}</p>
);

export default parserParagraph;
