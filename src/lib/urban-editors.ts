// 서버·클라이언트 공용(클라이언트 import 없음). own.ts가 api/urban.ts를 거쳐 클라이언트 코드를 끌어오지 않도록 분리.
// urban 목록은 공용이라 한 사람이 고치면 전원에게 반영된다. 편집자는 서버(assertEditor)가 확인한다.
// 코치가 늘면 배열에 추가한다.
export const URBAN_EDITORS = ['chacha']

export function canEditUrban(username?: string | null): boolean {
  return !!username && URBAN_EDITORS.includes(username)
}

// urban 훈련 = 공용이면서 요일/날짜에 매이지 않은 라이브러리 항목.
// 설계: docs/superpowers/specs/2026-09-16-urban-training-tab-design.md
export const URBAN_CATEGORY = 'urban'
