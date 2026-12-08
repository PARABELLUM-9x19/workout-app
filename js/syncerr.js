// 동기화 실패 이유를 사용자가 알아볼 말로
export function explain(status, rateLimited = false, write = false) {
  if (status === 401) return '토큰이 틀렸거나 만료됐어. 새 토큰을 만들어서 다시 연결해줘';
  if (status === 403) return rateLimited ? 'GitHub 요청 한도에 걸렸어. 잠깐 뒤에 다시 해봐' : '토큰 권한 부족 (workout-data 레포의 Contents 읽기·쓰기 필요)';
  if (status === 404) return write ? '저장소에 못 써. 토큰이 workout-data 레포를 선택했는지, Contents 쓰기 권한이 있는지 확인해줘' : '레포를 못 찾았어 (이름이나 토큰 권한 확인)';
  if (status === 409 || status === 422) return '다른 기기가 방금 먼저 올렸어. 한 번 더 동기화해줘';
  return `GitHub 오류 ${status}`;
}
export const NET_MSG = '인터넷에 연결이 안 돼. 와이파이·데이터 확인하고 다시 해줘';
