const request = require('supertest');
const app = require('../app');
const db = require('./helpers/db');
const { createUser } = require('./helpers/auth');
const BodyMetric = require('../models/BodyMetric');
const BodyPhoto = require('../models/BodyPhoto');

const IMG = 'https://i.ibb.co/abc/old.jpg';
const IMG2 = 'https://i.ibb.co/xyz/new.jpg';
const imageResponse = (text) => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'image/jpeg' }), arrayBuffer: async () => Buffer.from(text) });
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const upload = (auth, body) => request(app).post('/api/body-photos').set(auth).send({ date: day(0), image: IMG, thumb: IMG, ...body });
const geminiOk = (text) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

describe('body photos', () => {
  beforeAll(db.connect);
  beforeEach(async () => {
    await db.clear();
    process.env.GEMINI_API_KEY = 'k';
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(db.close);

  test('requires authentication', async () => {
    expect((await request(app).get('/api/body-photos')).status).toBe(401);
    expect((await request(app).post('/api/ai/body-photo/64b64b64b64b64b64b64b64b')).status).toBe(401);
  });

  test('upload, list without the full image, open, delete', async () => {
    const { auth } = await createUser();
    const created = await upload(auth, { note: '  Tuần 1  ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ date: day(0), note: 'Tuần 1', thumb: IMG, review: '' });

    const list = await request(app).get('/api/body-photos').set(auth);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].image).toBeUndefined();

    const one = await request(app).get(`/api/body-photos/${created.body.id}`).set(auth);
    expect(one.body.image).toBe(IMG);

    expect((await request(app).delete(`/api/body-photos/${created.body.id}`).set(auth)).status).toBe(200);
    expect(await BodyPhoto.countDocuments()).toBe(0);
  });

  test.each([
    ['a bad date', { date: '2026-02-30' }],
    ['a future date', { date: day(5) }],
    ['a data URL', { image: 'data:image/jpeg;base64,QUJD' }],
    ['a non-ImgBB link', { image: 'https://evil.example/x.jpg' }],
    ['an internal address', { image: 'http://localhost:5000/x.jpg' }],
    ['a missing thumb', { thumb: undefined }],
    ['a too long note', { note: 'x'.repeat(1001) }],
  ])('400 for %s', async (_n, body) => {
    const { auth } = await createUser();
    expect((await upload(auth, body)).status).toBe(400);
  });

  test("another user's photo is not found", async () => {
    const a = await createUser();
    const b = await createUser();
    const { body } = await upload(a.auth);
    expect((await request(app).get(`/api/body-photos/${body.id}`).set(b.auth)).status).toBe(404);
    expect((await request(app).delete(`/api/body-photos/${body.id}`).set(b.auth)).status).toBe(404);
    expect((await request(app).post(`/api/ai/body-photo/${body.id}`).set(b.auth)).status).toBe(404);
  });

  test('AI review compares with the previous photo, sends the measurements, and is saved', async () => {
    const { user, auth } = await createUser();
    await BodyMetric.create({ user: user._id, date: day(-30), weight: 80 });
    await BodyMetric.create({ user: user._id, date: day(0), weight: 76 });
    await upload(auth, { date: day(-30), note: 'Bắt đầu' });
    const { body: latest } = await upload(auth, { image: IMG2 });
    const spy = jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
      if (url === IMG) return imageResponse('ABC');
      if (url === IMG2) return imageResponse('XYZ');
      return geminiOk('Eo gọn hơn rõ rệt.');
    });

    const res = await request(app).post(`/api/ai/body-photo/${latest.id}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.review).toBe('Eo gọn hơn rõ rệt.');

    const parts = JSON.parse(spy.mock.calls.find(([u]) => String(u).includes('generativelanguage'))[1].body).contents[0].parts;
    expect(parts.filter(p => p.inlineData).map(p => p.inlineData.data)).toEqual(['QUJD', 'WFla']);
    const text = parts.map(p => p.text || '').join(' ');
    expect(text).toContain('80 kg');
    expect(text).toContain('76 kg');
    expect(text).toContain('Bắt đầu');
    expect((await BodyPhoto.findById(latest.id)).review).toBe('Eo gọn hơn rõ rệt.');
  });

  test('an image ImgBB no longer serves gives a 502 and Gemini is not called', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { auth } = await createUser();
    const { body } = await upload(auth);
    const spy = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 404, headers: new Headers() });
    const res = await request(app).post(`/api/ai/body-photo/${body.id}`).set(auth);
    expect(res.status).toBe(502);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('a failed AI call keeps the photo without a review', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { auth } = await createUser();
    const { body } = await upload(auth);
    jest.spyOn(global, 'fetch').mockImplementation(async (url) => (url === IMG ? imageResponse('ABC') : { ok: false, status: 429, json: async () => ({}) }));
    const res = await request(app).post(`/api/ai/body-photo/${body.id}`).set(auth);
    expect(res.status).toBeGreaterThanOrEqual(500);
    expect((await BodyPhoto.findById(body.id)).review).toBe('');
  });

});
