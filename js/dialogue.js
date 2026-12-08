// حوارات المرحلة الأولى — عقد مرقّمة (id) تُربط ببعضها (next) مع خيارات تؤثر على القصة
// كل عقدة: { id, speaker, text, next, choices: [{ label, next, effect(state) }] }

export const QUEST_TITLE = 'التوابل المفقودة';

export function getDialogue(npcId, state) {
  if (npcId === 'samira') return samiraDialogue(state);
  if (npcId === 'abu-yousef') return abuYousefDialogue(state);
  return [];
}

function samiraDialogue(state) {
  const stage = state.questStage;
  if (stage === 0) {
    return [
      {
        id: 's0a', speaker: 'سميرة',
        text: 'أهلاً بك يا فتى المستكشف! وجهك يقول إنك جاء من الوادي باحثاً عن مغامرة.',
        next: 's0b',
      },
      {
        id: 's0b', speaker: 'سميرة',
        text: 'اسمي سميرة، أبيع التوابل والأعشاب في سوق القرية منذ عشرين عاماً. لكن اليوم… يوم سيئ!',
        next: 's0c',
      },
      {
        id: 's0c', speaker: 'البطل',
        text: 'ما الأمر يا خالة سميرة؟ ربما أستطيع المساعدة.',
        choices: [
          { label: 'بكل تأكيد، أخبريني ما الذي فُقد.', next: 's0d' },
          { label: 'وماذا ستكافئني إن نجحت؟', next: 's0d2' },
        ],
      },
      {
        id: 's0d', speaker: 'سميرة',
        text: 'كيس التوابل النادر الذي جهزته للقافلة سقط من العربة وأنا أعبر قرب النخيل. إن جلبته لي فستكسب ودّ أهل القرية كلهم!',
        next: 's0e',
      },
      {
        id: 's0d2', speaker: 'سميرة',
        text: 'هاها، تاجر حقيقي! حسناً، عشرون عملة إن عاد الكيس سالماً. لكن أسرع قبل أن تتحرك القافلة!',
        next: 's0e',
      },
      {
        id: 's0e', speaker: 'البطل',
        text: 'أين رأيتِ الكيس آخر مرة؟',
        next: 's0f',
      },
      {
        id: 's0f', speaker: 'سميرة',
        text: 'قرب النخيل الكبيرة غرب القرية. وانتبه لنفسك من العقارب!',
        effect: (st) => { st.questStage = 1; },
        next: 'end',
      },
    ];
  }
  if (stage === 1) {
    return [
      {
        id: 's1a', speaker: 'سميرة',
        text: 'لم تجده بعد؟ انظر قرب النخيل الكبيرة في الجهة الغربية، وراقب الأرض جيداً.',
        next: 'end',
      },
    ];
  }
  if (stage === 2) {
    return [
      {
        id: 's2a', speaker: 'سميرة',
        text: 'بسم الله! وجدته! الكيس سليم وكأن السماء حفظته. أنت شجاع يا فتى!',
        next: 's2b',
      },
      {
        id: 's2b', speaker: 'سميرة',
        text: 'خذ هذه العشرين عملة. وأكثر من ذلك: سأخبر الجميع أنك موثوق. وإن أردت يوماً معرفة قصة القافلة المفقودة… فأنا أحكيها على شاي.',
        choices: [
          { label: 'شكراً يا خالة سميرة، لا أريد شيئاً… مساعدة أهل القرية كافية.', next: 's2good', effect: (st) => { st.coins += 20; st.reputation += 2; } },
          { label: 'احكي لي قصة القافلة المفقودة الآن!', next: 's2story', effect: (st) => { st.coins += 20; st.reputation += 1; } },
        ],
      },
      {
        id: 's2good', speaker: 'سميرة',
        text: 'كلمتك يا بني. تواضعك أثمن من الذهب، وسمعتك في القرية ستسبقك أينما ذهبت.',
        effect: (st) => { st.questStage = 3; st.flags.quest1Done = true; },
        next: 'end',
      },
      {
        id: 's2story', speaker: 'سميرة',
        text: 'تحب القصص إذن! قبل ثلاث شتاءات خرجت قافلة كبيرة من القرية نحو مدينة الميناء… ولم تعد.',
        next: 's2story2',
      },
      {
        id: 's2story2', speaker: 'سميرة',
        text: 'يقول الرحّالة إنهم اختفوا قرب الأطلال الجبلية حيث الفخاخ والأبواب المغلقة. إن تجهزت يوماً لرحلة كهذه فأنا أول من سيشكر لك خطواتها.',
        effect: (st) => { st.questStage = 3; st.flags.quest1Done = true; st.flags.heardCaravanStory = true; },
        next: 'end',
      },
    ];
  }
  return [
    {
      id: 's3a', speaker: 'سميرة',
      text: state.flags.heardCaravanStory
        ? 'عندما تجهز للرحلة إلى الأطلال تعال إليّ، سأجهز لك توابل تقوي قلبك!'
        : 'الحمد لله على سلامة الكيس. تعال في أي وقت يا بني.',
      next: 'end',
    },
  ];
}

function abuYousefDialogue(state) {
  if (!state.flags.quest1Done) {
    return [
      {
        id: 'a1a', speaker: 'أبو يوسف',
        text: 'أهلاً أهلاً! يدٌ ماهرة ورأسٌ حاد — هكذا يبدو لي المستكشف الجديد.',
        next: 'a1b',
      },
      {
        id: 'a1b', speaker: 'أبو يوسف',
        text: 'سميرة تبحث عن كيس توابل ضاع عليها قرب النخيل غرباً. لو جلبته لها كسبت ودّ أهل القرية. وإن احتجت أداة يوماً فأنت تعرف الورشة.',
        next: 'end',
      },
    ];
  }
  if (!state.flags.dummyMaster) {
    return [
      {
        id: 'a2a', speaker: 'أبو يوسف',
        text: 'سمعت أنك ساعدتَ سميرة، عملٌ طيب. أرى قوة في ذراعيك — جرّب دمية القش التي صنعتها، اضغط زر الهجوم وأنت بجانبها!',
        next: 'end',
      },
    ];
  }
  return [
    {
      id: 'a3a', speaker: 'أبو يوسف',
      text: 'يد ثابتة! لاحقاً سأعلمك صناعة الأدوات من خشب النخيل والحديد. أحضر الموارد وسأتولى الباقي.',
      next: 'end',
    },
  ];
}
