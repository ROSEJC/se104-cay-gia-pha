import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGraphAdjacency,
  buildTreeHierarchy,
  computeLineageIds,
  deriveGraphStats,
  findUnrenderedSpouseLinks,
  type TreeNodeUnit,
} from '../../src/utils/treeGraph.js';
import { DETAIL_METRICS, layoutUnit, type UnitLayout } from '../../src/utils/treeLayout.js';
import type { GraphLink } from '../../src/services/memberApi.js';
import type { ThanhVien } from '../../src/types/models.js';

function makeMember(overrides: Partial<ThanhVien> & { maThanhVien: string }): ThanhVien {
  return {
    maCayGiaPha: 'CGP01',
    maThanhVienCu: null,
    maLoaiQuanHe: null,
    maCha: null,
    maMe: null,
    ngayPhatSinh: '1950-01-01',
    hoTen: overrides.maThanhVien,
    gioiTinh: 'Nam',
    ngayGioSinh: '1950-01-01T08:00',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN01',
    diaChi: '',
    doi: 1,
    trangThai: 'Còn sống',
    ...overrides,
  };
}

function collectOrder(units: TreeNodeUnit[]): string[] {
  const result: string[] = [];
  const walk = (u: TreeNodeUnit) => {
    result.push(`${u.primary.maThanhVien}[${u.spouses.map((s) => s.maThanhVien).join(',')}]`);
    for (const c of u.children) walk(c);
  };
  for (const r of units) walk(r);
  return result;
}

test('buildTreeHierarchy keeps deterministic order regardless of input array shuffling', () => {
  const members: ThanhVien[] = [
    makeMember({ maThanhVien: 'TV001', hoTen: 'Tổ', doi: 1, ngayGioSinh: '1920-01-01T08:00' }),
    makeMember({
      maThanhVien: 'TV002',
      hoTen: 'Vợ Tổ',
      gioiTinh: 'Nữ',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH02',
      doi: 1,
      ngayGioSinh: '1922-01-01T08:00',
    }),
    makeMember({
      maThanhVien: 'TV003',
      hoTen: 'Con A',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
      maCha: 'TV001',
      maMe: 'TV002',
      doi: 2,
      ngayGioSinh: '1950-05-01T08:00',
    }),
    makeMember({
      maThanhVien: 'TV004',
      hoTen: 'Con B (cùng ngày sinh)',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
      maCha: 'TV001',
      maMe: 'TV002',
      doi: 2,
      ngayGioSinh: '1950-05-01T08:00',
    }),
  ];
  const links: GraphLink[] = [
    { source: 'TV001', target: 'TV002', type: 'spouse' },
    { source: 'TV001', target: 'TV003', type: 'parent-child' },
    { source: 'TV002', target: 'TV003', type: 'parent-child' },
    { source: 'TV001', target: 'TV004', type: 'parent-child' },
    { source: 'TV002', target: 'TV004', type: 'parent-child' },
  ];

  const orderForward = collectOrder(buildTreeHierarchy(members, links));
  const orderReversed = collectOrder(
    buildTreeHierarchy([...members].reverse(), [...links].reverse())
  );

  assert.deepEqual(orderForward, orderReversed);
  assert.deepEqual(orderForward, ['TV001[TV002]', 'TV003[]', 'TV004[]']);

  // Editing TV003's name/address preserves full tree layout order
  const edited = members.map((m) =>
    m.maThanhVien === 'TV003' ? { ...m, hoTen: 'Con A (đã sửa)', diaChi: 'Huế' } : m
  );
  assert.deepEqual(collectOrder(buildTreeHierarchy(edited, links)), orderForward);
});

test('buildTreeHierarchy does not drop partners on bidirectional spouse records', () => {
  const members: ThanhVien[] = [
    makeMember({
      maThanhVien: 'TV001',
      maThanhVienCu: 'TV002',
      maLoaiQuanHe: 'LQH02',
      doi: 1,
      ngayGioSinh: '1930-01-01T08:00',
    }),
    makeMember({
      maThanhVien: 'TV002',
      gioiTinh: 'Nữ',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH02',
      doi: 1,
      ngayGioSinh: '1932-01-01T08:00',
    }),
    makeMember({
      maThanhVien: 'TV003',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
      maCha: 'TV001',
      maMe: 'TV002',
      doi: 2,
      ngayGioSinh: '1960-01-01T08:00',
    }),
  ];
  const links: GraphLink[] = [
    { source: 'TV001', target: 'TV002', type: 'spouse' },
    { source: 'TV001', target: 'TV003', type: 'parent-child' },
    { source: 'TV002', target: 'TV003', type: 'parent-child' },
  ];

  const forest = buildTreeHierarchy(members, links);
  assert.equal(forest.length, 1);
  assert.equal(forest[0].primary.maThanhVien, 'TV001');
  assert.deepEqual(
    forest[0].spouses.map((s) => s.maThanhVien),
    ['TV002']
  );
  assert.deepEqual(
    forest[0].children.map((c) => c.primary.maThanhVien),
    ['TV003']
  );
});

