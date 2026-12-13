// AI Horde: 맡기기·확인·포기, 작업 목록 (네트워크 없이 가짜 fetch)
import test from 'node:test';
import assert from 'node:assert/strict';
import { hordeSubmit, hordeCheck, hordeBody, pollJobs, loadJobs, saveJobs, API, MODELS, TIMEOUT } from '../js/horde.js';

const res = (status, body) => ({ ok: status < 300, status, json: async () => body });
const memLS = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('맡기기: 익명 키로 img2img, 512px·작은 단계(익명 한도 안), 사진 그대로 넘김', async () => {
  let call;
  const id = await hordeSubmit('WEBP', { fetchImpl: async (url, o) => { call = { url, o }; return res(202, { id: 'job1', kudos: 10 }); } });
  assert.equal(id, 'job1');
  assert.equal(call.url, `${API}/generate/async`);
  assert.equal(call.o.headers.apikey, '0000000000');
  const b = JSON.parse(call.o.body);
  assert.equal(b.source_processing, 'img2img'); assert.equal(b.source_image, 'WEBP');
  assert.ok(b.params.width <= 576 && b.params.height <= 576 && b.params.steps <= 50);
  assert.equal(b.r2, false); assert.equal(b.nsfw, false);
  assert.deepEqual(b.models, MODELS);
  assert.match(hordeBody('x').prompt, /emoji.*###.*text/s);
});

test('맡기기 실패는 이유 붙여서', async () => {
  await assert.rejects(hordeSubmit('W', { fetchImpl: async () => res(403, { rc: 'KudosUpfront' }) }), /403 KudosUpfront/);
});

test('확인: 기다림 / 다 됨(그림) / 못 함', async () => {
  const f = (check, status) => async (url) => (url.includes('/check/') ? res(200, check) : res(200, status));
  assert.deepEqual(await hordeCheck('j', { fetchImpl: f({ done: false, wait_time: 40 }) }), { state: 'wait', eta: 40 });
  assert.deepEqual(await hordeCheck('j', { fetchImpl: f({ done: true }, { generations: [{ img: 'IMG' }] }) }), { state: 'done', img: 'IMG' });
  assert.equal((await hordeCheck('j', { fetchImpl: f({ done: true }, { generations: [{ img: 'X', censored: true }] }) })).state, 'fail');
  assert.equal((await hordeCheck('j', { fetchImpl: f({ is_possible: false }) })).state, 'fail');
  assert.equal((await hordeCheck('j', { fetchImpl: f({ faulted: true }) })).state, 'fail');
  assert.equal((await hordeCheck('j', { fetchImpl: async () => res(404, {}) })).state, 'fail');
  assert.equal((await hordeCheck('j', { fetchImpl: async () => res(429, {}) })).state, 'wait'); // 잠깐 막힘 → 다음에
});

test('한 바퀴: 끝난 건 빼고, 오래된 건 취소·포기, 인터넷 끊기면 남김', async () => {
  const now = 1e9, cancelled = [];
  const jobs = [
    { name: 'a', id: '1', t: now - 1000 },
    { name: 'b', id: '2', t: now - 1000 },
    { name: 'c', id: '3', t: now - TIMEOUT - 1 },
    { name: 'd', id: '4', t: now - 1000 },
  ];
  const check = async (id) => { if (id === '1') return { state: 'done', img: 'I' }; if (id === '4') throw new Error('offline'); return { state: 'wait' }; };
  const { left, done } = await pollJobs(jobs, { now, check, cancel: (id) => cancelled.push(id) });
  assert.deepEqual(left.map((j) => j.id), ['2', '4']);
  assert.deepEqual(done.map((d) => [d.job.id, d.state]), [['1', 'done'], ['3', 'fail']]);
  assert.deepEqual(cancelled, ['3']);
});

test('작업 목록은 이 기기 저장소에만, 비면 지움', () => {
  const ls = memLS();
  assert.deepEqual(loadJobs(ls), []);
  saveJobs([{ name: 'a', id: '1', t: 1, stk: 'S' }], ls);
  assert.equal(loadJobs(ls)[0].id, '1');
  saveJobs([], ls);
  assert.equal(ls.getItem('hordeJobs'), null);
});
