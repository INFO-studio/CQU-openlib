import type { MnFootnoteDefinition, MnFootnoteReference } from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';
import { encodeFootnoteId } from '~/utils/remark/remarkFootnoteIds';

export const parserFootnoteReference = (mn: MnFootnoteReference) => {
  const safeId = encodeFootnoteId(mn.identifier);
  const label = mn.label ?? mn.identifier;
  return (
    <sup>
      <a
        href={`#fn-${safeId}`}
        id={mn.refId ?? `fnref-${safeId}`}
        className="font-semibold text-primary no-underline"
      >
        {label}
      </a>
    </sup>
  );
};

export const parserFootnoteDefinition = (mn: MnFootnoteDefinition) => {
  const safeId = encodeFootnoteId(mn.identifier);
  const label = mn.label ?? mn.identifier;
  return (
    <aside
      className="my-2 flex items-start gap-[0.4rem] border-t border-line pt-2 text-sm text-muted"
      id={`fn-${safeId}`}
    >
      <span>{label}.</span>
      <div className="min-w-0 flex-1">{renderNodes(mn.children)}</div>
      <a
        href={`#fnref-${safeId}`}
        aria-label="返回正文"
        className="text-primary no-underline"
      >
        ↩
      </a>
    </aside>
  );
};