test('computeLineageIds includes ancestors, descendants, and direct spouses only', () => {
  const members: ThanhVien[] = [
    makeMember({ maThanhVien: 'G1', doi: 1 }),
    makeMember({ maThanhVien: 'G1S', gioiTinh: 'Nữ', doi: 1, maThanhVienCu: 'G1', maLoaiQuanHe: 'LQH02' }),
    makeMember({ maThanhVien: 'G2A', doi: 2, maCha: 'G1', maMe: 'G1S', maThanhVienCu: 'G1', maLoaiQuanHe: 'LQH01' }),
    makeMember({ maThanhVien: 'G2AS', gioiTinh: 'Nữ', doi: 2, maThanhVienCu: 'G2A', maLoaiQuanHe: 'LQH02' }),
    makeMember({ maThanhVien: 'G2B', doi: 2, maCha: 'G1', maMe: 'G1S', maThanhVienCu: 'G1', maLoaiQuanHe: 'LQH01' }),
    makeMember({ maThanhVien: 'G3', doi: 3, maCha: 'G2A', maMe: 'G2AS', maThanhVienCu: 'G2A', maLoaiQuanHe: 'LQH01' }),
  ];
  const links: GraphLink[] = [
    { source: 'G1', target: 'G1S', type: 'spouse' },
    { source: 'G1', target: 'G2A', type: 'parent-child' },
    { source: 'G1S', target: 'G2A', type: 'parent-child' },
    { source: 'G2A', target: 'G2AS', type: 'spouse' },
    { source: 'G1', target: 'G2B', type: 'parent-child' },
    { source: 'G1S', target: 'G2B', type: 'parent-child' },
    { source: 'G2A', target: 'G3', type: 'parent-child' },
    { source: 'G2AS', target: 'G3', type: 'parent-child' },
    // Duplicate & self/missing edges must be ignored cleanly
    { source: 'G1', target: 'G2A', type: 'parent-child' },
    { source: 'G2A', target: 'G2A', type: 'parent-child' },
    { source: 'MISSING', target: 'G2A', type: 'parent-child' },
  ];

  const byId = new Map(members.map((m) => [m.maThanhVien, m]));
  const adj = buildGraphAdjacency(members, links);
  const lineage = computeLineageIds('G2A', adj, byId);

  assert.deepEqual([...lineage!].sort(), ['G1', 'G1S', 'G2A', 'G2AS', 'G3']);
  assert.equal(computeLineageIds('MISSING', adj, byId), null);
});

test('buildTreeHierarchy & computeLineageIds process 300 nodes well under 2 seconds', () => {
  const members: ThanhVien[] = [];
  const links: GraphLink[] = [];
  members.push(makeMember({ maThanhVien: 'N0', doi: 1, ngayGioSinh: '1900-01-01T08:00' }));
  for (let i = 1; i < 300; i++) {
    const parentIdx = Math.floor((i - 1) / 3);
    const parentId = `N${parentIdx}`;
    const id = `N${i}`;
    const doi = members[parentIdx].doi + 1;
    members.push(
      makeMember({
        maThanhVien: id,
        doi,
        maThanhVienCu: parentId,
        maLoaiQuanHe: 'LQH01',
        maCha: parentId,
        ngayGioSinh: `${1900 + doi * 20}-01-${String((i % 28) + 1).padStart(2, '0')}T08:00`,
      })
    );
    links.push({ source: parentId, target: id, type: 'parent-child' });
  }

  const start = performance.now();
  const byId = new Map(members.map((m) => [m.maThanhVien, m]));
  const adj = buildGraphAdjacency(members, links);
  const forest = buildTreeHierarchy(members, links, adj);
  const stats = deriveGraphStats(members);
  const lineage = computeLineageIds('N250', adj, byId);
  const elapsed = performance.now() - start;

  assert.equal(forest.length, 1);
  assert.equal(stats.total, 300);
  assert.ok(lineage && lineage.has('N0') && lineage.has('N250'));
  assert.ok(elapsed < 2000, `Expected <2000ms, got ${elapsed.toFixed(1)}ms`);
});

