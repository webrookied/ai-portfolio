/* ============================================================
   LINGUA · 语灵纪元 — 假数据层
   多语种分级课程 / 社区 / 成就 / 排行榜
   ============================================================ */
(function () {
  'use strict';
  const LV = (window.LV = window.LV || {});

  /* ---------------- 题库工厂 ---------------- */
  function makeRng(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return function () {
      h += 0x6d2b79f5;
      let t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, seed) {
    const rnd = makeRng(seed);
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function C(o) {
    const opts = shuffled([o.answer].concat(o.distractors), o.prompt + '|' + o.answer);
    return {
      t: 'choice',
      prompt: o.prompt,
      sub: o.sub || '',
      q: o.q || '选择正确的含义',
      opts: opts,
      a: opts.indexOf(o.answer),
      say: o.say || '',
      lang: o.lang || '',
      tip: o.tip || ''
    };
  }
  function LI(audio, answer, distractors, lang, q) {
    const opts = shuffled([answer].concat(distractors), audio + '|' + answer);
    return {
      t: 'listen',
      audio: audio,
      opts: opts,
      a: opts.indexOf(answer),
      lang: lang || 'en-US',
      q: q || '听音频，选出你听到的内容'
    };
  }
  function B(zh, answer, extras, say, lang) {
    return {
      t: 'build',
      zh: zh,
      answer: answer,
      words: shuffled(answer.concat(extras), zh + '|' + answer.join('')),
      say: say || answer.join(' '),
      lang: lang || ''
    };
  }
  function M(pairs) {
    return { t: 'match', pairs: pairs.map(function (p) { return { w: p[0], m: p[1] }; }) };
  }
  function S(phrase, zh, ipa, tip, base, lang) {
    return { t: 'speak', phrase: phrase, zh: zh, ipa: ipa || '', tip: tip || '', base: base || 85, lang: lang || 'en-US' };
  }
  function N(title, body, ic) {
    return { t: 'note', title: title, body: body, icon: ic || 'book' };
  }
  function W(word, zh, hint, lang) {
    return { t: 'spell', word: word, zh: zh || '', hint: hint || '', lang: lang || 'en-US' };
  }
  function D(sentence, zh, hint, lang) {
    return { t: 'dictation', audio: sentence, zh: zh || '', hint: hint || '', lang: lang || 'en-US' };
  }
  function R(title, passage, q, answer, distractors) {
    const opts = shuffled([answer].concat(distractors), title + '|' + q + '|' + answer);
    return { t: 'read', title: title, passage: passage, q: q, opts: opts, a: opts.indexOf(answer) };
  }

  /* ---------------- 语言世界 ---------------- */
  LV.LANGUAGES = [
    {
      id: 'en', code: 'EN', name: '英语', native: 'English', realm: '苍穹群岛',
      tagline: '一把打开世界的通用钥匙', desc: '从日常问候到议会谈判，穿越四座浮空岛。',
      c1: '#6f8dff', c2: '#3fe0d0', learners: '32.6 万', tts: 'en-US',
      units: [
        {
          id: 'en-u1', code: 'A1', title: '启程之地', sub: 'The Departure',
          desc: '问候、自我介绍与最初的勇气。', gem: 20,
          lessons: [
            {
              id: 'en-u1-l1', title: '初次见面', sub: 'First Encounters', focus: 'vocab', icon: 'sparkles', xp: 40, minutes: 4,
              steps: [
                C({ prompt: 'hello', sub: '/həˈləʊ/', answer: '你好', distractors: ['再见', '谢谢', '请'] }),
                C({ prompt: 'thank you', sub: '/θæŋk juː/', answer: '谢谢', distractors: ['抱歉', '早上好', '晚安'] }),
                C({ prompt: 'please', sub: '/pliːz/', answer: '请', distractors: ['谢谢', '对不起', '是的'] }),
                C({ prompt: 'friend', sub: '/frend/', answer: '朋友', distractors: ['老师', '家人', '陌生人'] }),
                B('早上好！', ['Good', 'morning', '!'], ['night', 'you'], 'Good morning!'),
                LI('Nice to meet you.', 'Nice to meet you.', ['Nice to see you off.', 'Nice to help you.'], 'en-US'),
                M([['hello', '你好'], ['sorry', '抱歉'], ['yes', '是的'], ['goodbye', '再见']]),
                S('Hello, nice to meet you.', '你好，很高兴认识你。', '/həˈləʊ naɪs tə miːt juː/', 'meet 的 /t/ 与 you 连读，会更自然', 88)
              ]
            },
            {
              id: 'en-u1-l2', title: 'be 动词咒语', sub: 'To Be', focus: 'grammar', icon: 'pen', xp: 45, minutes: 5,
              steps: [
                N('be 动词的三副面孔', 'am 只跟着 I，is 跟着 he / she / it，are 跟着 you / we / they。把这句话当作咒语记住，句子骨架就立起来了。'),
                C({ prompt: 'I ___ a traveler.', answer: 'am', distractors: ['is', 'are', 'be'], say: 'I am a traveler.', lang: 'en-US', q: '选择正确的 be 动词' }),
                C({ prompt: 'She ___ my friend.', answer: 'is', distractors: ['am', 'are', 'be'], say: 'She is my friend.', lang: 'en-US', q: '选择正确的 be 动词' }),
                C({ prompt: 'They ___ from Spain.', answer: 'are', distractors: ['is', 'am', 'be'], say: 'They are from Spain.', lang: 'en-US', q: '选择正确的 be 动词' }),
                B('我是一个学习者。', ['I', 'am', 'a', 'learner', '.'], ['is', 'student'], 'I am a learner.'),
                B('你是我的朋友。', ['You', 'are', 'my', 'friend', '.'], ['is', 'your'], 'You are my friend.'),
                M([['I', 'am'], ['You', 'are'], ['She', 'is'], ['They', 'are']]),
                S('I am a language explorer.', '我是一名语言探索者。', '/aɪ æm ə ˈlæŋɡwɪdʒ ɪkˈsplɔːrə/', 'am 弱读，重心落在 explorer 上', 86)
              ]
            },
            {
              id: 'en-u1-l3', title: '晨间耳语', sub: 'Morning Murmurs', focus: 'listening', icon: 'headphones', xp: 45, minutes: 5,
              steps: [
                N('把耳朵借给风', '先听整体语调，再抓关键词。听不清时可以点击慢速播放——真实对话里，语调比每个音节更重要。', 'headphones'),
                LI('Good morning, how are you?', 'Good morning, how are you?', ['Good evening, how old are you?', 'Good morning, what is your name?'], 'en-US'),
                LI("I'm fine, thank you.", "I'm fine, thank you.", ["I'm five, thank you.", "I'm tired, thank you."], 'en-US'),
                LI('See you tomorrow.', 'See you tomorrow.', ['See you tonight.', 'Nice to meet you.'], 'en-US'),
                C({ prompt: 'morning', sub: '/ˈmɔːnɪŋ/', answer: '早晨', distractors: ['夜晚', '下午', '明天'] }),
                B('我很好，谢谢。', ['I', 'am', 'fine', ',', 'thank', 'you', '.'], ['not', 'good'], 'I am fine, thank you.'),
                M([['morning', '早晨'], ['tomorrow', '明天'], ['fine', '很好'], ['see', '看见']]),
                S('Good morning! How are you?', '早上好！你好吗？', '/ɡʊd ˈmɔːnɪŋ haʊ ɑː juː/', '问句末尾语调上扬，像是在邀请对方', 87)
              ]
            },
            {
              id: 'en-u1-l4', title: '自我介绍仪式', sub: 'Introduce Yourself', focus: 'speaking', icon: 'mic', xp: 50, minutes: 5,
              steps: [
                N('口语咒语：先开口，再完美', '别等到「准备好」才说。按住麦克风跟读，先模仿节奏，再修正发音。每一次开口，语灵都会更亮一点。', 'mic'),
                S('My name is Aria.', '我叫 Aria。', '/maɪ neɪm ɪz ˈɑːriə/', '姓名重读，语调平稳收尾', 90),
                S("I'm from China.", '我来自中国。', '/aɪm frəm ˈtʃaɪnə/', 'from 在句中弱读为 /frəm/', 87),
                S("I'm learning English.", '我正在学英语。', '/aɪm ˈlɜːnɪŋ ˈɪŋɡlɪʃ/', 'learning 的 /ŋ/ 要收住，不要拖长', 83),
                LI('Where are you from?', 'Where are you from?', ['What are you from?', 'Where do you come?'], 'en-US'),
                B('很高兴认识你。', ['Nice', 'to', 'meet', 'you', '.'], ['see', 'too'], 'Nice to meet you.'),
                S('I am happy to be here.', '我很高兴来到这里。', '/aɪ æm ˈhæpi tə biː hɪə/', 'happy 重读，be here 连读', 85)
              ]
            },
            {
              id: 'en-u1-l5', title: '启程试炼', sub: 'Trial of Departure', focus: 'boss', icon: 'skull', xp: 80, minutes: 6, boss: true,
              steps: [
                N('试炼开启', '守门语灵将检验你在这座岛上学会的一切。连续答对可以积攒连击，连击越高，经验越多。', 'sword'),
                C({ prompt: 'thank you', answer: '谢谢', distractors: ['再见', '请', '抱歉'] }),
                C({ prompt: 'They ___ my friends.', answer: 'are', distractors: ['is', 'am', 'be'], q: '选择正确的 be 动词', say: 'They are my friends.', lang: 'en-US' }),
                LI('Nice to meet you, Aria.', 'Nice to meet you, Aria.', ['Nice to see you, Aria.', 'Nice to meet you too, Anna.'], 'en-US'),
                B('早上好，朋友！', ['Good', 'morning', ',', 'friend', '!'], ['night', 'teacher'], 'Good morning, friend!'),
                M([['hello', '你好'], ['friend', '朋友'], ['morning', '早晨'], ['goodbye', '再见']]),
                S('Hello! I am a traveler.', '你好！我是一名旅者。', '/həˈləʊ aɪ æm ə ˈtrævələ/', '整体连读，保持轻快节奏', 86),
                C({ prompt: '___ she your friend?', answer: 'Is', distractors: ['Are', 'Am', 'Be'], q: '选择正确的 be 动词', say: 'Is she your friend?', lang: 'en-US' })
              ]
            }
          ]
        },
        {
          id: 'en-u2', code: 'A1', title: '市集奇遇', sub: 'The Market', gem: 25,
          desc: '在漂浮市集里点一杯咖啡，用英语完成第一笔交易。',
          lessons: [
            {
              id: 'en-u2-l1', title: '食物与饮料', sub: 'Food & Drinks', focus: 'vocab', icon: 'sparkles', xp: 45, minutes: 4,
              steps: [
                C({ prompt: 'apple', sub: '/ˈæpl/', answer: '苹果', distractors: ['面包', '咖啡', '米饭'] }),
                C({ prompt: 'bread', sub: '/bred/', answer: '面包', distractors: ['牛奶', '鸡蛋', '茶'] }),
                C({ prompt: 'water', sub: '/ˈwɔːtə/', answer: '水', distractors: ['咖啡', '牛奶', '茶'] }),
                C({ prompt: 'coffee', sub: '/ˈkɒfi/', answer: '咖啡', distractors: ['水', '苹果', '米饭'] }),
                B('我想要一些水。', ['I', 'would', 'like', 'some', 'water', '.'], ['eat', 'coffee'], 'I would like some water.'),
                LI('How much is this?', 'How much is this?', ['How many is this?', 'How old is this?'], 'en-US'),
                M([['apple', '苹果'], ['bread', '面包'], ['tea', '茶'], ['rice', '米饭']]),
                S('I would like a cup of tea.', '我想要一杯茶。', '/aɪ wʊd laɪk ə kʌp əv tiː/', 'would like 连读，cup of 弱读', 84)
              ]
            },
            {
              id: 'en-u2-l2', title: '一般现在时', sub: 'Present Simple', focus: 'grammar', icon: 'pen', xp: 45, minutes: 5,
              steps: [
                N('第三人称单数的尾巴', '当主语是 he / she / it 时，动词要长出一个小尾巴 -s：drink → drinks。这是英语最温柔也最容易忘掉的规则。'),
                C({ prompt: 'She ___ coffee every morning.', answer: 'drinks', distractors: ['drink', 'drinking', 'drank'], q: '选择正确的动词形式', say: 'She drinks coffee every morning.', lang: 'en-US' }),
                C({ prompt: 'I ___ to school by bus.', answer: 'go', distractors: ['goes', 'going', 'gone'], q: '选择正确的动词形式', say: 'I go to school by bus.', lang: 'en-US' }),
                C({ prompt: 'He ___ not like tea.', answer: 'does', distractors: ['do', 'is', 'did'], q: '选择正确的助动词', say: 'He does not like tea.', lang: 'en-US' }),
                B('她每天早上喝咖啡。', ['She', 'drinks', 'coffee', 'every', 'morning', '.'], ['drink', 'drinking'], 'She drinks coffee every morning.'),
                B('我们周末去市集。', ['We', 'go', 'to', 'the', 'market', 'on', 'weekends', '.'], ['goes', 'in'], 'We go to the market on weekends.'),
                M([['always', '总是'], ['never', '从不'], ['often', '经常'], ['sometimes', '有时']]),
                S('She drinks coffee every morning.', '她每天早上喝咖啡。', '/ʃiː drɪŋks ˈkɒfi ˈevri ˈmɔːnɪŋ/', 'drinks 的 /ks/ 要清楚', 85)
              ]
            },
            {
              id: 'en-u2-l3', title: '点单时刻', sub: 'At the Counter', focus: 'listening', icon: 'headphones', xp: 50, minutes: 5,
              steps: [
                LI("I'd like a cup of tea, please.", "I'd like a cup of tea, please.", ["I'd like a cup of coffee, please.", "I like a cup of tea, please."], 'en-US'),
                LI('That will be five dollars.', 'That will be five dollars.', ['That will be four dollars.', 'That will be nine dollars.'], 'en-US'),
                LI('Here you are. Have a nice day!', 'Here you are. Have a nice day!', ['Here you are. Have a nice trip!', 'Here you go. Have a good night!'], 'en-US'),
                C({ prompt: 'dollar', sub: '/ˈdɒlə/', answer: '美元', distractors: ['欧元', '英镑', '日元'] }),
                B('我想要一杯咖啡。', ['I', 'would', 'like', 'a', 'cup', 'of', 'coffee', '.'], ['tea', 'some'], 'I would like a cup of coffee.'),
                M([['tea', '茶'], ['coffee', '咖啡'], ['cup', '杯子'], ['dollar', '美元']]),
                S("I'd like a cup of tea, please.", '请给我一杯茶。', '/aɪd laɪk ə kʌp əv tiː pliːz/', "I'd 的 /d/ 轻到几乎听不见", 82)
              ]
            },
            {
              id: 'en-u2-l4', title: '市集守护者', sub: 'Guardian of the Market', focus: 'boss', icon: 'skull', xp: 85, minutes: 6, boss: true,
              steps: [
                N('守护者苏醒', '市集守护者只认流利的交易者。答对全部问题，带回它守护的宝石。', 'shield'),
                C({ prompt: 'How much ___ this apple?', answer: 'is', distractors: ['are', 'am', 'do'], q: '选择正确的 be 动词' }),
                B('她每天晚上喝茶。', ['She', 'drinks', 'tea', 'every', 'evening', '.'], ['drink', 'morning'], 'She drinks tea every evening.'),
                LI('That will be three dollars.', 'That will be three dollars.', ['That will be free dollars.', 'That will be three euros.'], 'en-US'),
                M([['bread', '面包'], ['water', '水'], ['apple', '苹果'], ['coffee', '咖啡']]),
                S("I'd like some bread and water, please.", '我想要一些面包和水，谢谢。', '/aɪd laɪk sʌm bred ənd ˈwɔːtə pliːz/', 'and 弱读为 /ən/', 84),
                C({ prompt: 'He ___ like coffee.', answer: 'does not', distractors: ['do not', 'is not', 'not'], q: '选择正确的否定形式' })
              ]
            }
          ]
        },
        {
          id: 'en-u3', code: 'A2', title: '旅途关隘', sub: 'The Pass', gem: 30,
          desc: '越过云雾关隘，用过去时讲述你的旅行。',
          lessons: [
            {
              id: 'en-u3-l1', title: '旅行装备', sub: 'Travel Gear', focus: 'vocab', icon: 'sparkles', xp: 50, minutes: 4,
              steps: [
                C({ prompt: 'airport', sub: '/ˈeəpɔːt/', answer: '机场', distractors: ['车站', '酒店', '港口'] }),
                C({ prompt: 'ticket', sub: '/ˈtɪkɪt/', answer: '票', distractors: ['护照', '地图', '行李'] }),
                C({ prompt: 'hotel', sub: '/həʊˈtel/', answer: '酒店', distractors: ['机场', '餐厅', '博物馆'] }),
                C({ prompt: 'passport', sub: '/ˈpɑːspɔːt/', answer: '护照', distractors: ['地图', '车票', '钱包'] }),
                B('我的护照在包里。', ['My', 'passport', 'is', 'in', 'the', 'bag', '.'], ['map', 'on'], 'My passport is in the bag.'),
                LI('Where is the train station?', 'Where is the train station?', ['Where is the bus station?', 'When is the train leaving?'], 'en-US'),
                M([['airport', '机场'], ['hotel', '酒店'], ['map', '地图'], ['train', '火车']]),
                S('Excuse me, where is the hotel?', '打扰一下，酒店在哪里？', '/ɪkˈskjuːz miː weə ɪz ðə həʊˈtel/', 'Excuse me 语调轻，where 重读', 84)
              ]
            },
            {
              id: 'en-u3-l2', title: '过去时之门', sub: 'Past Tense', focus: 'grammar', icon: 'pen', xp: 55, minutes: 5,
              steps: [
                N('时间之门向后开', '规则动词加 -ed，不规则动词要单独记住：go → went，buy → bought，see → saw。be 动词在过去时里分成 was / were。'),
                C({ prompt: 'Yesterday I ___ to the museum.', answer: 'went', distractors: ['go', 'goes', 'going'], q: '选择正确的过去式', say: 'Yesterday I went to the museum.', lang: 'en-US' }),
                C({ prompt: 'She ___ a new bag yesterday.', answer: 'bought', distractors: ['buy', 'buys', 'buying'], q: '选择正确的过去式', say: 'She bought a new bag yesterday.', lang: 'en-US' }),
                C({ prompt: 'We ___ not tired last night.', answer: 'were', distractors: ['was', 'are', 'be'], q: '选择正确的过去式', say: 'We were not tired last night.', lang: 'en-US' }),
                B('上周我去了东京。', ['Last', 'week', 'I', 'went', 'to', 'Tokyo', '.'], ['go', 'goes'], 'Last week I went to Tokyo.'),
                B('我们昨天不累。', ['We', 'were', 'not', 'tired', 'yesterday', '.'], ['was', 'today'], 'We were not tired yesterday.'),
                M([['went', '去（过去式）'], ['bought', '买（过去式）'], ['saw', '看见（过去式）'], ['was', '是（过去式）']]),
                S('Last week I went to Tokyo.', '上周我去了东京。', '/lɑːst wiːk aɪ went tə ˈtəʊkiəʊ/', 'went to 连读，Tokyo 重音在首音节', 85)
              ]
            },
            {
              id: 'en-u3-l3', title: '问路对话', sub: 'Asking the Way', focus: 'speaking', icon: 'mic', xp: 55, minutes: 5,
              steps: [
                N('迷路也是一种剧情', '问路时先说 Excuse me，对方会更愿意停下来。听不懂就说 Could you say that again? ——这句话本身就是高级口语。', 'compass'),
                S('Excuse me, where is the train station?', '打扰一下，火车站在哪里？', '/ɪkˈskjuːz miː weə ɪz ðə treɪn ˈsteɪʃn/', 'station 的 /ʃ/ 要清晰', 83),
                S('Go straight and turn left.', '一直走，然后左转。', '/ɡəʊ streɪt ənd tɜːn left/', 'straight 的 /str/ 不要拆开', 86),
                S('It is next to the museum.', '它在博物馆旁边。', '/ɪt ɪz nekst tə ðə mjuˈziːəm/', 'next to 连读成 /neks tə/', 84),
                LI('Is it far from here?', 'Is it far from here?', ['Is it far from home?', 'Is it near from here?'], 'en-US'),
                B('一直走然后右转。', ['Go', 'straight', 'and', 'turn', 'right', '.'], ['left', 'stop'], 'Go straight and turn right.'),
                S('Could you say that again, please?', '你能再说一遍吗？', '/kʊd juː seɪ ðæt əˈɡen pliːz/', 'Could you 连读，语气保持礼貌', 87)
              ]
            },
            {
              id: 'en-u3-l4', title: '关隘试炼', sub: 'Trial of the Pass', focus: 'boss', icon: 'skull', xp: 90, minutes: 6, boss: true,
              steps: [
                N('云桥上的考验', '守关者会同时检验词汇、过去时与听力。保持节奏，连击会替你打开云桥。', 'crown'),
                C({ prompt: 'We ___ to the airport yesterday.', answer: 'went', distractors: ['go', 'goes', 'going'], q: '选择正确的过去式' }),
                C({ prompt: 'passport', answer: '护照', distractors: ['车票', '地图', '酒店'] }),
                LI('Go straight and turn right.', 'Go straight and turn right.', ['Go straight and turn left.', 'Go slowly and turn right.'], 'en-US'),
                B('我的票在酒店里。', ['My', 'ticket', 'is', 'in', 'the', 'hotel', '.'], ['passport', 'on'], 'My ticket is in the hotel.'),
                M([['airport', '机场'], ['ticket', '票'], ['hotel', '酒店'], ['passport', '护照']]),
                S('Excuse me, is it far from here?', '打扰一下，离这里远吗？', '/ɪkˈskjuːz miː ɪz ɪt fɑː frəm hɪə/', 'it is 可连读成 /ɪts/，保持自然', 85),
                C({ prompt: 'Yesterday she ___ a map.', answer: 'bought', distractors: ['buy', 'buys', 'buying'], q: '选择正确的过去式' })
              ]
            }
          ]
        },
        {
          id: 'en-u4', code: 'B1', title: '星辉议会', sub: 'The Starlight Council', gem: 40,
          desc: '登上星辉议会，用完成时与观点表达争取一席之地。',
          lessons: [
            {
              id: 'en-u4-l1', title: '议会聆听', sub: 'Council Hearing', focus: 'listening', icon: 'headphones', xp: 60, minutes: 5,
              steps: [
                LI('Could you share your thoughts on the project?', 'Could you share your thoughts on the project?', ['Could you share your heart on the project?', 'Could you show your thoughts on the program?'], 'en-US'),
                LI('I think we should focus on the user experience.', 'I think we should focus on the user experience.', ['I think we should focus on the user expense.', 'I think we must focus on the new experience.'], 'en-US'),
                LI("Let's schedule a follow-up meeting next week.", "Let's schedule a follow-up meeting next week.", ["Let's schedule a follow-up meeting next month.", "Let's cancel the follow-up meeting next week."], 'en-US'),
                C({ prompt: 'deadline', sub: '/ˈdedlaɪn/', answer: '截止日期', distractors: ['截止时间后', '开场时间', '休假日'] }),
                B('我们需要更多时间。', ['We', 'need', 'more', 'time', '.'], ['less', 'money'], 'We need more time.'),
                M([['deadline', '截止日期'], ['feedback', '反馈'], ['schedule', '安排'], ['project', '项目']]),
                S('Thank you for your feedback.', '感谢你的反馈。', '/θæŋk juː fə jɔː ˈfiːdbæk/', 'thank 的 /θ/ 舌尖轻触上齿', 88)
              ]
            },
            {
              id: 'en-u4-l2', title: '现在完成时', sub: 'Present Perfect', focus: 'grammar', icon: 'pen', xp: 60, minutes: 5,
              steps: [
                N('把过去和现在缝在一起', 'have / has + 过去分词，表示过去的动作与现在有关：I have finished（所以现在有空）。already / yet / since / for 是它最常见的伙伴。'),
                C({ prompt: 'I have ___ this book twice.', answer: 'read', distractors: ['reads', 'reading', 'readed'], q: '选择正确的过去分词', say: 'I have read this book twice.', lang: 'en-US' }),
                C({ prompt: 'She has ___ here for two years.', answer: 'lived', distractors: ['live', 'living', 'lives'], q: '选择正确的过去分词', say: 'She has lived here for two years.', lang: 'en-US' }),
                C({ prompt: 'They have ___ the task.', answer: 'finished', distractors: ['finish', 'finishing', 'finishes'], q: '选择正确的过去分词', say: 'They have finished the task.', lang: 'en-US' }),
                B('我已经完成了任务。', ['I', 'have', 'finished', 'the', 'task', '.'], ['finish', 'did'], 'I have finished the task.'),
                B('他去过巴黎。', ['He', 'has', 'been', 'to', 'Paris', '.'], ['go', 'went'], 'He has been to Paris.'),
                M([['already', '已经'], ['yet', '还（未）'], ['since', '自从'], ['for', '持续']]),
                S('I have finished the task.', '我已经完成了任务。', '/aɪ hæv ˈfɪnɪʃt ðə tɑːsk/', 'have 弱读，finished 的 /t/ 轻收', 86)
              ]
            },
            {
              id: 'en-u4-l3', title: '星辉答辩', sub: 'Council Defense', focus: 'boss', icon: 'skull', xp: 100, minutes: 7,
              boss: true,
              steps: [
                N('最终试炼', '议会长老正在注视你。用你学过的全部武器完成这场答辩，证明自己配得上星辉徽记。', 'trophy'),
                C({ prompt: 'We ___ already finished the project.', answer: 'have', distractors: ['has', 'are', 'do'], q: '选择正确的助动词' }),
                LI('Could you share your thoughts on the project?', 'Could you share your thoughts on the project?', ['Could you share your heart on the project?', 'Would you share your thoughts on the program?'], 'en-US'),
                B('她在这里住了两年。', ['She', 'has', 'lived', 'here', 'for', 'two', 'years', '.'], ['live', 'since'], 'She has lived here for two years.'),
                M([['schedule', '安排'], ['feedback', '反馈'], ['deadline', '截止日期'], ['project', '项目']]),
                S('I have finished the task, and I am ready to share my thoughts.', '我已经完成任务，并准备好分享我的想法。', '/aɪ hæv ˈfɪnɪʃt ðə tɑːsk ænd aɪ æm redi tə ʃeə maɪ θɔːts/', '长句要分意群停顿，thoughts 的 /θ/ 清晰', 85),
                C({ prompt: 'They ___ not arrived yet.', answer: 'have', distractors: ['has', 'are', 'did'], q: '选择正确的助动词' }),
                B('我们需要更多时间来完成项目。', ['We', 'need', 'more', 'time', 'to', 'finish', 'the', 'project', '.'], ['less', 'finished'], 'We need more time to finish the project.')
              ]
            }
          ]
        },
        {
          id: 'en-p1', code: 'A1', stage: '小学', title: '彩虹学园', sub: 'Rainbow Campus', gem: 20,
          desc: '颜色、动物、数字与家人，用最简单的英语认识世界。',
          lessons: [
            {
              id: 'en-p1-l1', title: '颜色与动物', sub: 'Colors & Animals', focus: 'vocab', icon: 'sparkles', xp: 40, minutes: 4,
              steps: [
                C({ prompt: 'red', sub: '/red/', answer: '红色', distractors: ['蓝色', '绿色', '黄色'] }),
                C({ prompt: 'blue', sub: '/bluː/', answer: '蓝色', distractors: ['红色', '黑色', '白色'] }),
                C({ prompt: 'cat', sub: '/kæt/', answer: '猫', distractors: ['狗', '鸟', '鱼'] }),
                C({ prompt: 'dog', sub: '/dɒɡ/', answer: '狗', distractors: ['猫', '兔子', '马'] }),
                B('这是一只猫。', ['This', 'is', 'a', 'cat', '.'], ['dog', 'are'], 'This is a cat.'),
                LI('The cat is black.', 'The cat is black.', ['The dog is black.', 'The cat is white.'], 'en-US'),
                M([['red', '红色'], ['blue', '蓝色'], ['cat', '猫'], ['dog', '狗']]),
                S('This is a red bird.', '这是一只红色的鸟。', '/ðɪs ɪz ə red bɜːd/', 'this 的 /ð/ 舌尖轻触上齿', 85)
              ]
            },
            {
              id: 'en-p1-l2', title: '数字与时间', sub: 'Numbers & Time', focus: 'listening', icon: 'headphones', xp: 45, minutes: 5,
              steps: [
                N('数字的节拍', 'one 到 ten 是英语的第一段节拍。听数字时先抓重音，再把它们连成一串。', 'headphones'),
                LI('I have two apples.', 'I have two apples.', ['I have three apples.', 'I have two oranges.'], 'en-US'),
                LI("It is seven o'clock.", "It is seven o'clock.", ["It is eleven o'clock.", "It is seven o five."], 'en-US'),
                LI('How old are you?', 'How old are you?', ['How are you?', 'How much are you?'], 'en-US'),
                C({ prompt: 'three', sub: '/θriː/', answer: '三', distractors: ['二', '四', '五'] }),
                B('我有三个苹果。', ['I', 'have', 'three', 'apples', '.'], ['two', 'cats'], 'I have three apples.'),
                M([['one', '一'], ['three', '三'], ['five', '五'], ['ten', '十']]),
                S('I have five books.', '我有五本书。', '/aɪ hæv faɪv bʊks/', 'five 的 /v/ 上齿轻触下唇', 84)
              ]
            },
            {
              id: 'en-p1-l3', title: '我的家庭', sub: 'My Family', focus: 'speaking', icon: 'mic', xp: 45, minutes: 5,
              steps: [
                N('介绍家人', 'This is my mother. 是最温柔的开场白。指着照片，一个一个介绍你的家人。', 'mic'),
                S('This is my mother.', '这是我的妈妈。', '/ðɪs ɪz maɪ ˈmʌðə/', 'mother 的 /ð/ 要轻', 88),
                S('I have a brother.', '我有一个哥哥。', '/aɪ hæv ə ˈbrʌðə/', 'have a 连读成 /hævə/', 85),
                S('I love my family.', '我爱我的家人。', '/aɪ lʌv maɪ ˈfæməli/', 'family 重音在首音节', 87),
                LI('This is my father.', 'This is my father.', ['This is my mother.', 'This is my sister.'], 'en-US'),
                B('这是我的爸爸。', ['This', 'is', 'my', 'father', '.'], ['mother', 'your'], 'This is my father.'),
                S('My family is happy.', '我的家庭很幸福。', '/maɪ ˈfæməli ɪz ˈhæpi/', 'happy 的 /h/ 轻送气', 86)
              ]
            },
            {
              id: 'en-p1-l4', title: '彩虹小考', sub: 'Rainbow Trial', focus: 'boss', icon: 'skull', xp: 80, minutes: 6, boss: true,
              steps: [
                N('彩虹小考', '彩虹学园的守护者想看看你今天学会的颜色、数字和家人。答对它们，就能拿到第一枚彩虹徽章。', 'crown'),
                C({ prompt: 'red', answer: '红色', distractors: ['蓝色', '绿色', '黄色'] }),
                C({ prompt: 'three', answer: '三', distractors: ['二', '四', '五'] }),
                LI('This is my sister.', 'This is my sister.', ['This is my brother.', 'This is my mother.'], 'en-US'),
                B('我有两只猫。', ['I', 'have', 'two', 'cats', '.'], ['dog', 'three'], 'I have two cats.'),
                M([['red', '红色'], ['cat', '猫'], ['mother', '妈妈'], ['three', '三']]),
                S('This is my happy family.', '这是我幸福的家庭。', '/ðɪs ɪz maɪ ˈhæpi ˈfæməli/', '连读自然，保持微笑', 85),
                C({ prompt: 'blue', answer: '蓝色', distractors: ['红色', '绿色', '黄色'] })
              ]
            }
          ]
        },
        {
          id: 'en-j1', code: 'A2', stage: '初中', title: '青春回廊', sub: 'Campus Corridor', gem: 25,
          desc: '校园生活、兴趣计划与比较表达，说出你的初中日常。',
          lessons: [
            {
              id: 'en-j1-l1', title: '校园生活', sub: 'School Life', focus: 'vocab', icon: 'sparkles', xp: 50, minutes: 4,
              steps: [
                C({ prompt: 'subject', sub: '/ˈsʌbdʒɪkt/', answer: '科目', distractors: ['教室', '考试', '假期'] }),
                C({ prompt: 'library', sub: '/ˈlaɪbrəri/', answer: '图书馆', distractors: ['操场', '食堂', '实验室'] }),
                C({ prompt: 'playground', sub: '/ˈpleɪɡraʊnd/', answer: '操场', distractors: ['图书馆', '宿舍', '办公室'] }),
                C({ prompt: 'homework', sub: '/ˈhəʊmwɜːk/', answer: '家庭作业', distractors: ['课堂笔记', '课程表', '社团活动'] }),
                B('我每天在图书馆学习。', ['I', 'study', 'in', 'the', 'library', 'every', 'day', '.'], ['playground', 'on'], 'I study in the library every day.'),
                LI('Our school library opens at eight.', 'Our school library opens at eight.', ['Our school library closes at eight.', 'Our school gym opens at eight.'], 'en-US'),
                M([['subject', '科目'], ['library', '图书馆'], ['playground', '操场'], ['homework', '家庭作业']]),
                S('I usually do my homework after school.', '我通常放学后做作业。', '/aɪ ˈjuːʒuəli duː maɪ ˈhəʊmwɜːk ˈɑːftə skuːl/', 'usually 的 /ʒ/ 要柔和', 84)
              ]
            },
            {
              id: 'en-j1-l2', title: '校园广播', sub: 'School Radio', focus: 'listening', icon: 'headphones', xp: 50, minutes: 5,
              steps: [
                N('抓住广播里的关键信息', '校园广播通常包含时间、地点和活动。先听疑问词，再定位数字和人名。', 'headphones'),
                LI('The music club meets on Friday afternoon.', 'The music club meets on Friday afternoon.', ['The music club meets on Friday morning.', 'The math club meets on Friday afternoon.'], 'en-US'),
                LI('Please bring your notebook to class.', 'Please bring your notebook to class.', ['Please bring your textbook to class.', 'Please bring your lunchbox to school.'], 'en-US'),
                LI('The football match starts at four thirty.', 'The football match starts at four thirty.', ['The basketball match starts at four thirty.', 'The football match starts at five thirty.'], 'en-US'),
                C({ prompt: 'club', sub: '/klʌb/', answer: '社团', distractors: ['课程', '比赛', '假期'] }),
                B('我们周五下午见面。', ['We', 'meet', 'on', 'Friday', 'afternoon', '.'], ['Monday', 'morning'], 'We meet on Friday afternoon.'),
                M([['club', '社团'], ['match', '比赛'], ['notebook', '笔记本'], ['Friday', '星期五']]),
                S('Our music club meets every Friday.', '我们的音乐社团每周五活动。', '/aʊə ˈmjuːzɪk klʌb miːts ˈevri ˈfraɪdeɪ/', 'meets every 连读', 85)
              ]
            },
            {
              id: 'en-j1-l3', title: '兴趣与计划', sub: 'Hobbies & Plans', focus: 'speaking', icon: 'mic', xp: 55, minutes: 5,
              steps: [
                N('把兴趣说成故事', '不要只说 I like...。加上 because 和 plan，你的表达就从一个词变成一段故事。', 'mic'),
                S('I am interested in science.', '我对科学感兴趣。', '/aɪ æm ˈɪntrəstɪd ɪn ˈsaɪəns/', 'interested in 连读', 86),
                S('I plan to join the basketball team.', '我打算加入篮球队。', '/aɪ plæn tə dʒɔɪn ðə ˈbɑːskɪtbɔːl tiːm/', 'plan to 的 /t/ 轻读', 84),
                S('What do you do in your free time?', '你空闲时间做什么？', '/wɒt duː juː duː ɪn jɔː friː taɪm/', '疑问句末尾上扬', 83),
                LI('I enjoy reading English stories.', 'I enjoy reading English stories.', ['I enjoy writing English stories.', 'I enjoy reading English newspapers.'], 'en-US'),
                B('我对音乐感兴趣。', ['I', 'am', 'interested', 'in', 'music', '.'], ['science', 'on'], 'I am interested in music.'),
                S('I want to improve my English this term.', '这学期我想提高英语。', '/aɪ wɒnt tə ɪmˈpruːv maɪ ˈɪŋɡlɪʃ ðɪs tɜːm/', 'improve 重音在第二音节', 85)
              ]
            },
            {
              id: 'en-j1-l4', title: '青春试炼', sub: 'Youth Trial', focus: 'boss', icon: 'skull', xp: 90, minutes: 6, boss: true,
              steps: [
                N('青春试炼', '回廊尽头，学生会主席在等你。用校园词汇、广播听力和兴趣表达通过考验。', 'shield'),
                C({ prompt: 'library', answer: '图书馆', distractors: ['操场', '食堂', '教室'] }),
                LI('The art club meets in Room 203.', 'The art club meets in Room 203.', ['The art club meets in Room 230.', 'The art club meets at Room 203.'], 'en-US'),
                B('我打算加入英语社团。', ['I', 'plan', 'to', 'join', 'the', 'English', 'club', '.'], ['math', 'join'], 'I plan to join the English club.'),
                M([['subject', '科目'], ['club', '社团'], ['library', '图书馆'], ['homework', '作业']]),
                S('I am interested in science and music.', '我对科学和音乐感兴趣。', '/aɪ æm ˈɪntrəstɪd ɪn ˈsaɪəns ənd ˈmjuːzɪk/', 'and 弱读为 /ən/', 84),
                C({ prompt: 'We ___ meet on Friday.', answer: 'will', distractors: ['are', 'do', 'did'], q: '选择正确的将来时助动词', say: 'We will meet on Friday.', lang: 'en-US' }),
                LI('Please hand in your homework tomorrow.', 'Please hand in your homework tomorrow.', ['Please hand in your notebook today.', 'Please take out your homework tomorrow.'], 'en-US')
              ]
            }
          ]
        },
        {
          id: 'en-h1', code: 'B1', stage: '高中', title: '远航学府', sub: 'Voyage Academy', gem: 35,
          desc: '环境议题、新闻听力与观点表达，为高考与更大的世界做准备。',
          lessons: [
            {
              id: 'en-h1-l1', title: '环境与气候', sub: 'Environment & Climate', focus: 'vocab', icon: 'sparkles', xp: 60, minutes: 5,
              steps: [
                C({ prompt: 'environment', sub: '/ɪnˈvaɪrənmənt/', answer: '环境', distractors: ['气候', '能源', '污染'] }),
                C({ prompt: 'pollution', sub: '/pəˈluːʃn/', answer: '污染', distractors: ['环境', '气候', '资源'] }),
                C({ prompt: 'climate', sub: '/ˈklaɪmət/', answer: '气候', distractors: ['天气', '污染', '温度'] }),
                C({ prompt: 'renewable', sub: '/rɪˈnjuːəbl/', answer: '可再生的', distractors: ['有限的', '昂贵的', '危险的'] }),
                C({ prompt: 'recycle', sub: '/ˌriːˈsaɪkl/', answer: '回收利用', distractors: ['浪费', '燃烧', '排放'] }),
                B('我们应该保护环境。', ['We', 'should', 'protect', 'the', 'environment', '.'], ['pollute', 'climate'], 'We should protect the environment.'),
                LI('Renewable energy is important for our future.', 'Renewable energy is important for our future.', ['Renewable energy is expensive for our future.', 'Renewable energy is important for our planet.'], 'en-US'),
                M([['environment', '环境'], ['pollution', '污染'], ['climate', '气候'], ['recycle', '回收']]),
                S('We must take action to reduce pollution.', '我们必须采取行动减少污染。', '/wiː mʌst teɪk ˈækʃn tə rɪˈdjuːs pəˈluːʃn/', 'take action 连读，重音落在 action', 86)
              ]
            },
            {
              id: 'en-h1-l2', title: '新闻听力', sub: 'News Listening', focus: 'listening', icon: 'headphones', xp: 60, minutes: 5,
              steps: [
                N('新闻听力的三把钥匙', '谁、做了什么、为什么。抓住这三个信息，新闻就不再是一串模糊的声音。', 'headphones'),
                LI('World leaders met to discuss climate change.', 'World leaders met to discuss climate change.', ['World leaders met to discuss trade change.', 'Local leaders met to discuss climate change.'], 'en-US'),
                LI('The city plans to build more green spaces.', 'The city plans to build more green spaces.', ['The city plans to build more car parks.', 'The country plans to build more green spaces.'], 'en-US'),
                LI('Volunteers collected over two tons of plastic waste.', 'Volunteers collected over two tons of plastic waste.', ['Volunteers collected over two tons of paper waste.', 'Volunteers collected about two tons of plastic bags.'], 'en-US'),
                C({ prompt: 'volunteer', sub: '/ˌvɒlənˈtɪə/', answer: '志愿者', distractors: ['科学家', '记者', '游客'] }),
                B('这座城市将建造更多绿地。', ['The', 'city', 'will', 'build', 'more', 'green', 'spaces', '.'], ['less', 'roads'], 'The city will build more green spaces.'),
                M([['climate', '气候'], ['energy', '能源'], ['waste', '废弃物'], ['volunteer', '志愿者']]),
                S('The report shows that climate change is serious.', '报告显示气候变化形势严峻。', '/ðə rɪˈpɔːt ʃəʊz ðæt ˈklaɪmət tʃeɪndʒ ɪz ˈsɪəriəs/', 'that 弱读，serious 重音在首音节', 85)
              ]
            },
            {
              id: 'en-h1-l3', title: '观点表达', sub: 'Expressing Opinions', focus: 'speaking', icon: 'mic', xp: 65, minutes: 5,
              steps: [
                N('让观点有骨架', 'In my opinion 开头，because 给理由，therefore 收尾。三句话，就是一个有骨架的观点。', 'mic'),
                S('In my opinion, we should protect the environment.', '在我看来，我们应该保护环境。', '/ɪn maɪ əˈpɪnjən wiː ʃʊd prəˈtekt ðə ɪnˈvaɪrənmənt/', 'opinion 重音在第二音节', 86),
                S('I believe that small actions can make a difference.', '我相信小小的行动也能带来改变。', '/aɪ bɪˈliːv ðæt smɔːl ˈækʃnz kən meɪk ə ˈdɪfrəns/', 'that 弱读，difference 重音在首音节', 85),
                S('Every small step counts.', '每一小步都算数。', '/ˈevri smɔːl step kaʊnts/', 'counts 的 /ts/ 轻收', 88),
                LI('I think recycling is a good place to start.', 'I think recycling is a good place to start.', ['I think reducing is a good place to start.', 'I think recycling is a hard place to start.'], 'en-US'),
                B('我认为我们应该少用塑料袋。', ['I', 'think', 'we', 'should', 'use', 'fewer', 'plastic', 'bags', '.'], ['more', 'paper'], 'I think we should use fewer plastic bags.'),
                S('Therefore, everyone should take part in it.', '因此，每个人都应该参与其中。', '/ˈðeəfɔː ˈevriwʌn ʃʊd teɪk pɑːt ɪn ɪt/', 'take part in 连读', 84)
              ]
            },
            {
              id: 'en-h1-l4', title: '高考试炼', sub: 'Gaokao Trial', focus: 'boss', icon: 'skull', xp: 110, minutes: 7, boss: true,
              steps: [
                N('远航试炼', '学府塔顶的高考之灵会检验你的词汇、听力与观点表达。稳住节奏，把学过的句子说完整。', 'trophy'),
                C({ prompt: 'pollution', answer: '污染', distractors: ['环境', '气候', '能源'] }),
                LI('The government will invest in clean energy.', 'The government will invest in clean energy.', ['The government will invest in clean water.', 'The company will invest in clean energy.'], 'en-US'),
                B('我们应该采取行动保护环境。', ['We', 'should', 'take', 'action', 'to', 'protect', 'the', 'environment', '.'], ['pollute', 'action'], 'We should take action to protect the environment.'),
                M([['environment', '环境'], ['pollution', '污染'], ['renewable', '可再生的'], ['recycle', '回收']]),
                S("In my opinion, protecting the environment is everyone's duty.", '在我看来，保护环境是每个人的责任。', '/ɪn maɪ əˈpɪnjən prəˈtektɪŋ ðə ɪnˈvaɪrənmənt ɪz ˈevriwʌnz ˈdjuːti/', '长句按意群停顿', 85),
                C({ prompt: 'The number of volunteers ___ increasing.', answer: 'is', distractors: ['are', 'be', 'have'], q: '选择正确的谓语动词', say: 'The number of volunteers is increasing.', lang: 'en-US' }),
                LI('We can make a difference if we work together.', 'We can make a difference if we work together.', ['We can make a decision if we work together.', 'We can make a difference if we walk together.'], 'en-US')
              ]
            }
          ]
        },
        {
          id: 'en-z1', code: 'B2', stage: '专升本', title: '升华之门', sub: 'Gate of Ascent', gem: 45,
          desc: '学术词汇、短文听力与观点陈述，衔接本科阶段的学习。',
          lessons: [
            {
              id: 'en-z1-l1', title: '学术核心词汇', sub: 'Academic Words', focus: 'vocab', icon: 'sparkles', xp: 65, minutes: 5,
              steps: [
                C({ prompt: 'analyze', sub: '/ˈænəlaɪz/', answer: '分析', distractors: ['总结', '描述', '记录'] }),
                C({ prompt: 'significant', sub: '/sɪɡˈnɪfɪkənt/', answer: '重要的；显著的', distractors: ['微小的', '困难的', '危险的'] }),
                C({ prompt: 'contribute', sub: '/kənˈtrɪbjuːt/', answer: '贡献；促成', distractors: ['减少', '阻止', '复制'] }),
                C({ prompt: 'approach', sub: '/əˈprəʊtʃ/', answer: '方法；途径', distractors: ['结果', '问题', '目标'] }),
                C({ prompt: 'evidence', sub: '/ˈevɪdəns/', answer: '证据', distractors: ['观点', '结论', '假设'] }),
                B('这项研究提供了有力的证据。', ['The', 'study', 'provides', 'strong', 'evidence', '.'], ['weak', 'analyze'], 'The study provides strong evidence.'),
                LI('The data suggest that the new approach is effective.', 'The data suggest that the new approach is effective.', ['The data suggest that the old approach is effective.', 'The data show that the new method is expensive.'], 'en-US'),
                M([['analyze', '分析'], ['evidence', '证据'], ['approach', '方法'], ['contribute', '贡献']]),
                S('This study analyzes the factors that contribute to success.', '这项研究分析了促成成功的因素。', '/ðɪs ˈstʌdi ˈænəlaɪzɪz ðə ˈfæktəz ðæt kənˈtrɪbjuːt tə səkˈses/', 'factors that 连读，success 重音在第二音节', 85)
              ]
            },
            {
              id: 'en-z1-l2', title: '短文听力', sub: 'Passage Listening', focus: 'listening', icon: 'headphones', xp: 65, minutes: 5,
              steps: [
                N('先听结构，再听细节', '短文通常有开头观点、中间例子、结尾总结。第一遍听结构，第二遍再补数字和名词。', 'headphones'),
                LI('The lecture will begin at nine in the main hall.', 'The lecture will begin at nine in the main hall.', ['The lecture will begin at nine in the small hall.', 'The lecture will end at nine in the main hall.'], 'en-US'),
                LI('Please submit your essay by Friday.', 'Please submit your essay by Friday.', ['Please submit your report by Friday.', 'Please finish your essay by Friday.'], 'en-US'),
                LI('According to the survey, most students prefer online courses.', 'According to the survey, most students prefer online courses.', ['According to the survey, most teachers prefer online courses.', 'According to the report, most students prefer online courses.'], 'en-US'),
                C({ prompt: 'survey', sub: '/ˈsɜːveɪ/', answer: '调查', distractors: ['讲座', '论文', '课程'] }),
                B('请在周五前提交论文。', ['Please', 'submit', 'your', 'essay', 'by', 'Friday', '.'], ['report', 'on'], 'Please submit your essay by Friday.'),
                M([['lecture', '讲座'], ['essay', '论文'], ['survey', '调查'], ['submit', '提交']]),
                S('According to the survey, most students prefer online courses.', '根据调查，大多数学生更喜欢在线课程。', '/əˈkɔːdɪŋ tə ðə ˈsɜːveɪ məʊst ˈstjuːdnts prɪˈfɜː ˈɒnlaɪn ˈkɔːsɪz/', 'According to 连读，prefer 重音在第二音节', 84)
              ]
            },
            {
              id: 'en-z1-l3', title: '观点陈述', sub: 'Presenting Views', focus: 'speaking', icon: 'mic', xp: 70, minutes: 5,
              steps: [
                N('陈述观点的三句话', 'The data suggest that... 引出依据；There is no doubt that... 加强语气；From my perspective... 给出立场。', 'mic'),
                S('The data suggest that the new approach is effective.', '数据显示这种新方法是有效的。', '/ðə ˈdeɪtə səˈdʒest ðæt ðə njuː əˈprəʊtʃ ɪz ɪˈfektɪv/', 'suggest that 连读', 86),
                S('There is no doubt that education changes lives.', '毫无疑问，教育改变人生。', '/ðeər ɪz nəʊ daʊt ðæt ˌedʒuˈkeɪʃn ˈtʃeɪndʒɪz lɪvz/', 'no doubt 重读', 87),
                S('From my perspective, practice is more important than talent.', '在我看来，练习比天赋更重要。', '/frəm maɪ pəˈspektɪv ˈpræktɪs ɪz mɔːr ɪmˈpɔːtnt ðæn ˈtælənt/', 'perspective 重音在第二音节', 84),
                LI('In conclusion, the project has achieved its goal.', 'In conclusion, the project has achieved its goal.', ['In conclusion, the program has achieved its goal.', 'In addition, the project has achieved its goal.'], 'en-US'),
                B('这项研究提供了有力的证据。', ['The', 'study', 'provides', 'strong', 'evidence', '.'], ['weak', 'offer'], 'The study provides strong evidence.'),
                S('I would like to share my point of view.', '我想分享一下我的观点。', '/aɪ wʊd laɪk tə ʃeə maɪ pɔɪnt əv vjuː/', 'point of view 连读', 85)
              ]
            },
            {
              id: 'en-z1-l4', title: '升华试炼', sub: 'Ascension Trial', focus: 'boss', icon: 'skull', xp: 120, minutes: 7, boss: true,
              steps: [
                N('升华试炼', '守门人会用学术词汇、短文听力和观点陈述检验你。把话说完整，把逻辑说清楚。', 'crown'),
                C({ prompt: 'significant', answer: '重要的；显著的', distractors: ['微小的', '困难的', '危险的'] }),
                LI('The evidence supports the main argument of the essay.', 'The evidence supports the main argument of the essay.', ['The evidence supports the main idea of the essay.', 'The example supports the main argument of the essay.'], 'en-US'),
                B('这项研究分析了促成成功的因素。', ['This', 'study', 'analyzes', 'the', 'factors', 'that', 'contribute', 'to', 'success', '.'], ['contributed', 'reason'], 'This study analyzes the factors that contribute to success.'),
                M([['analyze', '分析'], ['significant', '重要的'], ['evidence', '证据'], ['approach', '方法']]),
                S('There is no doubt that hard work leads to progress.', '毫无疑问，努力会带来进步。', '/ðeər ɪz nəʊ daʊt ðæt hɑːd wɜːk liːdz tə ˈprəʊɡres/', 'leads to 连读', 85),
                C({ prompt: 'The data ___ that the approach works.', answer: 'suggest', distractors: ['suggests', 'suggesting', 'suggested'], q: '选择正确的谓语形式', say: 'The data suggest that the approach works.', lang: 'en-US' }),
                LI('In conclusion, the new approach has achieved significant results.', 'In conclusion, the new approach has achieved significant results.', ['In conclusion, the new method has achieved small results.', 'In addition, the new approach has achieved significant results.'], 'en-US')
              ]
            }
          ]
        },
        {
          id: 'en-k1', code: 'C1', stage: '考研', title: '研途星海', sub: 'Sea of Inquiry', gem: 60,
          desc: '学术阅读、讲座听力与复试口语，面向研究生入学考试。',
          lessons: [
            {
              id: 'en-k1-l1', title: '学术阅读词汇', sub: 'Academic Reading', focus: 'vocab', icon: 'sparkles', xp: 70, minutes: 5,
              steps: [
                C({ prompt: 'hypothesis', sub: '/haɪˈpɒθəsɪs/', answer: '假设', distractors: ['结论', '证据', '方法'] }),
                C({ prompt: 'phenomenon', sub: '/fəˈnɒmɪnən/', answer: '现象', distractors: ['本质', '原因', '结果'] }),
                C({ prompt: 'implication', sub: '/ˌɪmplɪˈkeɪʃn/', answer: '含义；影响', distractors: ['例子', '定义', '问题'] }),
                C({ prompt: 'criterion', sub: '/kraɪˈtɪəriən/', answer: '标准', distractors: ['结果', '过程', '变量'] }),
                C({ prompt: 'synthesize', sub: '/ˈsɪnθəsaɪz/', answer: '综合', distractors: ['拆分', '重复', '反驳'] }),
                B('研究者提出了一个新的假设。', ['The', 'researcher', 'proposed', 'a', 'new', 'hypothesis', '.'], ['criterion', 'old'], 'The researcher proposed a new hypothesis.'),
                LI('This phenomenon can be explained by several factors.', 'This phenomenon can be explained by several factors.', ['This problem can be explained by several factors.', 'This phenomenon can be described by several factors.'], 'en-US'),
                M([['hypothesis', '假设'], ['phenomenon', '现象'], ['implication', '含义'], ['criterion', '标准']]),
                S('The findings have important implications for future research.', '这些发现对未来研究具有重要意义。', '/ðə ˈfaɪndɪŋz hæv ɪmˈpɔːtnt ˌɪmplɪˈkeɪʃnz fə ˈfjuːtʃə rɪˈsɜːtʃ/', 'findings 与 have 连读，implications 重音在第三音节', 84)
              ]
            },
            {
              id: 'en-k1-l2', title: '讲座听力', sub: 'Lecture Listening', focus: 'listening', icon: 'headphones', xp: 70, minutes: 5,
              steps: [
                N('讲座听力的信号词', 'however、therefore、for example 是讲座的路标。听到它们，就知道讲者要转折、总结或举例了。', 'headphones'),
                LI('However, the results were not consistent with the hypothesis.', 'However, the results were not consistent with the hypothesis.', ['Therefore, the results were not consistent with the hypothesis.', 'However, the results were consistent with the hypothesis.'], 'en-US'),
                LI('For example, the second group showed a significant improvement.', 'For example, the second group showed a significant improvement.', ['For example, the first group showed a significant improvement.', 'For instance, the second group showed a small improvement.'], 'en-US'),
                LI('Therefore, further research is needed before a conclusion can be drawn.', 'Therefore, further research is needed before a conclusion can be drawn.', ['Therefore, further research is needed before a decision can be made.', 'However, further research is needed before a conclusion can be drawn.'], 'en-US'),
                C({ prompt: 'consistent', sub: '/kənˈsɪstənt/', answer: '一致的', distractors: ['矛盾的', '复杂的', '昂贵的'] }),
                B('因此，还需要进一步研究。', ['Therefore', ',', 'further', 'research', 'is', 'needed', '.'], ['however', 'finished'], 'Therefore, further research is needed.'),
                M([['however', '然而'], ['therefore', '因此'], ['consistent', '一致的'], ['further', '进一步的']]),
                S('The results are consistent with previous studies.', '这些结果与先前研究一致。', '/ðə rɪˈzʌlts ə kənˈsɪstənt wɪð ˈpriːviəs ˈstʌdiz/', 'consistent with 连读', 85)
              ]
            },
            {
              id: 'en-k1-l3', title: '复试口语', sub: 'Interview Speaking', focus: 'speaking', icon: 'mic', xp: 75, minutes: 5,
              steps: [
                N('复试口语的结构', '先介绍研究兴趣，再说明方法，最后表达期待。语速可以慢，但结构要清楚。', 'mic'),
                S('My research focuses on language acquisition.', '我的研究聚焦于语言习得。', '/maɪ rɪˈsɜːtʃ ˈfəʊkəsɪz ɒn ˈlæŋɡwɪdʒ ˌækwɪˈzɪʃn/', 'focuses on 连读', 86),
                S('I would like to discuss the implications of this phenomenon.', '我想讨论这一现象的含义。', '/aɪ wʊd laɪk tə dɪˈskʌs ðə ˌɪmplɪˈkeɪʃnz əv ðɪs fəˈnɒmɪnən/', 'implications of 连读', 84),
                S('Thank you for your question. I will explain my approach.', '谢谢您的提问。我来解释一下我的方法。', '/θæŋk juː fə jɔː ˈkwestʃən aɪ wɪl ɪkˈspleɪn maɪ əˈprəʊtʃ/', 'thank 的 /θ/ 清晰，approach 重音在第二音节', 87),
                LI('Could you explain your research method in more detail?', 'Could you explain your research method in more detail?', ['Could you explain your research result in more detail?', 'Would you explain your research method in more detail?'], 'en-US'),
                B('我的研究聚焦于语言习得。', ['My', 'research', 'focuses', 'on', 'language', 'acquisition', '.'], ['focus', 'study'], 'My research focuses on language acquisition.'),
                S('I hope to contribute to this field in the future.', '我希望未来能为这个领域做出贡献。', '/aɪ həʊp tə kənˈtrɪbjuːt tə ðɪs fiːld ɪn ðə ˈfjuːtʃə/', 'contribute to 连读', 85)
              ]
            },
            {
              id: 'en-k1-l4', title: '研途终试', sub: 'Final Trial', focus: 'boss', icon: 'skull', xp: 140, minutes: 8, boss: true,
              steps: [
                N('研途终试', '最后一关，学术之灵会同时考察阅读词汇、讲座听力和复试表达。沉着应答，你已经准备好了。', 'trophy'),
                C({ prompt: 'hypothesis', answer: '假设', distractors: ['结论', '证据', '方法'] }),
                LI('The hypothesis was supported by the experimental data.', 'The hypothesis was supported by the experimental data.', ['The hypothesis was rejected by the experimental data.', 'The theory was supported by the experimental data.'], 'en-US'),
                B('这些发现对未来研究具有重要意义。', ['The', 'findings', 'have', 'important', 'implications', 'for', 'future', 'research', '.'], ['result', 'on'], 'The findings have important implications for future research.'),
                M([['hypothesis', '假设'], ['phenomenon', '现象'], ['criterion', '标准'], ['synthesize', '综合']]),
                S('In conclusion, this phenomenon deserves further investigation.', '总之，这一现象值得进一步研究。', '/ɪn kənˈkluːʒn ðɪs fəˈnɒmɪnən dɪˈzɜːvz ˈfɜːðə ɪnˌvestɪˈɡeɪʃn/', 'deserves 的 /z/ 轻，investigation 重音在第四音节', 84),
                C({ prompt: 'The findings ___ consistent with the hypothesis.', answer: 'are', distractors: ['is', 'was', 'be'], q: '选择正确的谓语动词', say: 'The findings are consistent with the hypothesis.', lang: 'en-US' }),
                LI('Further research will help us understand the phenomenon better.', 'Further research will help us understand the phenomenon better.', ['Further research will help us explain the problem better.', 'Future research will help us understand the phenomenon better.'], 'en-US')
              ]
            }
          ]
        },
        {
          id: 'en-w1', code: '专项', stage: '全学段', title: '听写读训练营', sub: 'Listen · Write · Read', gem: 30,
          desc: '拼写、听写与阅读专项训练，把听到的声音真正写下来。',
          lessons: [
            {
              id: 'en-w1-l1', title: '拼写特训', sub: 'Spelling Lab', focus: 'writing', icon: 'pen', xp: 55, minutes: 5,
              steps: [
                N('把声音拆成音节', '拼写不是死记字母。先听完整单词，再按音节一段一段写下来。', 'pen'),
                W('environment', '环境', 'en · vi · ron · ment'),
                W('significant', '重要的；显著的', 'sig · nif · i · cant'),
                W('hypothesis', '假设', 'hy · poth · e · sis'),
                W('schedule', '安排', 'sche · dule'),
                W('evidence', '证据', 'ev · i · dence'),
                D('We should protect the environment.', '我们应该保护环境。', '5 个单词'),
                D('The study provides strong evidence.', '这项研究提供了有力的证据。', '5 个单词'),
                S('Environment and evidence are important words.', '环境和证据是重要的词。', '/ɪnˈvaɪrənmənt ənd ˈevɪdəns ə ˈɪmpɔːtnt wɜːdz/', '按音节读，拼写会更稳', 85)
              ]
            },
            {
              id: 'en-w1-l2', title: '听写特训', sub: 'Dictation Lab', focus: 'writing', icon: 'headphones', xp: 65, minutes: 6,
              steps: [
                N('听写：耳朵先，手后', '第一遍只听，第二遍再写。写完后回读一遍，检查单复数与拼写。', 'headphones'),
                D('Good morning, how are you?', '早上好，你好吗？', '5 个单词'),
                D('I would like a cup of tea, please.', '请给我一杯茶。', '8 个单词'),
                D('She has lived here for two years.', '她在这里住了两年。', '7 个单词'),
                D('The city will build more green spaces.', '这座城市将建造更多绿地。', '7 个单词'),
                D('Further research is needed before a conclusion can be drawn.', '在得出结论前还需要进一步研究。', '10 个单词'),
                W('volunteer', '志愿者', 'vol · un · teer'),
                D('According to the survey, most students prefer online courses.', '根据调查，大多数学生更喜欢在线课程。', '9 个单词')
              ]
            },
            {
              id: 'en-w1-l3', title: '阅读特训', sub: 'Reading Lab', focus: 'reading', icon: 'book', xp: 65, minutes: 6,
              steps: [
                N('阅读的三层', '先读标题和首句，再找关键词，最后回到问题定位答案。', 'book'),
                R('The City Garden', 'Last spring, a group of students turned an empty lot into a small city garden. They planted vegetables and flowers, and invited neighbours to help. Within a year, the garden produced over two hundred kilograms of food. More importantly, it brought people together.', 'What did the students do with the empty lot?', 'They turned it into a garden.', ['They sold it to a company.', 'They built a parking lot.', 'They closed it to the public.']),
                R('A Quiet Change', 'Many people believe that big actions are needed to fight climate change. However, small habits matter too. Walking short distances, using reusable bags and turning off unused lights can reduce energy use. If millions of people make these choices, the effect becomes significant.', 'What is the main idea of the passage?', 'Small habits can make a big difference.', ['Only governments can solve climate change.', 'Walking is always faster than driving.', 'Energy use cannot be reduced.']),
                R('The Night Train', "The night train left the city at ten o'clock. Most passengers were asleep when it crossed the mountains. At sunrise, the train arrived at a small station by the sea. For many travellers, the journey itself was the destination.", 'When did the train arrive by the sea?', 'At sunrise.', ["At ten o'clock.", 'At midnight.', 'In the afternoon.']),
                R('Learning by Teaching', 'When students explain a concept to someone else, they often understand it better. This is because teaching forces them to organize their knowledge and notice gaps. Teachers who use this method report that students become more confident and more willing to ask questions.', 'Why does teaching help students learn?', 'It helps them organize knowledge and find gaps.', ['It makes lessons shorter.', 'It replaces all homework.', 'It helps them sleep better.']),
                R('The Power of Roots', 'English words are often built from roots. For example, the root port means to carry, so transport means to carry across. Learning common roots can help you guess the meaning of new words, even if you have never seen them before.', 'What can learning roots help you do?', 'Guess the meaning of new words.', ['Write faster than others.', 'Speak without an accent.', 'Remember every word perfectly.']),
                M([['evidence', '证据'], ['significant', '重要的'], ['hypothesis', '假设'], ['approach', '方法']]),
                S('Learning roots can help you understand new words.', '学习词根能帮助你理解新词。', '/ˈlɜːnɪŋ ruːts kən help juː ˌʌndəˈstænd njuː wɜːdz/', 'roots 的 /ts/ 轻收', 85)
              ]
            },
            {
              id: 'en-w1-l4', title: '听写读综合试炼', sub: 'Mixed Trial', focus: 'boss', icon: 'skull', xp: 130, minutes: 8, boss: true,
              steps: [
                N('听写读综合试炼', '最后一关会同时检验拼写、听写和阅读。听清、写对、读懂，三件事一起完成。', 'trophy'),
                W('analyze', '分析', 'an · a · lyze'),
                D('The findings have important implications for future research.', '这些发现对未来研究具有重要意义。', '8 个单词'),
                R('The Long Road', 'In 2015, a young engineer decided to build a machine that could clean dirty water. After three years of failures, her team finally succeeded. The machine is now used in twelve countries. She says the most important lesson was to keep testing, even when the results were disappointing.', 'What did the engineer build?', 'A machine that cleans dirty water.', ['A machine that makes coffee.', 'A new kind of bicycle.', 'A device for cooking food.']),
                W('criterion', '标准', 'cri · te · ri · on'),
                D('According to the survey, most students prefer online courses.', '根据调查，大多数学生更喜欢在线课程。', '9 个单词'),
                R('The Quiet Library', 'The library was almost empty on Sunday morning. An old man sat by the window, reading a book about the sea. Every few minutes, he looked up and smiled, as if the story had carried him far away.', 'How did the old man feel while reading?', 'He felt happy and absorbed.', ['He felt bored and tired.', 'He felt angry.', 'He felt worried about the library.']),
                D('In conclusion, the phenomenon deserves further investigation.', '总之，这一现象值得进一步研究。', '8 个单词')
              ]
            }
          ]
        },
        {
          id: 'en-u5', code: 'B2', title: '语灵圣殿', sub: 'Sanctum of Spirits', gem: 60, comingSoon: true,
          desc: '更长的旅途正在编织中：辩论、叙事与地道表达。',
          lessons: []
        }
      ]
    },
    {
      id: 'ja', code: 'JP', name: '日语', native: '日本語', realm: '樱之町',
      tagline: '在樱吹雪里学会温柔地开口', desc: '从寒暄到助词，走进一座会呼吸的町。',
      c1: '#ff8fb1', c2: '#ffc96b', learners: '12.4 万', tts: 'ja-JP',
      units: [
        {
          id: 'ja-u1', code: 'A1', title: '樱之町', sub: 'Sakura Town', gem: 20,
          desc: '问候、自我介绍与最初的助词。',
          lessons: [
            {
              id: 'ja-u1-l1', title: '町口问候', sub: 'Greetings', focus: 'vocab', icon: 'sparkles', xp: 40, minutes: 4,
              steps: [
                C({ prompt: 'こんにちは', sub: 'konnichiwa', answer: '你好', distractors: ['再见', '谢谢', '对不起'] }),
                C({ prompt: 'ありがとう', sub: 'arigatou', answer: '谢谢', distractors: ['你好', '请', '晚安'] }),
                C({ prompt: 'すみません', sub: 'sumimasen', answer: '对不起 / 打扰一下', distractors: ['谢谢', '早上好', '再见'] }),
                C({ prompt: 'さようなら', sub: 'sayounara', answer: '再见', distractors: ['你好', '谢谢', '请'] }),
                B('我是学生。', ['私', 'は', '学生', 'です'], ['あなた', 'を'], '私は学生です。', 'ja-JP'),
                LI('はじめまして、よろしくお願いします。', 'はじめまして、よろしくお願いします。', ['こんにちは、ありがとうございます。', 'おはようございます、さようなら。'], 'ja-JP'),
                M([['こんにちは', '你好'], ['ありがとう', '谢谢'], ['すみません', '不好意思'], ['さようなら', '再见']]),
                S('こんにちは、はじめまして。', '你好，初次见面。', 'konnichiwa, hajimemashite', '「は」作助词时读作 wa', 84, 'ja-JP')
              ]
            },
            {
              id: 'ja-u1-l2', title: '助词结界', sub: 'Particles', focus: 'grammar', icon: 'pen', xp: 45, minutes: 5,
              steps: [
                N('助词是句子的路标', '「は」提示句子的主题，「を」标记动作的对象，「が」强调主语。看清路标，句子就不会迷路。'),
                C({ prompt: '私は水___飲みます。', answer: 'を', distractors: ['は', 'が', 'に'], q: '选择正确的助词', say: '私は水を飲みます。', lang: 'ja-JP' }),
                C({ prompt: 'これ___ペンです。', answer: 'は', distractors: ['を', 'が', 'に'], q: '选择正确的助词', say: 'これはペンです。', lang: 'ja-JP' }),
                C({ prompt: '猫___好きです。', answer: 'が', distractors: ['を', 'は', 'で'], q: '选择正确的助词', say: '猫が好きです。', lang: 'ja-JP' }),
                B('我喝水。', ['私', 'は', '水', 'を', '飲みます'], ['が', '食べます'], '私は水を飲みます。', 'ja-JP'),
                B('这是笔。', ['これ', 'は', 'ペン', 'です'], ['を', 'か'], 'これはペンです。', 'ja-JP'),
                M([['私', '我'], ['水', '水'], ['猫', '猫'], ['ペン', '笔']]),
                S('私は日本語を勉強します。', '我学习日语。', 'watashi wa nihongo o benkyou shimasu', 'を 的发音短促，不要拖长', 82, 'ja-JP')
              ]
            },
            {
              id: 'ja-u1-l3', title: '便利店寒暄', sub: 'Konbini Talk', focus: 'listening', icon: 'headphones', xp: 45, minutes: 5,
              steps: [
                LI('いらっしゃいませ。', 'いらっしゃいませ。', ['ありがとうございました。', 'おかえりなさい。'], 'ja-JP', '听音频，选出店员说的话'),
                LI('ありがとうございました。', 'ありがとうございました。', ['いらっしゃいませ。', 'おまたせしました。'], 'ja-JP'),
                LI('おいくらですか。', 'おいくらですか。', ['おげんきですか。', 'おなまえは？'], 'ja-JP', '听音频，选出你听到的句子'),
                C({ prompt: 'いくら', sub: 'ikura', answer: '多少钱', distractors: ['什么时候', '在哪里', '为什么'] }),
                B('请给我这个。', ['これ', 'を', 'ください'], ['は', 'です'], 'これをください。', 'ja-JP'),
                M([['いくら', '多少钱'], ['これ', '这个'], ['ください', '请给我'], ['ありがとう', '谢谢']]),
                S('これをください。', '请给我这个。', 'kore o kudasai', 'ください 的「く」要清晰', 85, 'ja-JP')
              ]
            }
          ]
        },
        {
          id: 'ja-u2', code: 'A2', title: '花见小路', sub: 'Hanami Lane', gem: 30, comingSoon: true,
          desc: '描述天气、喜好与正在发生的事。',
          lessons: []
        }
      ]
    },
    {
      id: 'es', code: 'ES', name: '西班牙语', native: 'Español', realm: '阳光广场',
      tagline: '让每个音节都晒到太阳', desc: '在广场上与陌生人交换第一句 Hola。',
      c1: '#ffb347', c2: '#ff6b6b', learners: '9.8 万', tts: 'es-ES',
      units: [
        {
          id: 'es-u1', code: 'A1', title: '阳光广场', sub: 'Plaza del Sol', gem: 20,
          desc: '问候、道谢与 ser 的变位。',
          lessons: [
            {
              id: 'es-u1-l1', title: '广场问候', sub: 'Saludos', focus: 'vocab', icon: 'sparkles', xp: 40, minutes: 4,
              steps: [
                C({ prompt: 'hola', sub: '/ˈola/', answer: '你好', distractors: ['再见', '谢谢', '请'] }),
                C({ prompt: 'gracias', sub: '/ˈɡɾaθjas/', answer: '谢谢', distractors: ['抱歉', '你好', '晚安'] }),
                C({ prompt: 'adiós', sub: '/aˈðjos/', answer: '再见', distractors: ['你好', '谢谢', '请'] }),
                C({ prompt: 'por favor', sub: '/poɾ faˈβoɾ/', answer: '请', distractors: ['谢谢', '你好', '对不起'] }),
                B('你好，谢谢！', ['Hola', ',', 'gracias', '!'], ['adiós', 'sí'], '¡Hola, gracias!', 'es-ES'),
                LI('Buenos días, ¿cómo estás?', 'Buenos días, ¿cómo estás?', ['Buenas noches, ¿cómo estás?', 'Buenos días, ¿cómo te llamas?'], 'es-ES'),
                M([['hola', '你好'], ['gracias', '谢谢'], ['adiós', '再见'], ['amigo', '朋友']]),
                S('Hola, mucho gusto.', '你好，很高兴认识你。', 'ola, mutʃo ɡusto', 'h 不发音，gusto 的 g 靠近喉咙', 85, 'es-ES')
              ]
            },
            {
              id: 'es-u1-l2', title: 'ser 的变位', sub: 'El verbo ser', focus: 'grammar', icon: 'pen', xp: 45, minutes: 5,
              steps: [
                N('ser：我是谁', 'yo soy，tú eres，él / ella es。记住这三块积木，就能介绍自己、朋友和整个世界。'),
                C({ prompt: 'Yo ___ estudiante.', answer: 'soy', distractors: ['eres', 'es', 'somos'], q: '选择正确的变位', say: 'Yo soy estudiante.', lang: 'es-ES' }),
                C({ prompt: 'Tú ___ mi amigo.', answer: 'eres', distractors: ['soy', 'es', 'son'], q: '选择正确的变位', say: 'Tú eres mi amigo.', lang: 'es-ES' }),
                C({ prompt: 'Ella ___ profesora.', answer: 'es', distractors: ['soy', 'eres', 'somos'], q: '选择正确的变位', say: 'Ella es profesora.', lang: 'es-ES' }),
                B('我是学生。', ['Yo', 'soy', 'estudiante'], ['eres', 'es'], 'Yo soy estudiante.', 'es-ES'),
                B('他是我的朋友。', ['Él', 'es', 'mi', 'amigo'], ['soy', 'tu'], 'Él es mi amigo.', 'es-ES'),
                M([['soy', '我是'], ['eres', '你是'], ['es', '他 / 她是'], ['somos', '我们是']]),
                S('Yo soy estudiante de español.', '我是西班牙语学生。', 'ʝo soi estudiante de espanol', 'estudiante 重音在 -an-', 83, 'es-ES')
              ]
            },
            {
              id: 'es-u1-l3', title: '咖啡馆', sub: 'En el café', focus: 'listening', icon: 'headphones', xp: 45, minutes: 5,
              steps: [
                LI('Un café, por favor.', 'Un café, por favor.', ['Un té, por favor.', 'Una casa, por favor.'], 'es-ES'),
                LI('¿Cuánto cuesta?', '¿Cuánto cuesta?', ['¿Cuánto es todo?', '¿Dónde está?'], 'es-ES'),
                LI('Buenos días, ¿qué desea?', 'Buenos días, ¿qué desea?', ['Buenas tardes, ¿qué desea?', 'Buenos días, ¿cómo está?'], 'es-ES'),
                C({ prompt: 'café', sub: '/kaˈfe/', answer: '咖啡', distractors: ['茶', '水', '牛奶'] }),
                B('请给我一杯水。', ['Un', 'vaso', 'de', 'agua', ',', 'por', 'favor'], ['café', 'gracias'], 'Un vaso de agua, por favor.', 'es-ES'),
                M([['café', '咖啡'], ['agua', '水'], ['té', '茶'], ['leche', '牛奶']]),
                S('Un café con leche, por favor.', '请给我一杯拿铁（咖啡加奶）。', 'un kafe kon letʃe por faβor', 'con leche 连读，保持轻快', 82, 'es-ES')
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'fr', code: 'FR', name: '法语', native: 'Français', realm: '塞纳码头',
      tagline: '让每个音符都带着光', desc: '在河岸咖啡馆里，学会优雅地开口。',
      c1: '#7aa7ff', c2: '#b18cff', learners: '7.2 万', tts: 'fr-FR',
      units: [
        {
          id: 'fr-u1', code: 'A1', title: '塞纳码头', sub: 'Quai de Seine', gem: 20,
          desc: '问候、礼貌用语与 être 的变位。',
          lessons: [
            {
              id: 'fr-u1-l1', title: '码头问候', sub: 'Salutations', focus: 'vocab', icon: 'sparkles', xp: 40, minutes: 4,
              steps: [
                C({ prompt: 'bonjour', sub: '/bɔ̃ʒuʁ/', answer: '你好', distractors: ['再见', '谢谢', '请'] }),
                C({ prompt: 'merci', sub: '/mɛʁsi/', answer: '谢谢', distractors: ['抱歉', '你好', '晚上好'] }),
                C({ prompt: 'au revoir', sub: '/o ʁəvwaʁ/', answer: '再见', distractors: ['你好', '谢谢', '请'] }),
                C({ prompt: "s'il vous plaît", sub: '/sil vu plɛ/', answer: '请', distractors: ['谢谢', '对不起', '你好'] }),
                B('你好，谢谢！', ['Bonjour', ',', 'merci', '!'], ['revoir', "s'il"], 'Bonjour, merci !', 'fr-FR'),
                LI('Bonjour, comment allez-vous ?', 'Bonjour, comment allez-vous ?', ['Bonsoir, comment allez-vous ?', 'Bonjour, comment vous appelez-vous ?'], 'fr-FR'),
                M([['bonjour', '你好'], ['merci', '谢谢'], ['adieu', '永别'], ['ami', '朋友']]),
                S('Bonjour, enchanté.', '你好，非常高兴。', 'bɔ̃ʒuʁ ɑ̃ʃɑ̃te', 'enchanté 的鼻化音要轻', 84, 'fr-FR')
              ]
            },
            {
              id: 'fr-u1-l2', title: 'être 的变位', sub: 'Le verbe être', focus: 'grammar', icon: 'pen', xp: 45, minutes: 5,
              steps: [
                N('être：存在本身', 'je suis，tu es，il / elle est。法语的第一块基石，也是最温柔的三句自我介绍。'),
                C({ prompt: 'Je ___ étudiant.', answer: 'suis', distractors: ['es', 'est', 'sommes'], q: '选择正确的变位', say: 'Je suis étudiant.', lang: 'fr-FR' }),
                C({ prompt: 'Tu ___ mon ami.', answer: 'es', distractors: ['suis', 'est', 'sont'], q: '选择正确的变位', say: 'Tu es mon ami.', lang: 'fr-FR' }),
                C({ prompt: 'Elle ___ professeur.', answer: 'est', distractors: ['suis', 'es', 'sommes'], q: '选择正确的变位', say: 'Elle est professeur.', lang: 'fr-FR' }),
                B('我是学生。', ['Je', 'suis', 'étudiant'], ['es', 'est'], 'Je suis étudiant.', 'fr-FR'),
                B('他是我的朋友。', ['Il', 'est', 'mon', 'ami'], ['suis', 'ton'], 'Il est mon ami.', 'fr-FR'),
                M([['suis', '我是'], ['es', '你是'], ['est', '他 / 她是'], ['sommes', '我们是']]),
                S('Je suis étudiant de français.', '我是法语学生。', 'ʒə sɥi etydjɑ̃ də fʁɑ̃sɛ', 'suis 的 /ɥ/ 音要圆唇', 82, 'fr-FR')
              ]
            },
            {
              id: 'fr-u1-l3', title: '面包店', sub: 'À la boulangerie', focus: 'listening', icon: 'headphones', xp: 45, minutes: 5,
              steps: [
                LI("Un croissant, s'il vous plaît.", "Un croissant, s'il vous plaît.", ["Un croissant et un café.", "Deux croissants, merci."], 'fr-FR'),
                LI('Ça fait trois euros.', 'Ça fait trois euros.', ['Ça fait quatre euros.', 'Ça fait treize euros.'], 'fr-FR'),
                LI('Bonne journée !', 'Bonne journée !', ['Bonne nuit !', 'Bon appétit !'], 'fr-FR'),
                C({ prompt: 'pain', sub: '/pɛ̃/', answer: '面包', distractors: ['咖啡', '水', '奶酪'] }),
                B('请给我一个面包。', ['Un', 'pain', ',', "s'il", 'vous', 'plaît'], ['merci', 'deux'], "Un pain, s'il vous plaît.", 'fr-FR'),
                M([['pain', '面包'], ['café', '咖啡'], ['eau', '水'], ['fromage', '奶酪']]),
                S('Un croissant et un café, merci.', '一个可颂和一杯咖啡，谢谢。', 'œ̃ kʁwasɑ̃ e œ̃ kafe mɛʁsi', 'et 连读，croissant 的鼻化音', 81, 'fr-FR')
              ]
            }
          ]
        }
      ]
    },
    {
      id: 'ko', code: 'KR', name: '韩语', native: '한국어', realm: '月光首尔',
      tagline: '霓虹下，每个尾音都在发光', desc: '从敬语问候开始，走进月光下的城市。',
      c1: '#71f0d0', c2: '#5b8bff', learners: '6.5 万', tts: 'ko-KR',
      units: [
        {
          id: 'ko-u1', code: 'A1', title: '月光首尔', sub: 'Moonlit Seoul', gem: 20,
          desc: '敬语问候、自我介绍与입니다 句型。',
          lessons: [
            {
              id: 'ko-u1-l1', title: '街角问候', sub: '인사', focus: 'vocab', icon: 'sparkles', xp: 40, minutes: 4,
              steps: [
                C({ prompt: '안녕하세요', sub: 'annyeonghaseyo', answer: '你好', distractors: ['再见', '谢谢', '对不起'] }),
                C({ prompt: '감사합니다', sub: 'gamsahamnida', answer: '谢谢', distractors: ['你好', '请', '晚安'] }),
                C({ prompt: '죄송합니다', sub: 'joesonghamnida', answer: '对不起', distractors: ['谢谢', '你好', '再见'] }),
                C({ prompt: '안녕히 가세요', sub: 'annyeonghi gaseyo', answer: '再见（对离开的人）', distractors: ['你好', '谢谢', '请'] }),
                B('我是学生。', ['저', '는', '학생', '입니다'], ['당신', '을'], '저는 학생입니다.', 'ko-KR'),
                LI('안녕하세요, 반갑습니다.', '안녕하세요, 반갑습니다.', ['안녕히 가세요, 감사합니다.', '안녕하세요, 죄송합니다.'], 'ko-KR'),
                M([['안녕하세요', '你好'], ['감사합니다', '谢谢'], ['죄송합니다', '对不起'], ['학생', '学生']]),
                S('안녕하세요, 반갑습니다.', '你好，很高兴见到你。', 'annyeonghaseyo, bangapseumnida', 'ㅂ 收音要轻，不要读成 b', 84, 'ko-KR')
              ]
            },
            {
              id: 'ko-u1-l2', title: '입니다 结界', sub: '입니다 句型', focus: 'grammar', icon: 'pen', xp: 45, minutes: 5,
              steps: [
                N('敬语的骨架', '「名词 + 입니다」是「是……」的敬语形式；疑问句把语调上扬即可。否定用「아닙니다」。'),
                C({ prompt: '저는 학생___.', answer: '입니다', distractors: ['입니까', '아닙니다', '은'], q: '选择正确的结尾', say: '저는 학생입니다.', lang: 'ko-KR' }),
                C({ prompt: '이것은 책___.', answer: '입니다', distractors: ['입니까', '아닙니다', '를'], q: '选择正确的结尾', say: '이것은 책입니다.', lang: 'ko-KR' }),
                C({ prompt: '저는 의사___ (不是医生).', answer: '가 아닙니다', distractors: ['입니다', '입니까', '는'], q: '选择正确的否定形式', say: '저는 의사가 아닙니다.', lang: 'ko-KR' }),
                B('这是书。', ['이것', '은', '책', '입니다'], ['저', '를'], '이것은 책입니다.', 'ko-KR'),
                B('我是学生。', ['저', '는', '학생', '입니다'], ['당신', '가'], '저는 학생입니다.', 'ko-KR'),
                M([['학생', '学生'], ['의사', '医生'], ['책', '书'], ['친구', '朋友']]),
                S('저는 한국어를 공부합니다.', '我学习韩语。', 'jeoneun hangugeoreul gongbuhamnida', '를 的发音轻而短', 82, 'ko-KR')
              ]
            },
            {
              id: 'ko-u1-l3', title: '咖啡店', sub: '카페에서', focus: 'listening', icon: 'headphones', xp: 45, minutes: 5,
              steps: [
                LI('어서 오세요.', '어서 오세요.', ['안녕히 가세요.', '감사합니다.'], 'ko-KR', '听音频，选出店员说的话'),
                LI('아메리카노 한 잔 주세요.', '아메리카노 한 잔 주세요.', ['카페라떼 두 잔 주세요.', '아메리카노 두 잔 주세요.'], 'ko-KR'),
                LI('모두 오천 원입니다.', '모두 오천 원입니다.', ['모두 만 원입니다.', '모두 삼천 원입니다.'], 'ko-KR'),
                C({ prompt: '커피', sub: 'keopi', answer: '咖啡', distractors: ['茶', '水', '牛奶'] }),
                B('请给我一杯水。', ['물', '한', '잔', '주세요'], ['커피', '두'], '물 한 잔 주세요.', 'ko-KR'),
                M([['커피', '咖啡'], ['물', '水'], ['차', '茶'], ['우유', '牛奶']]),
                S('아메리카노 한 잔 주세요.', '请给我一杯美式咖啡。', 'amerikano han jan juseyo', '잔 的收音 n 要收住', 85, 'ko-KR')
              ]
            }
          ]
        }
      ]
    }
  ];

  LV.getLanguage = function (id) {
    return LV.LANGUAGES.find(function (l) { return l.id === id; }) || LV.LANGUAGES[0];
  };
  LV.getUnit = function (langId, unitId) {
    const lang = LV.getLanguage(langId);
    return lang.units.find(function (u) { return u.id === unitId; }) || null;
  };
  LV.getLesson = function (langId, lessonId) {
    const lang = LV.getLanguage(langId);
    for (let i = 0; i < lang.units.length; i++) {
      const l = lang.units[i].lessons.find(function (x) { return x.id === lessonId; });
      if (l) return { lesson: l, unit: lang.units[i], lang: lang };
    }
    return null;
  };
  LV.lessonIndex = function (langId, lessonId) {
    const lang = LV.getLanguage(langId);
    const all = [];
    lang.units.forEach(function (u) {
      u.lessons.forEach(function (l) { all.push({ lesson: l, unit: u }); });
    });
    return all.findIndex(function (x) { return x.lesson.id === lessonId; });
  };
  LV.flatLessons = function (langId) {
    const out = [];
    LV.getLanguage(langId).units.forEach(function (u) {
      u.lessons.forEach(function (l) { out.push({ lesson: l, unit: u }); });
    });
    return out;
  };
  LV.totalLessons = function (langId) {
    return LV.flatLessons(langId).length;
  };
  LV.focusMeta = {
    vocab: { name: '词汇', icon: 'sparkles', color: '#8f7bff' },
    grammar: { name: '语法', icon: 'pen', color: '#5b8bff' },
    listening: { name: '听力', icon: 'headphones', color: '#3fe0d0' },
    speaking: { name: '口语', icon: 'mic', color: '#ff8fb1' },
    reading: { name: '阅读', icon: 'book', color: '#ffc858' },
    writing: { name: '书写', icon: 'pen', color: '#ff8fb1' },
    boss: { name: '试炼', icon: 'sword', color: '#ffb84d' }
  };

  /* ---------------- 词根关联记忆 ---------------- */
  LV.ROOT_FAMILIES = [
    {
      id: 'spect', root: 'spect / spic', meaning: '看', note: '从「看见」延伸出观察、尊重与视角。',
      words: [
        { w: 'inspect', zh: '检查', ipa: '/ɪnˈspekt/', stage: '高中' },
        { w: 'respect', zh: '尊重', ipa: '/rɪˈspekt/', stage: '初中' },
        { w: 'spectator', zh: '观众', ipa: '/spekˈteɪtə/', stage: '考研' },
        { w: 'perspective', zh: '视角', ipa: '/pəˈspektɪv/', stage: '专升本' }
      ]
    },
    {
      id: 'port', root: 'port', meaning: '携带', note: '把东西从一个地方带到另一个地方。',
      words: [
        { w: 'transport', zh: '运输', ipa: '/ˈtrænspɔːt/', stage: '初中' },
        { w: 'import', zh: '进口', ipa: '/ɪmˈpɔːt/', stage: '高中' },
        { w: 'export', zh: '出口', ipa: '/ɪkˈspɔːt/', stage: '高中' },
        { w: 'portable', zh: '便携的', ipa: '/ˈpɔːtəbl/', stage: '专升本' }
      ]
    },
    {
      id: 'dict', root: 'dict', meaning: '说', note: '说出来的话，可以预测、记录，也可以反驳。',
      words: [
        { w: 'predict', zh: '预测', ipa: '/prɪˈdɪkt/', stage: '高中' },
        { w: 'dictionary', zh: '词典', ipa: '/ˈdɪkʃənri/', stage: '小学' },
        { w: 'dictate', zh: '口述；听写', ipa: '/dɪkˈteɪt/', stage: '专升本' },
        { w: 'contradict', zh: '反驳', ipa: '/ˌkɒntrəˈdɪkt/', stage: '考研' }
      ]
    },
    {
      id: 'form', root: 'form', meaning: '形状', note: '给事物一个形状，就是形成、转变与规范。',
      words: [
        { w: 'transform', zh: '转变', ipa: '/trænsˈfɔːm/', stage: '高中' },
        { w: 'inform', zh: '通知', ipa: '/ɪnˈfɔːm/', stage: '初中' },
        { w: 'uniform', zh: '制服', ipa: '/ˈjuːnɪfɔːm/', stage: '小学' },
        { w: 'formulate', zh: '制定', ipa: '/ˈfɔːmjuleɪt/', stage: '考研' }
      ]
    },
    {
      id: 'bio', root: 'bio', meaning: '生命', note: '所有与生命、生物有关的词都从这里生长。',
      words: [
        { w: 'biology', zh: '生物学', ipa: '/baɪˈɒlədʒi/', stage: '高中' },
        { w: 'biography', zh: '传记', ipa: '/baɪˈɒɡrəfi/', stage: '专升本' },
        { w: 'antibiotic', zh: '抗生素', ipa: '/ˌæntibaɪˈɒtɪk/', stage: '考研' },
        { w: 'biodiversity', zh: '生物多样性', ipa: '/ˌbaɪəʊdaɪˈvɜːsəti/', stage: '考研' }
      ]
    },
    {
      id: 'tele', root: 'tele', meaning: '远', note: '让声音、画面和目光跨越距离。',
      words: [
        { w: 'telephone', zh: '电话', ipa: '/ˈtelɪfəʊn/', stage: '小学' },
        { w: 'television', zh: '电视', ipa: '/ˈtelɪvɪʒn/', stage: '小学' },
        { w: 'telescope', zh: '望远镜', ipa: '/ˈtelɪskəʊp/', stage: '初中' },
        { w: 'telecommunication', zh: '电信', ipa: '/ˌtelɪkəˌmjuːnɪˈkeɪʃn/', stage: '专升本' }
      ]
    },
    {
      id: 'graph', root: 'graph', meaning: '写 / 画', note: '把看到的世界记录下来，就成了图和文字。',
      words: [
        { w: 'photograph', zh: '照片', ipa: '/ˈfəʊtəɡrɑːf/', stage: '初中' },
        { w: 'paragraph', zh: '段落', ipa: '/ˈpærəɡrɑːf/', stage: '高中' },
        { w: 'graphic', zh: '图形的', ipa: '/ˈɡræfɪk/', stage: '专升本' },
        { w: 'geography', zh: '地理', ipa: '/dʒiˈɒɡrəfi/', stage: '初中' }
      ]
    },
    {
      id: 'duc', root: 'duc / duct', meaning: '引导', note: '引导出来是生产，往回引是减少，一起引是介绍。',
      words: [
        { w: 'produce', zh: '生产', ipa: '/prəˈdjuːs/', stage: '初中' },
        { w: 'reduce', zh: '减少', ipa: '/rɪˈdjuːs/', stage: '高中' },
        { w: 'conduct', zh: '进行；指挥', ipa: '/kənˈdʌkt/', stage: '专升本' },
        { w: 'introduce', zh: '介绍', ipa: '/ˌɪntrəˈdjuːs/', stage: '小学' }
      ]
    },
    {
      id: 'mit', root: 'mit / miss', meaning: '送', note: '把东西送出去，是提交、传输，也是任务。',
      words: [
        { w: 'submit', zh: '提交', ipa: '/səbˈmɪt/', stage: '专升本' },
        { w: 'transmit', zh: '传输', ipa: '/trænzˈmɪt/', stage: '考研' },
        { w: 'mission', zh: '任务', ipa: '/ˈmɪʃn/', stage: '高中' },
        { w: 'admit', zh: '承认', ipa: '/ədˈmɪt/', stage: '考研' }
      ]
    },
    {
      id: 'cred', root: 'cred', meaning: '相信', note: '值得相信的是信用，难以相信的是不可思议。',
      words: [
        { w: 'credit', zh: '信用', ipa: '/ˈkredɪt/', stage: '专升本' },
        { w: 'incredible', zh: '难以置信的', ipa: '/ɪnˈkredəbl/', stage: '高中' },
        { w: 'credential', zh: '证书', ipa: '/krəˈdenʃl/', stage: '考研' },
        { w: 'credible', zh: '可信的', ipa: '/ˈkredəbl/', stage: '专升本' }
      ]
    }
  ];
  LV.MEMORY_WORDS = [];
  LV.ROOT_FAMILIES.forEach(function (f) {
    f.words.forEach(function (w, i) {
      w.id = f.id + '-' + i;
      w.rootId = f.id;
      w.root = f.root;
      w.rootMeaning = f.meaning;
      LV.MEMORY_WORDS.push(w);
    });
  });

  /* ---------------- 头像 ---------------- */
  LV.AVATARS = [
    { id: 'aria', name: '星语者', c1: '#7b6cff', c2: '#3fe0d0', rune: 'star' },
    { id: 'violet', name: '焰行者', c1: '#ff7ac8', c2: '#8f5bff', rune: 'flame' },
    { id: 'ocean', name: '潮语者', c1: '#3fc9ff', c2: '#2f6bff', rune: 'wave' },
    { id: 'sun', name: '光契者', c1: '#ffce6b', c2: '#ff8a5c', rune: 'bolt' },
    { id: 'mint', name: '叶隐者', c1: '#5ef2b8', c2: '#2bb7a5', rune: 'leaf' },
    { id: 'dusk', name: '月读者', c1: '#a78bfa', c2: '#6d4aff', rune: 'moon' }
  ];

  /* ---------------- 等级 ---------------- */
  LV.levelInfo = function (totalXp) {
    let lv = 1;
    while (totalXp >= 180 * Math.pow(lv + 1, 2)) lv++;
    const start = 180 * lv * lv;
    const next = 180 * Math.pow(lv + 1, 2);
    const titles = ['初行者', '觅语者', '旅语者', '吟游者', '星语者', '织言者', '传说语灵'];
    return {
      level: lv,
      title: titles[Math.min(titles.length - 1, Math.floor((lv - 1) / 2))],
      xpInLevel: totalXp - start,
      xpForNext: next - start,
      totalStart: start,
      totalNext: next
    };
  };

  /* ---------------- 成就 ---------------- */
  LV.ACHIEVEMENTS = [
    { id: 'a1', name: '初出茅庐', desc: '完成你的第一节课', icon: 'sparkles', cat: '学习', rarity: 'common', xp: 20, metric: 'lessonsCompleted', target: 1, unlockedAt: '2026-11-18' },
    { id: 'a2', name: '七日火焰', desc: '连续学习 7 天', icon: 'flame', cat: '坚持', rarity: 'rare', xp: 60, metric: 'streak', target: 7, unlockedAt: '2026-11-24' },
    { id: 'a3', name: '单元征服者', desc: '完成一个完整章节', icon: 'flag', cat: '探索', rarity: 'rare', xp: 50, metric: 'unitsCompleted', target: 1, unlockedAt: '2026-11-25' },
    { id: 'a4', name: '环球旅者', desc: '体验 2 种语言', icon: 'globe', cat: '探索', rarity: 'common', xp: 30, metric: 'languages', target: 2, unlockedAt: '2026-11-26' },
    { id: 'a5', name: '口语新星', desc: '口语平均分达到 85', icon: 'mic', cat: '口语', rarity: 'epic', xp: 80, metric: 'speakAvg', target: 85, unlockedAt: '2026-11-27' },
    { id: 'a6', name: '夜猫子', desc: '在 22 点后完成一节课', icon: 'moon', cat: '彩蛋', rarity: 'common', xp: 20, metric: 'nightStudy', target: 1, unlockedAt: '2026-11-27' },
    { id: 'a7', name: '公会之声', desc: '在社区发布第一条动态', icon: 'message', cat: '社区', rarity: 'common', xp: 20, metric: 'posts', target: 1, unlockedAt: '2026-11-28' },
    { id: 'a8', name: '人气新星', desc: '社区动态累计获得 50 赞', icon: 'like', cat: '社区', rarity: 'epic', xp: 80, metric: 'likesReceived', target: 50, unlockedAt: '2026-11-29' },
    { id: 'a9', name: '百词斩', desc: '累计掌握 100 个单词', icon: 'book', cat: '学习', rarity: 'rare', xp: 60, metric: 'wordsMastered', target: 100 },
    { id: 'a10', name: '连击大师', desc: '单节课达成 10 连击', icon: 'bolt', cat: '学习', rarity: 'rare', xp: 60, metric: 'bestCombo', target: 10 },
    { id: 'a11', name: '三星收藏家', desc: '获得 10 次三星评价', icon: 'star', cat: '探索', rarity: 'epic', xp: 80, metric: 'threeStars', target: 10 },
    { id: 'a12', name: '三十日不灭', desc: '连续学习 30 天', icon: 'firework', cat: '坚持', rarity: 'legendary', xp: 200, metric: 'streak', target: 30 },
    { id: 'a13', name: '听力猎手', desc: '完成 10 节听力课', icon: 'headphones', cat: '听力', rarity: 'rare', xp: 60, metric: 'listenLessons', target: 10 },
    { id: 'a14', name: '完美主义', desc: '单节课正确率达到 100%', icon: 'target', cat: '学习', rarity: 'epic', xp: 80, metric: 'perfection', target: 100 },
    { id: 'a15', name: '课程建筑师', desc: '累计完成 20 节课', icon: 'layers', cat: '学习', rarity: 'epic', xp: 90, metric: 'lessonsCompleted', target: 20 },
    { id: 'a16', name: '灯火通明', desc: '累计学习 300 分钟', icon: 'hourglass', cat: '坚持', rarity: 'rare', xp: 60, metric: 'minutes', target: 300 },
    { id: 'a17', name: '词汇炼金师', desc: '累计掌握 500 个单词', icon: 'potion', cat: '学习', rarity: 'legendary', xp: 200, metric: 'wordsMastered', target: 500 },
    { id: 'a18', name: '传奇旅者', desc: '达到 20 级', icon: 'crown', cat: '探索', rarity: 'legendary', xp: 300, metric: 'level', target: 20 },
    { id: 'a19', name: '一起长大', desc: '语灵成长到灵童阶段', icon: 'potion', cat: '语灵', rarity: 'rare', xp: 60, metric: 'petStage', target: 2 },
    { id: 'a20', name: '亲密无间', desc: '与语灵的羁绊达到 60', icon: 'heart', cat: '语灵', rarity: 'epic', xp: 80, metric: 'bond', target: 60 },
    { id: 'a21', name: '进化之光', desc: '语灵进化到守护灵', icon: 'sparkles', cat: '语灵', rarity: 'legendary', xp: 200, metric: 'petStage', target: 4 },
    { id: 'a22', name: '星级食谱', desc: '累计喂养语灵 30 次', icon: 'gift', cat: '语灵', rarity: 'epic', xp: 80, metric: 'feeds', target: 30 }
  ];
  LV.RARITY = {
    common: { name: '普通', c1: '#8ea0c8', c2: '#5a6b92' },
    rare: { name: '稀有', c1: '#54c8ff', c2: '#3b6bff' },
    epic: { name: '史诗', c1: '#c48bff', c2: '#7b5cff' },
    legendary: { name: '传说', c1: '#ffd166', c2: '#ff8a3d' }
  };

  /* ---------------- 社区 ---------------- */
  LV.COMMUNITY_USERS = {
    u_aria: { name: 'Aria', avatar: 'aria' },
    u_night: { name: '夜航星', avatar: 'dusk', level: 23, streak: 67 },
    u_kenji: { name: 'Kenji', avatar: 'ocean', level: 31, streak: 41 },
    u_momo: { name: 'Momo', avatar: 'violet', level: 18, streak: 22 },
    u_sofia: { name: 'Sofía', avatar: 'sun', level: 12, streak: 9 },
    u_wang: { name: '老王学英语', avatar: 'mint', level: 9, streak: 4 },
    u_luna: { name: 'Luna', avatar: 'violet', level: 27, streak: 58 },
    u_alan: { name: '阿岚', avatar: 'ocean', level: 16, streak: 17 }
  };

  LV.POSTS = [
    {
      id: 'p1', userId: 'u_night', time: '12 分钟前', tag: '里程碑',
      text: '火焰没有熄灭——连续第 60 天。今天在「星辉议会」完成了最后一次答辩，终于把 B1 的章节全部点亮了。谢谢每一位在语音房陪我练口语的旅者。',
      achievement: { icon: 'flame', name: '六十日不灭', rarity: 'legendary' },
      likes: 128, comments: [
        { user: 'Momo', avatar: 'violet', text: '太强了！60 天！我今天差点断签，看到你这条又打开了 App。', time: '8 分钟前' },
        { user: 'Kenji', avatar: 'ocean', text: '恭喜通关 B1，议会答辩那关我卡了三次哈哈。', time: '6 分钟前' }
      ]
    },
    {
      id: 'p2', userId: 'u_kenji', time: '36 分钟前', tag: '语法求助',
      text: '求助：「I have finished」和「I finished」到底怎么选？语灵导师说一个强调「对现在的影响」，一个只是讲过去发生的事，但我做题还是会犹豫。有没有旅者有更好记的方法？',
      likes: 32, comments: [
        { user: 'Luna', avatar: 'violet', text: '我的口诀：有 already / yet / since / for 就优先完成时；有明确过去时间（yesterday、last week）就用一般过去时。', time: '22 分钟前' },
        { user: '夜航星', avatar: 'dusk', text: '再加一条：如果句子在说「现在的状态/结果」，就用完成时。', time: '15 分钟前' }
      ]
    },
    {
      id: 'p3', userId: 'u_momo', time: '1 小时前', tag: '战绩',
      text: '「市集奇遇」第一次拿到三颗星！在点单那关连对了 9 题，连击特效亮起来的时候真的有点上头。下一站：旅途关隘。',
      achievement: { icon: 'star', name: '三星通关', rarity: 'epic' },
      likes: 57, comments: [
        { user: 'Sofía', avatar: 'sun', text: '市集守护者超可爱，打败它的时候我还有点不舍。', time: '48 分钟前' }
      ]
    },
    {
      id: 'p4', userId: 'u_sofia', time: '2 小时前', tag: '口语',
      text: '第一次口语跟读拿到 92 分！被语灵夸「语调像本地人」的一瞬间，感觉这一个月的晨读都值了。贴一段我最喜欢的练习句子：The world is brighter when you speak.',
      likes: 76, comments: [
        { user: '阿岚', avatar: 'ocean', text: '这句话好美，今晚就拿来练。', time: '1 小时前' }
      ]
    },
    {
      id: 'p5', userId: 'u_wang', time: '3 小时前', tag: '组队',
      text: '今晚 8 点公会听力挑战还有人缺队友吗？我现在 A2，能稳定听懂慢速新闻，想找一个一起冲排行榜的搭子。',
      likes: 18, comments: []
    }
  ];

  LV.LEADERBOARD = [
    { rank: 1, name: '夜航星', avatar: 'dusk', level: 23, xp: 4820, change: 0, pet: '炭球', species: 'ember' },
    { rank: 2, name: 'Kenji', avatar: 'ocean', level: 31, xp: 4610, change: 1, pet: '蓝鲸', species: 'tide' },
    { rank: 3, name: 'Luna', avatar: 'violet', level: 27, xp: 4380, change: -1, pet: '芽芽', species: 'leaf' },
    { rank: 4, name: '阿岚', avatar: 'ocean', level: 16, xp: 3920, change: 2, pet: '小潮', species: 'tide' },
    { rank: 5, name: 'Momo', avatar: 'violet', level: 18, xp: 3510, change: 0, pet: '火苗', species: 'ember' },
    { rank: 6, name: 'Sofía', avatar: 'sun', level: 12, xp: 2980, change: 3, pet: '日冕', species: 'star' },
    { rank: 7, name: '小满', avatar: 'mint', level: 14, xp: 2650, change: -1, pet: '青团', species: 'leaf' },
    { rank: 8, name: 'Kai', avatar: 'aria', level: 11, xp: 2310, change: -3, pet: '点点', species: 'star' }
  ];

  LV.EVENTS = [
    { id: 'e1', day: '05', month: '12', title: '百词斩·公会周赛', desc: '周末 20:00 开启，限时答题冲榜', reward: '+300 宝石', icon: 'sword', color: '#ff8fb1', joined: 1264 },
    { id: 'e2', day: '07', month: '12', title: '双倍经验夜', desc: '19:00 - 23:00 全课程经验 ×2', reward: '×2 XP', icon: 'bolt', color: '#ffc858', joined: 2380 },
    { id: 'e3', day: '12', month: '12', title: '语音房：旅行英语', desc: '和 12 位旅者练习机场与酒店对话', reward: '限定头像框', icon: 'headphones', color: '#3fe0d0', joined: 486 }
  ];

  LV.GUILD = { name: '星辉旅团', rank: 12, members: 328, weeklyXp: 26840, goal: 40000, streak: 9 };

  /* ---------------- 语灵宠物 ---------------- */
  LV.PET_STAGES = [
    { key: 'baby', name: '幼灵', min: 0, desc: '刚从星茧里醒来，尾巴还不太听话。', perk: '陪伴学习，偶尔发出可爱的叫声。' },
    { key: 'child', name: '灵童', min: 150, desc: '学会了自己漂浮，会跟着你念单词。', perk: '每节课额外获得 +5% 经验。' },
    { key: 'adept', name: '灵使', min: 400, desc: '能感知你的情绪，在你犹豫时轻轻蹭你。', perk: '每节课额外获得 +10% 经验，每天多得 1 颗星果。' },
    { key: 'guardian', name: '守护灵', min: 900, desc: '羽光凝成披风，开始替你看守记忆。', perk: '每节课额外获得 +15% 经验，答错时保留 1 颗心。' },
    { key: 'myth', name: '星辉神兽', min: 1800, desc: '传说中能把语言变成光的形态。', perk: '全部经验加成提升至 +20%，并解锁星辉形态光环。' }
  ];
  LV.petStage = function (growth) {
    let idx = 0;
    for (let i = 0; i < LV.PET_STAGES.length; i++) if (growth >= LV.PET_STAGES[i].min) idx = i;
    const cur = LV.PET_STAGES[idx];
    const next = LV.PET_STAGES[idx + 1] || null;
    const span = next ? next.min - cur.min : 1;
    return {
      index: idx, level: idx + 1, key: cur.key, name: cur.name, desc: cur.desc, perk: cur.perk,
      min: cur.min, next: next ? next.min : null, nextName: next ? next.name : null,
      pct: next ? Math.min(100, Math.round((growth - cur.min) / span * 100)) : 100,
      toNext: next ? Math.max(0, next.min - growth) : 0
    };
  };
  LV.PET_SPECIES = [
    { id: 'star', name: '星灵狐', c1: '#b9a5ff', c2: '#6f7bff', c3: '#5f7bff', glow: '#8f7bff', trait: '夜行', desc: '在星尘里出生的小狐狸，喜欢在你背单词时蜷在脚边。', tagline: '越晚越精神，适合夜读。' },
    { id: 'ember', name: '焰尾猫', c1: '#ffc09a', c2: '#ff7a9c', c3: '#ff6b6b', glow: '#ff8a7a', trait: '热烈', desc: '尾巴上有一簇不会熄灭的小火苗，答对时会炸成火星。', tagline: '情绪高涨，连击时最兴奋。' },
    { id: 'tide', name: '潮汐鲸', c1: '#a9e9ff', c2: '#4bb8ff', c3: '#4b6dff', glow: '#3fc9ff', trait: '聆听', desc: '在空气里缓慢游动的小鲸，最喜欢听你朗读句子。', tagline: '对声音敏感，听力课的隐藏加成。' },
    { id: 'leaf', name: '森语鹿', c1: '#c4f7c9', c2: '#57d6a4', c3: '#2b9e8c', glow: '#5ef2b8', trait: '生长', desc: '角上开着小小的光叶，每一次复习都会长高一点。', tagline: '偏爱复习，复习奖励更丰厚。' }
  ];
  LV.PET_SPECIES_BY_ID = function (id) {
    return LV.PET_SPECIES.find(function (p) { return p.id === id; }) || LV.PET_SPECIES[0];
  };
  LV.PET_LINES = {
    hungry: ['肚子在唱歌……可以喂我一颗星果吗？', '我闻到星果的味道了，就一颗！', '学习之前，先给我补充一点星光吧。'],
    calm: ['风很安静，适合背单词。', '我会一直在这里等你回来。', '今天想去哪座岛？我都跟着你。'],
    happy: ['今天的你，比星星还亮。', '再学一节课，我们就更厉害了！', '我感觉自己又长大了一点点。'],
    sleepy: ['夜深了，我陪你把这节课学完就睡吧。', '呼……我有点困，但还想听你读句子。'],
    correct: ['就是这个！', '答对啦，尾巴都翘起来了。', '你的语感在发光。'],
    wrong: ['没关系，我陪你再来一次。', '错误也是星尘，会变成经验的。', '深呼吸，我们慢慢来。'],
    afterLesson: ['刚才那句说得真好！', '我们的默契又深了一点。', '星果的味道，就是成长的味道。', '我感觉自己长大了一点点！'],
    feed: ['好吃！谢谢你！', '唔……是星星的味道。', '吃饱啦，我们继续冒险吧！'],
    pet: ['呼噜呼噜……', '你的手心好暖。', '再摸一下下就好。'],
    play: ['接住啦！再来一次！', '和你玩的时候，时间过得好快。', '我的尾巴停不下来了！'],
    evolve: ['我好像……变得更强了！', '谢谢你把我养大。', '从今天起，换我保护你。']
  };
  LV.PET_CARE = [
    { id: 'feed', title: '喂一颗星果', desc: '饱食度 +25，羁绊 +2', reward: '成长 +10' },
    { id: 'pet', title: '抚摸语灵', desc: '羁绊 +1，每天最多 5 次', reward: '心情提升' },
    { id: 'play', title: '陪它玩耍', desc: '羁绊 +2，心情大好', reward: '每天 1 次' }
  ];
  LV.PET_GALLERY = [
    { name: '墨可', species: 'star', stage: 3, bond: 46, owner: 'Aria', vibe: '夜读搭子' },
    { name: '炭球', species: 'ember', stage: 4, bond: 82, owner: '夜航星', vibe: '连击狂魔' },
    { name: '蓝鲸', species: 'tide', stage: 3, bond: 61, owner: 'Kenji', vibe: '听力担当' },
    { name: '芽芽', species: 'leaf', stage: 5, bond: 96, owner: 'Luna', vibe: '复习大师' },
    { name: '火苗', species: 'ember', stage: 2, bond: 34, owner: 'Momo', vibe: '新晋旅者' },
    { name: '小潮', species: 'tide', stage: 4, bond: 74, owner: '阿岚', vibe: '口语陪练' }
  ];

  /* ---------------- 每日任务 ---------------- */
  LV.DAILY_QUESTS = [
    { id: 'q1', title: '完成 2 节课', desc: '保持你的冒险节奏', metric: 'lessonsToday', target: 2, reward: 10, icon: 'book' },
    { id: 'q2', title: '获得 60 XP', desc: '今日经验值目标', metric: 'xpToday', target: 60, reward: 10, icon: 'bolt' },
    { id: 'q3', title: '完成 1 次口语跟读', desc: '让语灵听见你的声音', metric: 'speakToday', target: 1, reward: 15, icon: 'mic' }
  ];

  /* ---------------- 演示账号初始数据 ---------------- */
  LV.SEED = {
    profile: {
      email: 'traveler@linguaverse.app', password: '123456', name: 'Aria',
      avatar: 'aria', joined: '2026-11-12', dailyGoal: 50, sound: true,
      currentLang: 'en'
    },
    stats: {
      totalXp: 8420, gems: 320, hearts: 5, streak: 12, streakBest: 14,
      lessonsToday: 1, xpToday: 30, speakToday: 0, minutes: 286,
      wordsMastered: 76, bestCombo: 8, threeStars: 9, listenLessons: 7,
      speakAvg: 86, nightStudy: 1, posts: 3, likesReceived: 128,
      perfection: 92, languages: 2, lastStudyDate: '2026-12-01'
    },
    skills: { vocab: 78, grammar: 66, listening: 71, speaking: 58 },
    pet: {
      name: '墨可', species: 'star', growth: 645, bond: 46, fullness: 68,
      food: 6, feeds: 27, pets: 64, plays: 12,
      fedToday: 1, pettedToday: 0, playedToday: 0, adopted: '2026-11-12'
    },
    progress: {
      'en-u1-l1': { stars: 3, acc: 100, best: 8, at: '2026-11-24' },
      'en-u1-l2': { stars: 3, acc: 100, best: 7, at: '2026-11-25' },
      'en-u1-l3': { stars: 2, acc: 87, best: 5, at: '2026-11-26' },
      'en-u1-l4': { stars: 3, acc: 100, best: 6, at: '2026-11-27' },
      'en-u1-l5': { stars: 3, acc: 92, best: 9, at: '2026-11-28' },
      'en-u2-l1': { stars: 2, acc: 88, best: 5, at: '2026-11-29' },
      'en-u2-l2': { stars: 3, acc: 100, best: 7, at: '2026-11-30' },
      'es-u1-l1': { stars: 2, acc: 85, best: 4, at: '2026-11-26' }
    },
    dailyXp: [40, 0, 60, 80, 30, 100, 55, 30, 70, 45, 90, 30, 60, 30],
    dailyLessons: [1, 0, 2, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2, 1]
  };
})();
