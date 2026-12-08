import { QUEST_TITLE } from './dialogue.js';
import { toArabicNumber } from './config.js';

// نظام المهام — تُضاف مهام جديدة هنا في المراحل القادمة
export const QUEST_STAGES = [
  { stage: 0, objective: 'تحدث إلى سميرة في سوق القرية' },
  { stage: 1, objective: 'ابحث عن كيس التوابل قرب النخيل غرب القرية' },
  { stage: 2, objective: 'عد إلى سميرة وسلّمها الكيس' },
  { stage: 3, objective: 'أكملت المهمة! استكشف القرية وسمّع الناس' },
];

export function questObjective(stage) {
  const found = QUEST_STAGES.find((s) => s.stage === stage);
  return found ? found.objective : QUEST_STAGES[QUEST_STAGES.length - 1].objective;
}

export function questTitle() {
  return 'المهمة: ' + QUEST_TITLE;
}

export function questProgressText(state) {
  if (state.flags.quest1Done) return 'المهام المكتملة: ' + toArabicNumber(1);
  return 'المهام المكتملة: ٠';
}
