import Admonition from '~/components/ui/admonition';
import type { MnAdmonition } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserAdmonition = (mn: MnAdmonition) => {
  const hasTitle = Boolean(mn.title?.length);
  const hasContent = Boolean(mn.children?.length);

  return (
    <Admonition
      type={mn.admonitionType}
      title={hasTitle ? renderNodes(mn.title) : undefined}
      collapse={mn.collapse}
    >
      {hasContent ? renderNodes(mn.children) : undefined}
    </Admonition>
  );
};

export default parserAdmonition;
