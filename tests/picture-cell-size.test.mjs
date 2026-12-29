import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
});
after(() => server.close());
const { applyColumnSlots } = await server.ssrLoadModule(
  '/src/components/table-entity/utils/column-slots.ts',
);

const column = (cellProps) => ({
  title: '图集',
  dataKey: 'pictures',
  key: 'pictures',
  type: 'picture',
  ...(cellProps ? { cellProps } : {}),
});

function renderPictureCell(col, getRowHeight) {
  const [prepared] = applyColumnSlots(
    [col],
    {},
    {
      expandedKeys: new Set(),
      onToggle: () => {},
      rowKey: 'id',
      ...(getRowHeight ? { getRowHeight } : {}),
    },
  );
  const wrapper = prepared.cellRenderer({
    rowData: { pictures: ['a.png', 'b.png'] },
    cellData: ['a.png', 'b.png'],
    column: prepared,
    rowIndex: 0,
  });
  return Array.isArray(wrapper.children)
    ? wrapper.children[0].props
    : wrapper.children.props;
}

test('picture cells size thumbnails to the row height when no size is set', () => {
  assert.equal(
    renderPictureCell(column(), () => 40).imageListProps.size,
    24,
    'row 40 minus the 8px cell padding on both sides',
  );
  assert.equal(renderPictureCell(column(), () => 88).imageListProps.size, 72);
  assert.equal(
    renderPictureCell(column(), () => 24).imageListProps.size,
    20,
    'small rows keep a usable minimum',
  );
});

test('explicit picture sizes win over the row height and survive without it', () => {
  assert.deepEqual(
    renderPictureCell(column({ size: 56 }), () => 40).imageListProps,
    {},
  );
  assert.equal(
    renderPictureCell(column({ imageListProps: { size: 30 } }), () => 40)
      .imageListProps.size,
    30,
  );
  assert.deepEqual(renderPictureCell(column(), undefined).imageListProps, {});
});