test('multigeneration cross-branch spouses keep every node once and report unrendered spouse edge', () => {
  const members: ThanhVien[] = [
    makeMember({ maThanhVien: 'R1', doi: 1, ngayGioSinh: '1920-01-01T08:00' }),
    makeMember({
      maThanhVien: 'R1S',
      gioiTinh: 'Nữ',
      doi: 1,
      maThanhVienCu: 'R1',
      maLoaiQuanHe: 'LQH02',
      ngayGioSinh: '1922-01-01T08:00',
    }),
    // Two bloodline branches under R1/R1S
    makeMember({
      maThanhVien: 'B1',
      doi: 2,
      maThanhVienCu: 'R1',
      maLoaiQuanHe: 'LQH01',
      maCha: 'R1',
      maMe: 'R1S',
      ngayGioSinh: '1948-01-01T08:00',
    }),
    makeMember({
      maThanhVien: 'B2',
      doi: 2,
      maThanhVienCu: 'R1',
      maLoaiQuanHe: 'LQH01',
      maCha: 'R1',
      maMe: 'R1S',
      ngayGioSinh: '1950-01-01T08:00',
    }),
    // Generation 3: both C1 and C2 have recorded parents in separate branches AND marry each other
    makeMember({
      maThanhVien: 'C1',
      doi: 3,
      maThanhVienCu: 'B1',
      maLoaiQuanHe: 'LQH01',
      maCha: 'B1',
      ngayGioSinh: '1975-03-01T08:00',
    }),
    makeMember({
      maThanhVien: 'C2',
      gioiTinh: 'Nữ',
      doi: 3,
      maThanhVienCu: 'B2',
      maLoaiQuanHe: 'LQH01',
      maCha: 'B2',
      ngayGioSinh: '1977-06-01T08:00',
    }),
  ];
  const links: GraphLink[] = [
    { source: 'R1', target: 'R1S', type: 'spouse' },
    { source: 'R1', target: 'B1', type: 'parent-child' },
    { source: 'R1S', target: 'B1', type: 'parent-child' },
    { source: 'R1', target: 'B2', type: 'parent-child' },
    { source: 'R1S', target: 'B2', type: 'parent-child' },
    { source: 'B1', target: 'C1', type: 'parent-child' },
    { source: 'B2', target: 'C2', type: 'parent-child' },
    { source: 'C1', target: 'C2', type: 'spouse' },
  ];

  const forest = buildTreeHierarchy(members, links);
  const renderedIds: string[] = [];
  const walk = (u: TreeNodeUnit) => {
    renderedIds.push(u.primary.maThanhVien);
    for (const sp of u.spouses) renderedIds.push(sp.maThanhVien);
    for (const ch of u.children) walk(ch);
  };
  for (const r of forest) walk(r);

  // Every node rendered exactly once (no drops, no duplicates)
  assert.equal(renderedIds.length, members.length);
  assert.deepEqual([...renderedIds].sort(), members.map((m) => m.maThanhVien).sort());

  // Inline spouse R1-R1S is excluded; cross-branch spouse C1-C2 is returned explicitly
  const unrendered = findUnrenderedSpouseLinks(forest, links);
  assert.deepEqual(unrendered, [{ source: 'C1', target: 'C2', type: 'spouse' }]);

  // Lineage highlighting still connects cross-branch spouses
  const byId = new Map(members.map((m) => [m.maThanhVien, m]));
  const adj = buildGraphAdjacency(members, links);
  const lineage = computeLineageIds('C1', adj, byId);
  assert.ok(lineage?.has('C1') && lineage?.has('C2') && lineage?.has('B1') && lineage?.has('R1'));
});

