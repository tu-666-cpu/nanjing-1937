// 《金陵1937：最后的八天》场景生成器
// 输出 WebGAL 4.6.7 脚本：game/scene/turn/dayNN.txt
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.argv[2] || '.';
const OUT = resolve(ROOT, 'game/scene/turn');
mkdirSync(OUT, { recursive: true });
mkdirSync(resolve(ROOT, 'game/scene/sys'), { recursive: true });
mkdirSync(resolve(ROOT, 'game/scene/ending'), { recursive: true });

/** 每日默认损耗（在所有卡片结算后执行一次） */
const DRIFT = ['setVar:unit=unit-6;', 'setVar:ammo=ammo-7;', 'setVar:morale=morale-3;', 'setVar:pressure=pressure+9;'];

/** 每条选项：text 选择文本，do 变量运算，out 结果叙述 */
const days = [
  {
    file: 'day05.txt', label: '十二月五日', bg: 'ops_room.jpg',
    open: [
      ':【十二月五日 · 外围防线】',
      ':天没亮，句容方向的炮声先响。日军第16师团的前锋已经压到汤山以东。',
      '刘参谋:外围五个要点，我们每个点都缺一个团。',
      '刘参谋:现在只有三条路走得通，走哪条，另外两条就空着。',
    ],
    cards: [
      {
        prompt: ['唐长官:先定外围。'],
        options: [
          {
            text: '从城内抽两个团，增援汤山与淳化', do: ['setVar:fort=fort+6;', 'setVar:unit=unit-4;', 'setVar:pressure=pressure-4;', 'setVar:score=score+4;'],
            out: [':两个团连夜出城。汤山的阵地多撑了一天，城内的预备队却空了。', '刘参谋:增援是拿城里的骨头去填城外的口子。'],
          },
          {
            text: '保留预备队，外围只做迟滞', do: ['setVar:fort=fort+3;', 'setVar:ammo=ammo-4;', 'setVar:morale=morale-2;', 'setVar:score=score+6;'],
            out: [':命令改为节节抵抗，打完就退。外围守军怨气很重，但城里的底子保住了。', '刘参谋:迟滞能换时间，换不来人心。'],
          },
          {
            text: '不等命令，先开始疏散下关一带的市民', do: ['setVar:evac=evac+16;', 'setVar:morale=morale-2;', 'setVar:pressure=pressure+3;', 'setVar:score=score+9;'],
            out: [':宪兵沿街敲锣。渡口的队伍从早上排到天黑，很多人只带了一个包袱。', '周先生:肯让我们走，就是还认我们这支军队。'],
          },
        ],
      },
      {
        prompt: ['叶师长:第66军在汤山，是守是退，请给一句话。'],
        options: [
          {
            text: '死守汤山，不许后退', do: ['setVar:morale=morale+7;', 'setVar:unit=unit-9;', 'setVar:fort=fort+2;', 'setVar:score=score+3;'],
            out: [':叶肇部在汤山硬顶了一整天，日军夜里退了五六公里。代价是几个营打残了。', '叶师长:阵地还在，人少了一半。'],
          },
          {
            text: '打完就退，保存建制', do: ['setVar:unit=unit-3;', 'setVar:morale=morale-4;', 'setVar:fort=fort-3;', 'setVar:score=score+7;'],
            out: [':66军趁夜脱离，退到句容以西。汤山丢了，但部队还在。', '刘参谋:退得整齐，比守得悲壮有用。'],
          },
          {
            text: '把汤山的兵调回城内修工事', do: ['setVar:fort=fort+9;', 'setVar:morale=morale-6;', 'setVar:pressure=pressure+5;', 'setVar:score=score+2;'],
            out: [':部队回城，砖石、枕木、铁轨全拆下来加固城垣。城外的口子彻底敞开。', '刘参谋:城墙厚了三尺，城外一个人也没有了。'],
          },
        ],
      },
      {
        prompt: ['萧队长:下关的船，眼下没人管。'],
        options: [
          {
            text: '宪兵登记所有船只，统一调度', do: ['setVar:boats=boats+1;', 'setVar:retreat=retreat+10;', 'setVar:ctrl=ctrl+8;', 'setVar:score=score+8;'],
            out: [':民船、小火轮、驳船一律编号。船户骂声不断，但账册立起来了。', '萧队长:到时候有册子，就不用抢。'],
          },
          {
            text: '派宪兵维持渡口秩序，不封船', do: ['setVar:evac=evac+8;', 'setVar:ctrl=ctrl+4;', 'setVar:score=score+5;'],
            out: [':渡口设了纠察线，队伍勉强排成两列。船少人多，还是挤。', '周先生:排队总比踩踏好。'],
          },
          {
            text: '暂不动，兵力先紧着城防', do: ['setVar:fort=fort+3;', 'setVar:retreat=retreat-8;', 'setVar:score=score-4;'],
            out: [':渡口无人过问。船只散在江汊里，谁也说不清有多少。', '萧队长:今天省一个排，将来要拿一个师去补。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月五日，日军开始进攻南京外围阵地，第66军叶肇部在句容、汤山一带抵抗。',
      ':卫戍司令部此时尚未完成兵力收拢，外围与城垣之间没有成体系的纵深。',
    ],
  },

  {
    file: 'day06.txt', label: '十二月六日', bg: 'wall.jpg',
    open: [
      ':【十二月六日 · 搜索队】',
      ':淳化镇外，一支百余人的搜索队与日军四五百人遭遇，打了四五个小时。',
      '刘参谋:打退了。死伤大半。',
      '刘参谋:这种仗，打赢了也是亏的。可要是不打，明天就轮到城门口。',
    ],
    cards: [
      {
        prompt: ['唐长官:战报怎么写。'],
        options: [
          {
            text: '如实上报“死伤泰半”，不夸大', do: ['setVar:ctrl=ctrl+6;', 'setVar:morale=morale-2;', 'setVar:score=score+9;'],
            out: [':电报照实发了。战区回电只有四个字：知道了。', '刘参谋:上面不爱看真话，可下面的兵知道我们没骗人。'],
          },
          {
            text: '写成“击退敌军”，提振士气', do: ['setVar:morale=morale+6;', 'setVar:ctrl=ctrl-5;', 'setVar:score=score-3;'],
            out: [':报纸登了“汤山大捷”。城里放了一串鞭炮，前线没人笑。', '叶师长:仗是我们打的，话是别人说的。'],
          },
          {
            text: '压下不报，免得动摇人心', do: ['setVar:morale=morale+2;', 'setVar:ctrl=ctrl-8;', 'setVar:score=score-5;'],
            out: [':战报进了抽屉。第三天，别的部队从伤兵嘴里听到了另一个版本。', '萧队长:瞒得住上面，瞒不住底下。'],
          },
        ],
      },
      {
        prompt: ['刘参谋:淞沪退下来的残部，还有一万多人没有建制。'],
        options: [
          {
            text: '整编成三个补充团，编入城防', do: ['setVar:unit=unit+12;', 'setVar:ctrl=ctrl+5;', 'setVar:ammo=ammo-5;', 'setVar:score=score+10;'],
            out: [':三天里把散兵按原籍、原番号重新编队。军官不够，就从教导总队抽人。', '刘参谋:这些人打过淞沪，只要有人带，就能打。'],
          },
          {
            text: '全部编入教导总队，集中使用', do: ['setVar:unit=unit+7;', 'setVar:morale=morale+3;', 'setVar:ctrl=ctrl-4;', 'setVar:score=score+3;'],
            out: [':教导总队一夜之间多出几千人，口粮、枪械、指挥全乱了套。', '陈参谋:兵是好兵，就是不认长官。'],
          },
          {
            text: '先发路费，愿走的放走', do: ['setVar:unit=unit-6;', 'setVar:morale=morale-5;', 'setVar:evac=evac+6;', 'setVar:score=score-2;'],
            out: [':一夜走了三千人。有人往江北，有人往乡下，也有人只是不想死在这座城里。', '周先生:他们也是人。'],
          },
        ],
      },
      {
        prompt: ['萧队长:城里开始有抢米的了。'],
        options: [
          {
            text: '设纠察线，抢者就地枪决', do: ['setVar:ctrl=ctrl+10;', 'setVar:morale=morale-6;', 'setVar:score=score+5;'],
            out: [':枪声响了两次。米店门口再没人挤，队伍安静得可怕。', '萧队长:秩序回来了，人心没有。'],
          },
          {
            text: '开仓放粮，按户登记发放', do: ['setVar:evac=evac+10;', 'setVar:morale=morale+4;', 'setVar:ammo=ammo-3;', 'setVar:score=score+9;'],
            out: [':几处官仓打开，按户发米。队伍排了一整天，没有发生踩踏。', '周先生:这一仓米，比一个团管用。'],
          },
          {
            text: '交给警察厅，军队不介入', do: ['setVar:ctrl=ctrl-6;', 'setVar:score=score-4;'],
            out: [':警察厅人手不够，抢米的事压下去一半，剩下的一半变成了暗抢。', '刘参谋:不介入也是一种决定。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月六日，日军第9师团、第16师团继续猛攻外围，汤山一线反复争夺。',
      ':同日，卫戍司令部开始收拢淞沪撤退的残部，但建制残缺、指挥关系混乱的问题始终没有解决。',
    ],
  },

  {
    file: 'day07.txt', label: '十二月七日', bg: 'hills.jpg',
    open: [
      ':【十二月七日 · 三面合击】',
      ':日军炮兵与飞机整日不停。淳化、汤山、龙潭同时告急。',
      '刘参谋:参谋组拟了一个方案，三面合击，把突进来的日军切一段下来。',
      '陈参谋:第66军由南向北，第41师由北向南，第36师预备二团加战车连由西向东。',
      '刘参谋:三个方向，只要有一个方向慢半天，就是被人各个击破。',
    ],
    cards: [
      {
        prompt: ['唐长官:打不打。'],
        options: [
          {
            text: '按方案三面合击', do: ['setVar:unit=unit-10;', 'setVar:ammo=ammo-10;', 'setVar:morale=morale-5;', 'setVar:fort=fort+4;', 'setVar:score=score-2;'],
            out: [':三个方向都没能按时到位。战车连在半路被炮火打散，合击变成了三场遭遇战。', '刘参谋:是我拟的方案。我认。'],
          },
          {
            text: '只出一个方向，试探性反击', do: ['setVar:unit=unit-5;', 'setVar:ammo=ammo-6;', 'setVar:morale=morale+2;', 'setVar:score=score+7;'],
            out: [':第36师预备二团向西推了两公里，随即撤回。日军谨慎了一夜。', '陈参谋:让他们知道我们还会还手，就够了。'],
          },
          {
            text: '不打，全线转固守待变', do: ['setVar:ammo=ammo+4;', 'setVar:fort=fort+7;', 'setVar:morale=morale-6;', 'setVar:pressure=pressure+4;', 'setVar:score=score+5;'],
            out: [':全线转入守势，弹药和工事都保住了。城外阵地一点点被啃掉。', '叶师长:等着挨打，也是打法。'],
          },
        ],
      },
      {
        prompt: ['镇江弃守的消息到了。'],
        options: [
          {
            text: '把镇江撤下来的部队编入城防', do: ['setVar:unit=unit+9;', 'setVar:ctrl=ctrl+3;', 'setVar:score=score+8;'],
            out: [':镇江退下来的两个团连夜过江，直接补进城垣。他们熟地形，也熟怎么撤退。', '刘参谋:这些人知道江在哪边。'],
          },
          {
            text: '命他们在江北集结，作为退路掩护', do: ['setVar:retreat=retreat+12;', 'setVar:pressure=pressure+4;', 'setVar:score=score+6;'],
            out: [':两个团留在浦口一线。城里的兵听说了，心里多了一条后路。', '萧队长:后路这种东西，有和没有，士气差一半。'],
          },
          {
            text: '并入第36师，充实预备队', do: ['setVar:unit=unit+5;', 'setVar:fort=fort+4;', 'setVar:score=score+4;'],
            out: [':第36师一下厚了不少。师长说兵够用，就是枪不够。', '刘参谋:什么时候都是枪不够。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月七日，日军在炮兵与航空火力掩护下全面猛攻。卫戍司令部曾组织三面合击，因协同不力未能奏效。',
      ':同日镇江弃守，南京以东的长江防线出现缺口。',
    ],
  },

  {
    file: 'day08.txt', label: '十二月八日', bg: 'wall.jpg',
    open: [
      ':【十二月八日 · 复廓】',
      ':秣陵镇失守。淳化、汤山、龙潭相继被突破。',
      '刘参谋:第51师301团代团长纪鸿儒重伤，连排伤亡一千四百余人，已经丧失战斗力。',
      '刘参谋:下午四时，卫戍司令部下达“卫参作字第28号”，全线退守复廓阵地。',
      '陈参谋:复廓就是城墙本身。再往后退，就是江。',
    ],
    cards: [
      {
        prompt: ['唐长官:退守复廓，城外的工事怎么办。'],
        options: [
          {
            text: '炸桥、破路，迟滞日军跟进', do: ['setVar:pressure=pressure-6;', 'setVar:fort=fort+5;', 'setVar:evac=evac-4;', 'setVar:score=score+8;'],
            out: [':城外几座桥全炸了，公路挖成锯齿。日军推进慢了两天，城里的粮车也进不来了。', '刘参谋:挡敌人两天，也挡自己两天。'],
          },
          {
            text: '保留通路，方便后续部队撤入', do: ['setVar:unit=unit+6;', 'setVar:retreat=retreat+8;', 'setVar:pressure=pressure+5;', 'setVar:score=score+6;'],
            out: [':通路留着，散兵一批批退进城。日军的先头也跟着进来了。', '陈参谋:门开着，谁都能进。'],
          },
          {
            text: '炸桥并同时封锁城门，只出不进', do: ['setVar:fort=fort+9;', 'setVar:ctrl=ctrl+6;', 'setVar:unit=unit-7;', 'setVar:score=score+4;'],
            out: [':城门落锁。城外还有成建制的部队在敲，没人开。', '萧队长:门是我锁的。账记我头上。'],
          },
        ],
      },
      {
        prompt: ['萧队长:下关的船，现在还剩不到四成能开。'],
        options: [
          {
            text: '提前控制所有渡船，编成渡江船队', do: ['setVar:boats=boats+2;', 'setVar:retreat=retreat+14;', 'setVar:evac=evac+6;', 'setVar:score=score+10;'],
            out: [':船队按吨位编组，每船定员定额。船工领了口令和灯号。', '萧队长:到时候一声令下，船能靠岸。'],
          },
          {
            text: '只征用大船，小船留给市民', do: ['setVar:evac=evac+14;', 'setVar:retreat=retreat+4;', 'setVar:score=score+7;'],
            out: [':小舢板一条条下水，载着家小往江北去。大船集中在三汊河。', '周先生:船小，可坐的都是命。'],
          },
          {
            text: '封江，任何船只不得私渡', do: ['setVar:ctrl=ctrl+10;', 'setVar:evac=evac-10;', 'setVar:morale=morale-5;', 'setVar:score=score+2;'],
            out: [':江面空了。封江的命令执行得很彻底，连渔船都被拖上岸。', '周先生:你们把江也锁了。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月八日，日军第6师团占领秣陵镇，淳化、汤山、龙潭相继失守。',
      ':当日下午四时，卫戍司令部下达“卫参作字第28号”命令，全线退守复廓阵地。',
    ],
  },

  {
    file: 'day09.txt', label: '十二月九日', bg: 'wall.jpg',
    open: [
      ':【十二月九日 · 劝降】',
      ':日军第9师团抵光华门，第114师团抵雨花台南，第6师团抵雨花台西。',
      ':飞机在城上空撒下松井石根署名的劝降通牒，限次日正午答复。',
      '陈参谋:通牒说，开城可以“保全城内军民”。',
      '唐长官:回电。卫参作字第36号——绝对不投降。',
    ],
    cards: [
      {
        prompt: ['唐长官:这个答复，你怎么看。'],
        options: [
          {
            text: '支持，公开宣读，全军皆知', do: ['setVar:morale=morale+10;', 'setVar:pressure=pressure+6;', 'setVar:score=score+6;'],
            out: [':答复在各部队宣读。城墙上有人喊了三声“死守”，喊完就没人说话了。', '刘参谋:士气是上去了，代价是明天开始不会有任何缓冲。'],
          },
          {
            text: '支持，但不公开，避免刺激日军', do: ['setVar:morale=morale+4;', 'setVar:ctrl=ctrl+5;', 'setVar:score=score+8;'],
            out: [':答复只传到师以上。日军第二天照常进攻，火力没有额外加码。', '陈参谋:不该说的话，一句也没说。'],
          },
          {
            text: '建议留一条谈判余地，被否决', do: ['setVar:ctrl=ctrl-6;', 'setVar:morale=morale+2;', 'setVar:score=score+3;'],
            out: [':建议记录在案，随即被划掉。你和唐长官之间，多了一层没说破的东西。', '唐长官:这种话，以后不要再提。'],
          },
        ],
      },
      {
        prompt: ['光华门被坦克炮轰开缺口，少数日军突入城门洞。'],
        options: [
          {
            text: '调宪兵教导二团与第87师反击', do: ['setVar:unit=unit-6;', 'setVar:ammo=ammo-6;', 'setVar:fort=fort+4;', 'setVar:pressure=pressure-5;', 'setVar:score=score+9;'],
            out: [':反击在午夜前把城门洞清了。城墙缺了一角，用沙袋和尸体堵上。', '萧队长:教导二团打光了两个连。'],
          },
          {
            text: '只封堵缺口，不反击', do: ['setVar:fort=fort+6;', 'setVar:ammo=ammo-3;', 'setVar:pressure=pressure-2;', 'setVar:score=score+5;'],
            out: [':缺口用枕木、铁门、沙袋层层封死。城门洞里还留着日军的钢盔。', '刘参谋:堵住了，可他们知道门在哪。'],
          },
          {
            text: '放弃光华门段，退守内线', do: ['setVar:unit=unit+2;', 'setVar:fort=fort-8;', 'setVar:morale=morale-6;', 'setVar:pressure=pressure+6;', 'setVar:score=score-4;'],
            out: [':光华门段放弃。日军在城墙上架起了机枪，往下扫射整条街。', '陈参谋:城墙是两面用的。'],
          },
        ],
      },
      {
        prompt: ['雨花台方向，第88师请求增援。'],
        options: [
          {
            text: '从第36师抽一个团上去', do: ['setVar:unit=unit-3;', 'setVar:fort=fort+5;', 'setVar:pressure=pressure-4;', 'setVar:score=score+8;'],
            out: [':一个团连夜上雨花台。第二天中午，这个团只剩下两个营的架子。', '刘参谋:雨花台是个磨盘。'],
          },
          {
            text: '不增援，命88师自行固守', do: ['setVar:fort=fort-3;', 'setVar:morale=morale-4;', 'setVar:pressure=pressure+5;', 'setVar:score=score+3;'],
            out: [':88师没有再要人。他们在阵地上守到最后一刻，然后退回中华门。', '陈参谋:他们没说什么。就是没再发电报。'],
          },
          {
            text: '增援，并把雨花台的弹药基数加倍', do: ['setVar:ammo=ammo-12;', 'setVar:fort=fort+8;', 'setVar:pressure=pressure-7;', 'setVar:score=score+7;'],
            out: [':弹药连夜送上去。雨花台多守了一天，城内的弹药储备见底。', '刘参谋:这一仗，是把明天的子弹今天打完。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月九日，日军进抵光华门、雨花台一线，飞机撒下松井石根的劝降通牒。',
      ':唐生智以“卫参作字第36号”命令拒绝投降。光华门当日被坦克炮三次攻击，少数日军突入城门洞，被宪兵教导二团与第87师反击清除。',
    ],
  },

  {
    file: 'day10.txt', label: '十二月十日', bg: 'wall.jpg',
    open: [
      ':【十二月十日 · 总攻】',
      ':正午过后，松井下达总攻命令。全线同时开火。',
      '刘参谋:光华门两侧城墙被轰开缺口，自佳至真，被敌突破三次。',
      '陈参谋:第156师组织了敢死队，从城墙上坠下去，用火攻封城门洞。',
      '刘参谋:人回不来的。',
    ],
    cards: [
      {
        prompt: ['敢死队，批不批。'],
        options: [
          {
            text: '批准，并给足火油与手榴弹', do: ['setVar:unit=unit-5;', 'setVar:ammo=ammo-6;', 'setVar:fort=fort+8;', 'setVar:morale=morale+9;', 'setVar:pressure=pressure-8;', 'setVar:score=score+10;'],
            out: [':十几个人坠下城墙，火起的时候，城门洞里的枪声停了。', '陈参谋:缺口堵住了。名单我留着。'],
          },
          {
            text: '批准，但只给一半物资', do: ['setVar:unit=unit-4;', 'setVar:ammo=ammo-3;', 'setVar:fort=fort+5;', 'setVar:morale=morale+4;', 'setVar:score=score+6;'],
            out: [':火没能一次烧透，第二次才封住。回来的人比预想的少。', '刘参谋:省下的那点火油，是拿人命换的。'],
          },
          {
            text: '不批，改为炮火封锁城门洞', do: ['setVar:ammo=ammo-10;', 'setVar:fort=fort+3;', 'setVar:morale=morale-5;', 'setVar:score=score+2;'],
            out: [':炮火封了半夜，城门洞暂时安静。第二天日军换了打法，从侧面挖洞。', '陈参谋:他们学得比我们快。'],
          },
        ],
      },
      {
        prompt: ['第88师退守核心阵地。城内要不要打巷战。'],
        options: [
          {
            text: '调粤军入城，逐屋设防', do: ['setVar:fort=fort+10;', 'setVar:unit=unit-6;', 'setVar:evac=evac-6;', 'setVar:score=score+8;'],
            out: [':粤军在中华门内几条街筑起街垒。市民被要求撤到城北，很多人不肯走。', '叶师长:巷战一开，这城就没了。'],
          },
          {
            text: '不进城，把兵力留在城墙上', do: ['setVar:fort=fort+4;', 'setVar:unit=unit-2;', 'setVar:score=score+5;'],
            out: [':城墙上的火力密度上去了。城内还是空的，一旦破城，没有第二道线。', '刘参谋:所有的鸡蛋，都在这一道墙上。'],
          },
          {
            text: '把粤军调去守下关与挹江门', do: ['setVar:retreat=retreat+12;', 'setVar:ctrl=ctrl+6;', 'setVar:fort=fort-4;', 'setVar:score=score+7;'],
            out: [':粤军移到江边。城防薄了，退路厚了。', '萧队长:这是我今天听到最像人话的一道命令。'],
          },
        ],
      },
      {
        prompt: ['城内开始出现溃兵，纠察线要不要设。'],
        options: [
          {
            text: '设纠察线，收容溃兵重新编队', do: ['setVar:unit=unit+8;', 'setVar:ctrl=ctrl+10;', 'setVar:score=score+10;'],
            out: [':三个收容点设在鼓楼、新街口、挹江门内。散兵被就地编班，发枪发弹。', '萧队长:收容了四千多人，都是能打的。'],
          },
          {
            text: '设纠察线，只拦不编', do: ['setVar:ctrl=ctrl+6;', 'setVar:unit=unit+2;', 'setVar:score=score+5;'],
            out: [':溃兵被挡在路口，蹲在墙根。有人哭，有人骂，有人睡着了。', '刘参谋:拦住了人，没用上人。'],
          },
          {
            text: '不设，任由部队自行归建', do: ['setVar:ctrl=ctrl-10;', 'setVar:retreat=retreat-8;', 'setVar:score=score-6;'],
            out: [':街上到处是找不到建制的兵。他们往江边去，越走越多。', '萧队长:今天散的，明天就收不回来了。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月十日，日军发起总攻。光华门两侧城墙被轰开缺口，自佳至真被突破三次。',
      ':第156师组织敢死队坠城火攻，歼灭城门洞内日军。第88师退守核心阵地，第66军调入城内构筑巷战工事。',
    ],
  },

  {
    file: 'day11.txt', label: '十二月十一日', bg: 'ops_room.jpg',
    open: [
      ':【十二月十一日 · 三封电报】',
      ':紫金山方向，第16师团猛攻一整日，教导总队没有退。杨坊山、银孔山却丢了。',
      ':中华门城门被毁。下午到深夜，蒋介石从武汉连发三封电报。',
      '刘参谋:第三封说得很明白——如情势不能久持，可相机撤退，以图整理而期反攻。',
      '唐长官:二十四时，下卫参作第44号。继续死守，非有命令不得放弃，违者按连坐法治罪。',
    ],
    cards: [
      {
        prompt: ['两份命令，一份给下面，一份给上面。你要哪一份先发。'],
        options: [
          {
            text: '先发第44号死守令，撤退电压下', do: ['setVar:morale=morale+8;', 'setVar:retreat=retreat-14;', 'setVar:pressure=pressure+6;', 'setVar:score=score+4;'],
            out: [':死守令传到各师。有人松了一口气，有人当场把电报摔了。', '叶师长:守到死，也得有个说法。'],
          },
          {
            text: '两份同时下发，让各师自行掌握', do: ['setVar:ctrl=ctrl-8;', 'setVar:retreat=retreat+6;', 'setVar:morale=morale-4;', 'setVar:score=score+6;'],
            out: [':两份电报同时到。各师师长连夜互相打电话，谁也不敢先动。', '刘参谋:命令一多，就等于没有命令。'],
          },
          {
            text: '先发撤退电，死守令只作对外表态', do: ['setVar:retreat=retreat+16;', 'setVar:ctrl=ctrl+6;', 'setVar:morale=morale-6;', 'setVar:pressure=pressure+3;', 'setVar:score=score+11;'],
            out: [':各师开始悄悄做渡江准备。对外，第44号令照旧张贴在城门口。', '萧队长:两套命令，两本账。'],
          },
        ],
      },
      {
        prompt: ['萧队长:下关的船，只够装两万人。城里有十万。'],
        options: [
          {
            text: '秘密征集民船，按部队分配吨位', do: ['setVar:boats=boats+2;', 'setVar:retreat=retreat+14;', 'setVar:evac=evac+4;', 'setVar:score=score+10;'],
            out: [':船户被连夜请到三汊河，按吨位编号。每条船配一个联络兵。', '萧队长:名单定了，就看有没有命上船。'],
          },
          {
            text: '先保机关与伤员过江', do: ['setVar:retreat=retreat+8;', 'setVar:morale=morale-3;', 'setVar:unit=unit-4;', 'setVar:score=score+7;'],
            out: [':机关人员与重伤员先走。部队知道了，有人说应该，有人不说话。', '刘参谋:先走的人，回头看了一眼城墙。'],
          },
          {
            text: '不做安排，等正式命令', do: ['setVar:retreat=retreat-12;', 'setVar:score=score-8;'],
            out: [':江边没有一条船是编好的。命令下来的时候，所有人一起往江边跑。', '萧队长:最坏的一种。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月十一日，第16师团猛攻紫金山，教导总队激战终日，日军无进展，但杨坊山、银孔山失守。',
      ':中华门城门被毁。蒋介石当日三次电令撤退。唐生智于二十四时下达“卫参作第44号”，令继续死守。',
    ],
  },

  {
    file: 'day12.txt', label: '十二月十二日', bg: 'river.jpg',
    open: [
      ':【十二月十二日 · 最后的命令】',
      ':雨花台失守，中华门被突破。日军从三个方向压进城。',
      '刘参谋:唐长官下午召集各师师长开会，下了“大部突围、一部渡江”的命令。',
      '刘参谋:口头补充了一句——第87师、第88师、第74军，可以渡江。',
      '陈参谋:口头补充没有写进命令。传达的时候，只有几个师长听见。',
    ],
    cards: [
      {
        prompt: ['命令怎么写。'],
        options: [
          {
            text: '按原样下达，口头补充不落纸', do: ['setVar:ctrl=ctrl-10;', 'setVar:retreat=retreat-10;', 'setVar:score=score-4;'],
            out: [':书面命令只有突围。口头补充在传令兵嘴里变成了各种版本。', '刘参谋:一半部队往东突围，一半往江边跑。'],
          },
          {
            text: '把口头补充写成正式命令，一并下发', do: ['setVar:ctrl=ctrl+12;', 'setVar:retreat=retreat+12;', 'setVar:score=score+12;'],
            out: [':命令重新誊写，明确各师方向、渡口、时间。传令兵两人一组，走不同路线。', '萧队长:这次每个团都拿到了同一张纸。'],
          },
          {
            text: '不写补充，改命宪兵在各路口口头引导', do: ['setVar:ctrl=ctrl+6;', 'setVar:retreat=retreat+6;', 'setVar:evac=evac+4;', 'setVar:score=score+8;'],
            out: [':宪兵在挹江门、三汊河、煤炭港设了引导哨，举着写了渡口的木牌。', '萧队长:纸会丢，人不会。'],
          },
        ],
      },
      {
        prompt: ['挹江门。第36师还在按死守令封锁城门。'],
        options: [
          {
            text: '立即命令36师开门，宪兵接管城门', do: ['setVar:ctrl=ctrl+10;', 'setVar:retreat=retreat+14;', 'setVar:score=score+12;'],
            out: [':城门在午夜前打开。人流涌出去，宪兵手拉手在两侧排成人墙。', '萧队长:门开了，就没法再关。'],
          },
          {
            text: '只开一侧，分批放行', do: ['setVar:ctrl=ctrl+6;', 'setVar:retreat=retreat+8;', 'setVar:score=score+7;'],
            out: [':一侧城门，一次放一个团。队伍排到半夜，后面的人开始往前挤。', '刘参谋:分批是对的，可时间不够。'],
          },
          {
            text: '维持封锁，按原令执行', do: ['setVar:ctrl=ctrl+4;', 'setVar:retreat=retreat-16;', 'setVar:morale=morale-8;', 'setVar:score=score-10;'],
            out: [':城门没开。城里的部队开始自己找路，有人翻城墙，有人往江里跳。', '陈参谋:这是今天最坏的一件事。'],
          },
        ],
      },
      {
        prompt: ['江边。船不够，人越来越多。'],
        options: [
          {
            text: '宪兵在江边设收容线，按建制上船', do: ['setVar:retreat=retreat+14;', 'setVar:ctrl=ctrl+8;', 'setVar:unit=unit+4;', 'setVar:score=score+12;'],
            out: [':建制完整的部队先上。散兵被编成临时连，最后也上了几条驳船。', '萧队长:到江北清点，人数比预想的多。'],
          },
          {
            text: '优先送市民与伤员', do: ['setVar:evac=evac+16;', 'setVar:retreat=retreat-4;', 'setVar:unit=unit-6;', 'setVar:score=score+9;'],
            out: [':老人、孩子、伤员先上船。有军官站在岸边，把自己的位置让了出去。', '周先生:这条江，今天记住了很多人。'],
          },
          {
            text: '各自渡江，不做组织', do: ['setVar:retreat=retreat-18;', 'setVar:unit=unit-12;', 'setVar:ctrl=ctrl-12;', 'setVar:score=score-12;'],
            out: [':江面上全是人和木板。有人游到一半就没了力气。', '萧队长:我喊了一夜，没人听我的。'],
          },
        ],
      },
    ],
    tail: [
      ':【史实对照】十二月十二日，雨花台失守，中华门被突破。唐生智当日下午下达“大部突围、一部渡江”命令，并口头补充第87师、第88师、第74军可渡江。',
      ':口头补充未写入书面命令，加之挹江门封堵、船只匮乏，撤退演变为溃退。十二月十三日，南京沦陷。',
    ],
  },
];

/* ---------- 生成 ---------- */
const panel = `setTextbox:hide;
changeBg:map.jpg -next;
intro:—— {dayLabel} · 态势 ——|兵员 {unit}　弹药 {ammo}　工事 {fort}|士气 {morale}　市民疏散 {evac}|撤退组织 {retreat}　国际关注 {intl}|城防压力 {pressure}　指挥控制 {ctrl} -hold;
setTextbox:on;
return;
`;
writeFileSync(resolve(ROOT, 'game/scene/sys/panel.txt'), panel, 'utf8');

for (const d of days) {
  const L = [];
  L.push(`; ${d.label}`);
  L.push(`setVar:dayLabel=${d.label};`);
  L.push(`changeBg:${d.bg} -next;`);
  d.open.forEach((t) => L.push(t));
  L.push('');
  d.cards.forEach((card, ci) => {
    L.push(`label:c${ci}_menu;`);
    if (card.prompt) card.prompt.forEach((t) => L.push(t));
    const opts = card.options.map((o, oi) => `${o.text}:c${ci}_o${oi}`).join('|');
    L.push(`choose:${opts};`);
    card.options.forEach((o, oi) => {
      L.push(`label:c${ci}_o${oi};`);
      o.do.forEach((s) => L.push(s));
      o.out.forEach((t) => L.push(t));
      L.push(`jumpLabel:c${ci}_end;`);
    });
    L.push(`label:c${ci}_end;`);
    L.push('');
  });
  DRIFT.forEach((s) => L.push(s));
  L.push('');
  d.tail.forEach((t) => L.push(t));
  L.push('callScene:sys/panel.txt;');
  const isLast = d === days[days.length-1];
  if (isLast) L.push('changeScene:ending/route.txt;');
  else { const n = parseInt(d.file.match(/\d+/)[0], 10) + 1;
  L.push(`changeScene:turn/day${String(n).padStart(2, '0')}.txt;`); }
  L.push('');
  writeFileSync(resolve(OUT, d.file), L.join('\n'), 'utf8');
  console.log('ok', d.file, L.length, 'lines');
}
