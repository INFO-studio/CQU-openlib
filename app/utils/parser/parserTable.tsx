import { Table, TableCell, TableRow } from '~/components/ui/table';
import type {
  MnTable,
  MnTableAlign,
  MnTableCell,
  MnTableRow,
} from '~/types/mdast';
import { renderNodes } from '~/utils/parser/index';

const parserTableCell = (
  mn: MnTableCell,
  tag: 'th' | 'td',
  align: MnTableAlign | undefined,
  index: number,
) => (
  <TableCell key={`cell-${index}`} tag={tag} align={align}>
    {renderNodes(mn.children)}
  </TableCell>
);

const parserTableRow = (
  mn: MnTableRow,
  rowIndex: number,
  align?: Array<'left' | 'right' | 'center' | null>,
) => {
  const isHeader = rowIndex === 0;
  return (
    <TableRow key={`row-${rowIndex}`}>
      {mn.children.map((cell, i) =>
        parserTableCell(cell, isHeader ? 'th' : 'td', align?.[i] ?? null, i),
      )}
    </TableRow>
  );
};

const parserTable = (mn: MnTable) => {
  const [headerRow, ...bodyRows] = mn.children;
  return (
    <Table
      head={headerRow ? parserTableRow(headerRow, 0, mn.align) : undefined}
    >
      {bodyRows.map((row, i) => parserTableRow(row, i + 1, mn.align))}
    </Table>
  );
};

export default parserTable;
