/**
 * Fact Contract(Stage 6-K,WP-H,§51-55)
 * 每次 Interpretation 显式告知模型:可说什么 / 不可说什么。
 * AI 越过 Not Available → UNSUPPORTED_FACT_CLAIM(fail closed)。
 */
import type { BaziFeatureSet, LiurenFeatureSet } from '@fate-platform/schemas';

export interface FactContract {
  method: 'bazi' | 'liuren' | 'meihua';
  allowed: string[];
  notAvailable: string[];
}

export function buildBaziFactContract(features: BaziFeatureSet): FactContract {
  const allowed = [
    '四柱(年月日时干支)',
    '日主(日干及其五行/阴阳)',
    '十神(年/月/日/时干对日主的比肩/劫财/食神/伤官/偏财/正财/七杀/正官/偏印/正印 —— 全部由 Calculator 确定性计算,只能照抄)',
    '五行分布(各元素数量)',
    '月令与季节',
    '阴阳分布',
  ];
  const notAvailable = ['格局(未计算)', '喜用神(未计算)', '用神/忌神(未计算)', '日主强弱/身强身弱(未冻结口径,未计算)', '神煞(未计算)', '流年(liunian 模块存在但本解读不注入流年特征)', '具体应期(未实现)'];
  if (features.dayun) {
    allowed.push('大运(顺逆方向/起运年龄/大运序列 —— 只能引用 Feature 中已有内容)');
  } else {
    notAvailable.push('大运(本盘未计算,缺性别等信息)');
  }
  return { method: 'bazi', allowed, notAvailable };
}

export function buildLiurenFactContract(features: LiurenFeatureSet): FactContract {
  const allowed = [
    '日干支/时干支',
    '月将',
    '天地盘',
    '四课(上下神)',
    '三传(初/中/末)与发用',
    '课体(九宗门)',
    '贵人/天将(已计算)',
    '三传/四课五行与生克关系(只能引用 transmission_relations/lesson_relations)',
    '三传六亲(官鬼/父母/兄弟/妻财/子孙 —— 相对日干五行,已计算)',
    '三传天将(已计算)',
    '旬空(旬首/空亡支/三传是否落空 —— 已计算)',
  ];
  const notAvailable = ['具体应期/时间预测(未计算)', '未计算神煞', '流年/流月(未计算)', '八字十神术语(劫财/印星/比肩等 — 属 Bazi 体系,大六壬用六亲)'];
  return { method: 'liuren', allowed, notAvailable };
}

export function buildMeihuaFactContract(): FactContract {
  return {
    method: 'meihua',
    allowed: [
      '本卦(上下卦)',
      '动爻',
      '变卦',
      '互卦',
      '体用(体卦/用卦五行与生克关系)',
      '起卦方式(number/time)',
    ],
    notAvailable: ['具体应期/时间预测(未实现)', '外应(未实现)', '神煞(未实现)', '万物类象扩展(未实现)'],
  };
}

/** Fact Contract → prompt 文本块(§52-54) */
export function factContractBlock(contract: FactContract): string {
  const lines: string[] = ['<fact_contract> (你可以说/你不可以说;越过 not_available 会被守卫拒绝)'];
  lines.push('allowed:');
  for (const a of contract.allowed) lines.push('  - ' + a);
  lines.push('not_available:');
  for (const n of contract.notAvailable) lines.push('  - ' + n);
  lines.push('</fact_contract>');
  return lines.join(String.fromCharCode(10));
}
