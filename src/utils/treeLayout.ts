import type { ThanhVien } from '../types/models';
import { spouseAnchorInRow, type TreeNodeUnit } from './treeGraph';

/**
 * Tính chỗ đặt thẻ và đường nối của phả đồ, mọi số đo ngang tính bằng rem nên không phải đo màn hình.
 *
 * - Đường từ cha mẹ đi xuống đúng người con ruột, không vào dâu rể.
 * - Mỗi cuộc hôn nhân có một dấu nối riêng. Từ hai vợ (chồng) trở lên thì người trong họ đứng giữa,
 *   xếp theo ngày cưới từ trái sang; đường tới người đứng xa đi vòng phía trên thẻ đứng giữa.
 * - Con đi xuống từ dấu nối của đúng cha mẹ mình; chỉ ghi một cha hoặc mẹ thì đi xuống từ người đó.
 */
export interface TreeMetrics {
  card: number;
  /** Khoảng trống giữa hai thẻ vợ chồng, vừa chỗ cho dấu nối */
  link: number;
  siblingGap: number;
  /** Khoảng giữa hai nhóm con khác cha hoặc khác mẹ */
  groupGap: number;
  /** Chênh lệch độ cao giữa hai thanh ngang phải tránh nhau */
  lane: number;
  drop: number;
  post: number;
}

export const DETAIL_METRICS: TreeMetrics = {
  card: 14.5,
  link: 2.85,
  siblingGap: 1.5,
  groupGap: 2.75,
  lane: 1,
  drop: 2,
  post: 1.875,
};
export const COMPACT_METRICS: TreeMetrics = {
  card: 5.6,
  link: 1.3,
  siblingGap: 0.5,
  groupGap: 1,
  lane: 0.6,
  drop: 1.25,
  post: 1.125,
};

export interface MarriageLine {
  from: ThanhVien;
  to: ThanhVien;
  /** Tâm của dấu nối */
  x: number;
  /** Đường vòng phía trên khi hai người không đứng cạnh nhau; `level` 1 là thấp nhất */
  over?: { x: number; level: number };
}

export interface ChildGroup {
  key: string;
  /** Nơi đường xuống con bắt đầu: dấu nối của cha mẹ, hoặc thẻ của người cha hay mẹ duy nhất */
  x: number;
  fromMarriage: boolean;
  left: number;
  right: number;
  /** Độ cao của thanh ngang, 0 là thấp nhất */
  lane: number;
  children: PlacedUnit[];
}

export interface UnitLayout {
  unit: TreeNodeUnit;
  width: number;
  /** Mép trái và tâm của hàng vợ chồng */
  rowLeft: number;
  rowCenter: number;
  /** Tâm thẻ của người trong họ, nơi đường từ cha mẹ đi vào */
  anchor: number;
  cards: ThanhVien[];
  marriages: MarriageLine[];
  overLevels: number;
  groups: ChildGroup[];
  lanes: number;
}

export interface PlacedUnit {
  layout: UnitLayout;
  left: number;
}

interface Edge {
  anchor: number;
  slot: number;
  level: number;
}

/** Các vợ (chồng) ở một bên, từ gần ra xa; `anchor` là vị trí của người mà họ kết hôn cùng (0: người trong họ). */
function placeSide(direct: ThanhVien[], partnersOf: (id: string) => ThanhVien[]) {
  const people: ThanhVien[] = [];
  const edges: Edge[] = [];
  const add = (person: ThanhVien, anchor: number) => {
    people.push(person);
    const slot = people.length;
    edges.push({ anchor, slot, level: 0 });
    for (const next of partnersOf(person.maThanhVien)) add(next, slot);
  };
  for (const person of direct) add(person, 0);

  // Đường vòng dài hơn thì đi cao hơn mọi đường vòng nằm bên trong nó
  const arcs = edges
    .filter((e) => e.slot - e.anchor > 1)
    .sort((a, b) => a.slot - a.anchor - (b.slot - b.anchor));
  for (const arc of arcs) {
    const inside = arcs.filter((o) => o !== arc && o.anchor >= arc.anchor && o.slot <= arc.slot);
    arc.level = 1 + Math.max(0, ...inside.map((o) => o.level));
  }
  return { people, edges };
}

/** Xếp thanh ngang của các nhóm con vào các độ cao để không đường nào cắt đường của nhóm khác. */
function assignLanes(groups: ChildGroup[], margin: number): number {
  const above = groups.map(() => [] as number[]);
  groups.forEach((a, i) => {
    for (let j = i + 1; j < groups.length; j++) {
      const b = groups[j];
      if (a.right > b.x - margin) above[i].push(j);
      else if (b.left < a.x + margin) above[j].push(i);
    }
  });
  const raise = (i: number, lane: number) => {
    if (groups[i].lane >= lane && lane > 0) return;
    groups[i].lane = lane;
    for (const j of above[i]) raise(j, lane + 1);
  };
  groups.forEach((group, i) => {
    if (group.lane === 0) raise(i, 0);
  });
  return groups.length === 0 ? 0 : 1 + Math.max(...groups.map((g) => g.lane));
}

