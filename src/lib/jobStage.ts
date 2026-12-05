import type { JobKind } from '@/types/api';

/*
  백엔드 Job 에는 단계 문구가 없고 progress(0~100)만 있다.
  백엔드 서비스가 실제로 올리는 지점에 맞춰 문구를 붙인다.
    시안   10 / 30 / 80
    설계도 15 / 15+40*n / 70 / 80 / 90
    최종본 20 / 40 / 70 / 90
*/
const STAGES: Record<JobKind, Array<{ upTo: number; label: string }>> = {
  draft: [
    { upTo: 10, label: '입력을 확인하고 있어요' },
    { upTo: 30, label: '그림을 구상하고 있어요' },
    { upTo: 80, label: '색을 입히고 있어요' },
    { upTo: 100, label: '마무리하고 있어요' },
  ],
  blueprint: [
    { upTo: 15, label: '시안을 나누고 있어요' },
    { upTo: 55, label: '레이어를 만들고 있어요' },
    { upTo: 70, label: '구성품 크기를 재고 있어요' },
    { upTo: 90, label: '종이에 배치하고 있어요' },
    { upTo: 100, label: '미리보기를 만들고 있어요' },
  ],
  final: [
    { upTo: 20, label: '재단선을 그리고 있어요' },
    { upTo: 40, label: '접착 탭을 붙이고 있어요' },
    { upTo: 70, label: '지지대를 만들고 있어요' },
    { upTo: 90, label: '종이에 배치하고 있어요' },
    { upTo: 100, label: 'PDF로 저장하고 있어요' },
  ],
};

export function jobStageLabel(kind: JobKind, progress: number): string {
  const stages = STAGES[kind];
  return (stages.find((stage) => progress <= stage.upTo) ?? stages[stages.length - 1]).label;
}