test('add and edit (birth date & parent anchor) keep parent/connector placement accurate', () => {
  const initialMembers: ThanhVien[] = [
    makeMember({ maThanhVien: 'P1', doi: 1, ngayGioSinh: '1950-01-01T08:00' }),
    makeMember({ maThanhVien: 'P2', doi: 1, ngayGioSinh: '1955-01-01T08:00' }),
    makeMember({
      maThanhVien: 'K1',
      doi: 2,
      maThanhVienCu: 'P1',
      maLoaiQuanHe: 'LQH01',
      maCha: 'P1',
      ngayGioSinh: '1980-01-01T08:00',
    }),
    makeMember({
      maThanhVien: 'K2',
      doi: 2,
      maThanhVienCu: 'P1',
      maLoaiQuanHe: 'LQH01',
      maCha: 'P1',
      ngayGioSinh: '1985-01-01T08:00',
    }),
  ];
  const initialLinks: GraphLink[] = [
    { source: 'P1', target: 'K1', type: 'parent-child' },
    { source: 'P1', target: 'K2', type: 'parent-child' },
  ];
  assert.deepEqual(collectOrder(buildTreeHierarchy(initialMembers, initialLinks)), [
    'P1[]',
    'K1[]',
    'K2[]',
    'P2[]',
  ]);

  // Edit K2 birth date to earlier than K1 -> reorders cleanly under P1
  const editedDob = initialMembers.map((m) =>
    m.maThanhVien === 'K2' ? { ...m, ngayGioSinh: '1978-01-01T08:00' } : m
  );
  assert.deepEqual(collectOrder(buildTreeHierarchy(editedDob, initialLinks)), [
    'P1[]',
    'K2[]',
    'K1[]',
    'P2[]',
  ]);

  // Re-parent K2 to P2 -> moves cleanly with zero duplicate/lost nodes
  const reparentedMembers = editedDob.map((m) =>
    m.maThanhVien === 'K2' ? { ...m, maThanhVienCu: 'P2', maCha: 'P2' } : m
  );
  const reparentedLinks: GraphLink[] = [
    { source: 'P1', target: 'K1', type: 'parent-child' },
    { source: 'P2', target: 'K2', type: 'parent-child' },
  ];
  assert.deepEqual(collectOrder(buildTreeHierarchy(reparentedMembers, reparentedLinks)), [
    'P1[]',
    'K1[]',
    'P2[]',
    'K2[]',
  ]);
});

/** Cây từ các dòng [mã, đời, cha, mẹ] cho con và [mã, đời, người kết hôn cùng, năm cưới] cho vợ chồng. */
function layoutOf(
  children: Array<[id: string, doi: number, cha: string | null, me: string | null]>,
  marriages: Array<[id: string, doi: number, partner: string, year: number]>
) {
  const members = [
    ...children.map(([maThanhVien, doi, maCha, maMe], i) =>
      makeMember({
        maThanhVien,
        doi,
        maCha,
        maMe,
        maThanhVienCu: maCha ?? maMe,
        maLoaiQuanHe: maCha || maMe ? 'LQH01' : null,
        ngayGioSinh: `${1900 + i}-01-01T08:00`,
      })
    ),
    ...marriages.map(([maThanhVien, doi, maThanhVienCu, year]) =>
      makeMember({
        maThanhVien,
        doi,
        maThanhVienCu,
        maLoaiQuanHe: 'LQH02',
        ngayPhatSinh: `${year}-01-01`,
      })
    ),
  ];
  const links: GraphLink[] = members.flatMap((m): GraphLink[] =>
    m.maLoaiQuanHe === 'LQH02'
      ? [{ source: m.maThanhVienCu!, target: m.maThanhVien, type: 'spouse' }]
      : [m.maCha, m.maMe]
          .filter((id) => id !== null)
          .map((source) => ({ source, target: m.maThanhVien, type: 'parent-child' }))
  );
  const forest = buildTreeHierarchy(members, links);
  assert.equal(forest.length, 1);
  assert.deepEqual(findUnrenderedSpouseLinks(forest, links), []);
  return layoutUnit(forest[0], DETAIL_METRICS);
}