export function layoutUnit(unit: TreeNodeUnit, m: TreeMetrics): UnitLayout {
  const { primary, spouses } = unit;
  const inRow = new Set([primary, ...spouses].map((p) => p.maThanhVien));
  const partners = new Map<string, ThanhVien[]>();
  for (const spouse of spouses) {
    const anchor = spouseAnchorInRow(unit, spouse);
    partners.set(anchor, [...(partners.get(anchor) ?? []), spouse]);
  }
  const partnersOf = (id: string) => partners.get(id) ?? [];

  const direct = partnersOf(primary.maThanhVien);
  const leftCount = Math.floor(direct.length / 2);
  const leftSide = placeSide(direct.slice(0, leftCount).reverse(), partnersOf);
  const rightSide = placeSide(direct.slice(leftCount), partnersOf);

  const cards = [...[...leftSide.people].reverse(), primary, ...rightSide.people];
  const step = m.card + m.link;
  const primaryX = leftSide.people.length * step + m.card / 2;
  const rowWidth = cards.length * step - m.link;
  const centerOf = new Map(
    cards.map((p, i) => [p.maThanhVien, i * step + m.card / 2] as const)
  );

  const marriages: MarriageLine[] = [];
  for (const [side, dir] of [
    [leftSide, -1],
    [rightSide, 1],
  ] as const) {
    const at = (slot: number) => primaryX + dir * slot * step;
    for (const edge of side.edges) {
      const arcs = side.edges.filter((e) => e.anchor === edge.anchor && e.level > 0);
      // Đường vòng cao nhất rời thẻ ở chỗ gần giữa nhất nên các đường vòng không cắt nhau
      const rank = arcs.filter((e) => e.level > edge.level).length + 1;
      marriages.push({
        from: edge.anchor === 0 ? primary : side.people[edge.anchor - 1],
        to: side.people[edge.slot - 1],
        x: at(edge.slot) - dir * (step / 2),
        ...(edge.level > 0 && {
          over: {
            x: at(edge.anchor) + (dir * (m.card / 2) * rank) / (arcs.length + 1),
            level: edge.level,
          },
        }),
      });
    }
  }

  const groups: ChildGroup[] = [];
  const groupByKey = new Map<string, ChildGroup>();
  for (const child of unit.children) {
    const { maCha, maMe } = child.primary;
    const marriage = marriages.find(
      ({ from, to }) =>
        (from.maThanhVien === maCha && to.maThanhVien === maMe) ||
        (from.maThanhVien === maMe && to.maThanhVien === maCha)
    );
    const single =
      [maCha, maMe].find((id) => id === primary.maThanhVien) ??
      [maCha, maMe].find((id) => id && inRow.has(id)) ??
      primary.maThanhVien;
    const key = marriage ? `${marriage.from.maThanhVien}+${marriage.to.maThanhVien}` : single;
    let group = groupByKey.get(key);
    if (!group) {
      const x = marriage ? marriage.x : centerOf.get(single)!;
      group = { key, x, fromMarriage: !!marriage, left: x, right: x, lane: 0, children: [] };
      groupByKey.set(key, group);
      groups.push(group);
    }
    group.children.push({ layout: layoutUnit(child, m), left: 0 });
  }
  groups.sort((a, b) => a.x - b.x);

  // Xếp các con thành một hàng rồi đẩy cả hàng sao cho mỗi nhóm nằm gần dưới cha mẹ mình nhất
  let cursor = 0;
  let offset = 0;
  groups.forEach((group, i) => {
    if (i > 0) cursor += m.groupGap;
    group.children.forEach((child, j) => {
      if (j > 0) cursor += m.siblingGap;
      child.left = cursor;
      cursor += child.layout.width;
    });
    const first = group.children[0];
    const last = group.children[group.children.length - 1];
    const middle =
      (first.left + first.layout.rowCenter + last.left + last.layout.rowCenter) / 2;
    offset += (group.x - middle) / groups.length;
  });

  const rowLeft = Math.max(0, -offset);
  const width = Math.max(rowLeft + rowWidth, rowLeft + offset + cursor);
  for (const marriage of marriages) {
    marriage.x += rowLeft;
    if (marriage.over) marriage.over.x += rowLeft;
  }
  for (const group of groups) {
    group.x += rowLeft;
    for (const child of group.children) child.left += rowLeft + offset;
    const ends = group.children.map((c) => c.left + c.layout.anchor);
    group.left = Math.min(group.x, ...ends);
    group.right = Math.max(group.x, ...ends);
  }

  return {
    unit,
    width,
    rowLeft,
    rowCenter: rowLeft + rowWidth / 2,
    anchor: rowLeft + primaryX,
    cards,
    marriages,
    overLevels: Math.max(0, ...marriages.map((line) => line.over?.level ?? 0)),
    groups,
    lanes: assignLanes(groups, m.siblingGap / 2),
  };
}
