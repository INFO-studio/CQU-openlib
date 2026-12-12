import { CollapseGroup } from '~/components/ui/collapse-group';
import type { MnCollapseGroup } from '~/types/mdast';
import { mdastText } from '~/utils/mdastText';
import { renderNodes } from '~/utils/parser/index';

const titleKey = (
  title: MnCollapseGroup['items'][number]['title'],
  index: number,
) => `${mdastText(title) || 'collapse'}-${index}`;

const parserCollapseGroup = (mn: MnCollapseGroup) => (
  <CollapseGroup
    items={mn.items.map((item, index) => ({
      key: titleKey(item.title, index),
      title: <>{renderNodes(item.title)}</>,
      children: <>{renderNodes(item.children)}</>,
    }))}
  />
);

export default parserCollapseGroup;
