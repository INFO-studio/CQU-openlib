import type { MnListItem } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserListItem = (mn: MnListItem) => {
  if (typeof mn.checked === 'boolean') {
    return (
      <li className="list-none -ml-5 flex items-start gap-2">
        <input
          type="checkbox"
          checked={mn.checked}
          readOnly
          disabled
          aria-label={mn.checked ? '已完成' : '未完成'}
          className="mt-[0.3rem] size-3.5 shrink-0 appearance-auto accent-primary"
        />
        <div className="min-w-0 flex-1">{renderNodes(mn.children)}</div>
      </li>
    );
  }
  return <li>{renderNodes(mn.children)}</li>;
};
export default parserListItem;
