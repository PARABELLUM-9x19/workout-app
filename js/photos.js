// 눈바디 사진: IndexedDB에 저장 (localStorage는 용량 부족). 백업 파일엔 안 들어감
const DB = 'workout-photos';
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction('p', mode); const req = fn(t.objectStore('p'));
    t.oncomplete = () => ok(req?.result); t.onerror = () => no(t.error);
  });
};
export const allPhotos = async () => ((await tx('readonly', (s) => s.getAll())) ?? []).sort((a, b) => b.date.localeCompare(a.date));
export const putPhoto = (p) => tx('readwrite', (s) => s.put(p));
export const delPhoto = (id) => tx('readwrite', (s) => s.delete(id));

// 긴 변 1080px JPEG로 줄여서 저장
export async function resize(file, max = 1080) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
}