/** Tâm thẻ của một người trong hàng vợ chồng. */
const cardX = (layout: UnitLayout, id: string) =>
  layout.rowLeft +
  layout.cards.findIndex((c) => c.maThanhVien === id) * (DETAIL_METRICS.card + DETAIL_METRICS.link) +
  DETAIL_METRICS.card / 2;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} khác ${b}`);
const groupOf = (layout: UnitLayout, childId: string) =>
  layout.groups.find((g) => g.children.some((c) => c.layout.unit.primary.maThanhVien === childId))!;

test('remarried person stands between spouses and each child hangs from its own parents', () => {
  const layout = layoutOf(
    [
      ['H', 1, null, null],
      ['A1', 2, 'H', 'W1'],
      ['B1', 2, 'H', 'W2'],
      ['A2', 2, 'H', 'W1'],
      ['S', 2, 'H', null],
    ],
    // Bà cưới sau được nhập trước; con dâu A1W cũng không được nhận đường nối từ cha mẹ chồng
    [
      ['W2', 1, 'H', 1950],
      ['W1', 1, 'H', 1920],
      ['A1W', 2, 'A1', 1940],
    ]
  );

  assert.deepEqual(
    layout.cards.map((c) => c.maThanhVien),
    ['W1', 'H', 'W2']
  );
  near(groupOf(layout, 'A1').x, (cardX(layout, 'W1') + cardX(layout, 'H')) / 2);
  assert.equal(groupOf(layout, 'A1'), groupOf(layout, 'A2'));
  near(groupOf(layout, 'B1').x, (cardX(layout, 'H') + cardX(layout, 'W2')) / 2);
  near(groupOf(layout, 'S').x, cardX(layout, 'H'));

  const a1 = groupOf(layout, 'A1').children[0].layout;
  assert.deepEqual(
    a1.cards.map((c) => c.maThanhVien),
    ['A1', 'A1W']
  );
  near(a1.anchor, cardX(a1, 'A1'));
});

test('third and fourth spouses are joined to the bloodline member, never to another spouse', () => {
  const layout = layoutOf(
    [
      ['H', 1, null, null],
      ['C3', 2, 'H', 'W4'],
    ],
    [1, 2, 3, 4].map((i) => [`W${i}`, 1, 'H', 1920 + i])
  );
  assert.deepEqual(
    layout.cards.map((c) => c.maThanhVien),
    ['W1', 'W2', 'H', 'W3', 'W4']
  );
  assert.ok(layout.marriages.every((line) => line.from.maThanhVien === 'H'));
  assert.deepEqual(
    layout.marriages.filter((line) => line.over).map((line) => line.to.maThanhVien),
    ['W1', 'W4']
  );
  near(groupOf(layout, 'C3').x, (cardX(layout, 'W3') + cardX(layout, 'W4')) / 2);
});

test('second husband of a widowed daughter-in-law is joined to her and keeps his children', () => {
  const layout = layoutOf(
    [
      ['H', 1, null, null],
      ['K1', 2, 'H', 'W'],
      ['K2', 2, 'X', 'W'],
      ['K3', 2, null, 'W'],
    ],
    [
      ['W', 1, 'H', 1920],
      ['X', 1, 'W', 1940],
    ]
  );
  assert.deepEqual(
    layout.marriages.map((line) => [line.from.maThanhVien, line.to.maThanhVien]),
    [
      ['H', 'W'],
      ['W', 'X'],
    ]
  );
  near(groupOf(layout, 'K2').x, (cardX(layout, 'W') + cardX(layout, 'X')) / 2);
  near(groupOf(layout, 'K3').x, cardX(layout, 'W'));
});

test('lines of different parents never cross, whichever side the wide branch is on', () => {
  for (const [first, second] of [
    [6, 1],
    [1, 6],
    [5, 5],
  ]) {
    const kids = (mother: string, count: number) =>
      Array.from(
        { length: count },
        (_, i): [string, number, string, string] => [`${mother}K${i}`, 2, 'H', mother]
      );
    const { groups } = layoutOf(
      [['H', 1, null, null], ...kids('W1', first), ...kids('W2', second)],
      [
        ['W1', 1, 'H', 1920],
        ['W2', 1, 'H', 1950],
      ]
    );
    for (const a of groups) {
      for (const b of groups) {
        if (a === b) continue;
        // Thanh ngang của nhóm a chỉ được đi ngang qua đường xuống của nhóm b khi nằm thấp hơn
        if (a.left <= b.x && b.x <= a.right) assert.ok(a.lane < b.lane);
        for (const child of b.children) {
          const x = child.left + child.layout.anchor;
          if (a.left <= x && x <= a.right) assert.ok(a.lane > b.lane);
        }
        if (a.lane === b.lane) assert.ok(a.right < b.left || b.right < a.left);
      }
    }
  }
});
