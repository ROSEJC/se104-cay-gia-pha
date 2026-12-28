import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { createIsolatedTestServer, loginForToken, type TestServerContext } from './helpers/testDb.js';

const PHOTO = `data:image/jpeg;base64,/9j/${'A'.repeat(40)}==`;

let ctx: TestServerContext;
let admin = '';
let livingId = '';
let deceasedId = '';

async function call(method: string, path: string, body?: unknown, token = admin) {
  const res = await fetch(`${ctx.baseUrl}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

const load = async (id: string) =>
  (await call('GET', '/trees/CGP01/members/all')).body.data.find((m: any) => m.maThanhVien === id);

before(async () => {
  ctx = await createIsolatedTestServer('member-edit');
  admin = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  const members = (await call('GET', '/trees/CGP01/members/all')).body.data;
  livingId = members.find((m: any) => m.trangThai === 'Còn sống').maThanhVien;
  deceasedId = members.find((m: any) => m.trangThai === 'Đã mất').maThanhVien;
});

after(() => ctx.close());

test('YC1: lưu, giữ và bỏ ảnh chân dung', async () => {
  assert.equal((await load(livingId)).anhChanDung, '');
  assert.equal((await call('PUT', `/members/${livingId}`, { anhChanDung: PHOTO })).status, 200);
  assert.equal((await load(livingId)).anhChanDung, PHOTO);

  await call('PUT', `/members/${livingId}`, { diaChi: 'Huế' });
  assert.equal((await load(livingId)).anhChanDung, PHOTO, 'sửa mục khác không làm mất ảnh');

  await call('PUT', `/members/${livingId}`, { anhChanDung: '' });
  assert.equal((await load(livingId)).anhChanDung, '');
});

test('YC1: tiếp nhận thành viên kèm ảnh chân dung', async () => {
  const created = await call('POST', '/trees/CGP01/members', {
    hoTen: 'Nguyễn Có Ảnh',
    gioiTinh: 'Nam',
    ngayGioSinh: '2015-05-10T08:30',
    ngayPhatSinh: '2015-05-10',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN13',
    maThanhVienCu: 'TV009',
    maLoaiQuanHe: 'LQH01',
    anhChanDung: PHOTO,
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.anhChanDung, PHOTO);
  assert.equal(created.body.data.phienBan, 1);
});

test('YC1: từ chối tệp không phải JPEG, liên kết ngoài và ảnh quá lớn', async () => {
  for (const anhChanDung of [
    'https://example.com/a.jpg',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/jpeg;base64,PHN2Zz4=',
    `data:image/jpeg;base64,/9j/${'A'.repeat(150_000)}`,
  ]) {
    const res = await call('PUT', `/members/${livingId}`, { anhChanDung });
    assert.equal(res.status, 400);
    assert.ok(res.body.data.fieldErrors.anhChanDung);
  }
});

test('Khách xem cây công khai không thấy ảnh người còn sống, vẫn thấy ảnh người đã mất', async () => {
  await call('PUT', `/members/${livingId}`, { anhChanDung: PHOTO });
  await call('PUT', `/members/${deceasedId}`, { anhChanDung: PHOTO });
  await ctx.prisma.cayGiaPha.update({ where: { maCayGiaPha: 'CGP01' }, data: { congKhai: true } });
  const guest = (await call('POST', '/auth/guest')).body.data.token;

  const lists = [
    (await call('GET', '/trees/CGP01/graph', undefined, guest)).body.data.members,
    (await call('GET', '/trees/CGP01/members/all', undefined, guest)).body.data,
    (await call('GET', '/bootstrap?tree=CGP01', undefined, guest)).body.data.database.thanhVien,
  ];
  for (const members of lists) {
    const photoOf = (id: string) => members.find((m: any) => m.maThanhVien === id).anhChanDung;
    assert.equal(photoOf(livingId), '');
    assert.equal(photoOf(deceasedId), PHOTO);
  }
});

test('YC10: người lưu sau bị báo khi hồ sơ đã được sửa, không ghi đè', async () => {
  const opened = await load(livingId);
  const first = await call('PUT', `/members/${livingId}`, {
    diaChi: 'Người thứ nhất',
    phienBan: opened.phienBan,
  });
  assert.equal(first.status, 200);
  assert.equal(first.body.data.phienBan, opened.phienBan + 1);

  const second = await call('PUT', `/members/${livingId}`, {
    diaChi: 'Người thứ hai',
    phienBan: opened.phienBan,
  });
  assert.equal(second.status, 409);
  assert.equal(second.body.data.code, 'MEMBER_CHANGED');
  assert.equal(second.body.data.hienTai.diaChi, 'Người thứ nhất');
  assert.equal((await load(livingId)).diaChi, 'Người thứ nhất');

  const chosen = await call('PUT', `/members/${livingId}`, {
    diaChi: 'Người thứ hai',
    phienBan: second.body.data.hienTai.phienBan,
  });
  assert.equal(chosen.status, 200);
  assert.equal((await load(livingId)).diaChi, 'Người thứ hai');
});

test('YC10: hai yêu cầu lưu gửi cùng lúc thì chỉ một được nhận', async () => {
  const { phienBan } = await load(livingId);
  const results = await Promise.all(
    ['A', 'B'].map((diaChi) => call('PUT', `/members/${livingId}`, { diaChi, phienBan }))
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});

test('Sao lưu và khôi phục giữ ảnh; file cũ chưa có ảnh vẫn khôi phục được', async () => {
  const { data: file } = (await call('GET', '/backup/export')).body;
  await call('PUT', `/members/${deceasedId}`, { anhChanDung: '' });
  assert.equal((await call('POST', '/backup/restore', file)).status, 200);
  assert.equal((await load(deceasedId)).anhChanDung, PHOTO);

  for (const row of file.database.thanhVien) {
    delete row.anhChanDung;
    delete row.phienBan;
  }
  assert.equal((await call('POST', '/backup/restore', file)).status, 200);
  const member = await load(deceasedId);
  assert.equal(member.anhChanDung, '');
  assert.equal(member.phienBan, 1);
});
