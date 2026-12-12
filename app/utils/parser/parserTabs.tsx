import { Tabs } from '~/components/ui/tabs';
import type { MnTabs } from '~/types/mdast';
import { mdastText } from '~/utils/mdastText';
import { renderNodes } from '~/utils/parser/index';

const titleKey = (title: MnTabs['items'][number]['title'], index: number) =>
  `${mdastText(title) || 'tab'}-${index}`;

const parserTabs = (mn: MnTabs) => {
  const items = (mn.items ?? []).map((item, i) => ({
    key: titleKey(item.title, i),
    title: <>{renderNodes(item.title)}</>,
    children: <>{renderNodes(item.children)}</>,
  }));
  return <Tabs items={items} />;
};

export default parserTabs;
