// EXPORTS: StageId, IGrade, ISubject, IStage, STAGES, subjectMeta, stageMeta, gradeName, topicLabel, TOPIC_LABELS

export type StageId = 'preschool' | 'primary' | 'junior' | 'senior' | 'college' | 'career';

export interface IGrade {
  id: string;
  name: string;
}

export interface ISubject {
  id: string;
  name: string;
  short: string;
  hint: string;
  grades: IGrade[];
}

export interface IStage {
  id: StageId;
  name: string;
  tag: string;
  intro: string;
  subjects: ISubject[];
}

const g = (id: string, name: string): IGrade => ({ id, name });

const PRIMARY_GRADES = [
  g('p1', '一年级'),
  g('p2', '二年级'),
  g('p3', '三年级'),
  g('p4', '四年级'),
  g('p5', '五年级'),
  g('p6', '六年级'),
];

const JUNIOR_GRADES = [g('j7', '七年级'), g('j8', '八年级'), g('j9', '九年级')];
const SENIOR_GRADES = [g('s1', '高一'), g('s2', '高二'), g('s3', '高三')];

export const STAGES: IStage[] = [
  {
    id: 'preschool',
    name: '学前启蒙',
    tag: '3–6 岁',
    intro: '数感、形状、季节与生活常识，一题一个认知点。',
    subjects: [
      { id: 'qimeng', name: '启蒙认知', short: '启蒙', hint: '数感 · 形状 · 常识', grades: [g('qm', '启蒙')] },
    ],
  },
  {
    id: 'primary',
    name: '小学',
    tag: '一年级 – 六年级',
    intro: '语数英科分开练，每个年级各有自己的知识点。',
    subjects: [
      { id: 'math', name: '数学', short: '数学', hint: '数与代数 · 图形 · 应用题', grades: PRIMARY_GRADES },
      { id: 'chinese', name: '语文', short: '语文', hint: '字词 · 古诗 · 阅读', grades: PRIMARY_GRADES },
      { id: 'english', name: '英语', short: '英语', hint: '词汇 · 句型 · 简单语法', grades: PRIMARY_GRADES.slice(2) },
      { id: 'science', name: '科学', short: '科学', hint: '自然 · 生命 · 物质', grades: PRIMARY_GRADES.slice(2) },
    ],
  },
  {
    id: 'junior',
    name: '初中',
    tag: '七年级 – 九年级',
    intro: '九个学科按年级拆开，物理从八年级、化学从九年级开始。',
    subjects: [
      { id: 'math', name: '数学', short: '数学', hint: '代数 · 几何 · 函数', grades: JUNIOR_GRADES },
      { id: 'chinese', name: '语文', short: '语文', hint: '字词 · 古诗文 · 阅读', grades: JUNIOR_GRADES },
      { id: 'english', name: '英语', short: '英语', hint: '词汇 · 语法 · 阅读', grades: JUNIOR_GRADES },
      { id: 'physics', name: '物理', short: '物理', hint: '声光热 · 力学 · 电学', grades: [g('j8', '八年级'), g('j9', '九年级')] },
      { id: 'chemistry', name: '化学', short: '化学', hint: '物质构成 · 反应 · 酸碱盐', grades: [g('j9', '九年级')] },
      { id: 'biology', name: '生物', short: '生物', hint: '细胞 · 人体 · 生态', grades: [g('j7', '七年级'), g('j8', '八年级')] },
      { id: 'history', name: '历史', short: '历史', hint: '古代史 · 近现代史 · 世界史', grades: JUNIOR_GRADES },
      { id: 'geography', name: '地理', short: '地理', hint: '地球地图 · 中国地理', grades: [g('j7', '七年级'), g('j8', '八年级')] },
      { id: 'politics', name: '道德与法治', short: '道法', hint: '法律 · 国情 · 责任', grades: JUNIOR_GRADES },
    ],
  },
  {
    id: 'senior',
    name: '高中',
    tag: '高一 – 高三',
    intro: '九科按高考模块分年级编排，每科都有自己的知识点清单。',
    subjects: [
      { id: 'math', name: '数学', short: '数学', hint: '集合函数 · 三角数列 · 导数圆锥', grades: SENIOR_GRADES },
      { id: 'chinese', name: '语文', short: '语文', hint: '文言 · 现代文 · 语言运用', grades: SENIOR_GRADES },
      { id: 'english', name: '英语', short: '英语', hint: '词汇 · 语法 · 阅读', grades: SENIOR_GRADES },
      { id: 'physics', name: '物理', short: '物理', hint: '运动力 · 电磁 · 近代', grades: SENIOR_GRADES },
      { id: 'chemistry', name: '化学', short: '化学', hint: '结构 · 反应原理 · 有机', grades: SENIOR_GRADES },
      { id: 'biology', name: '生物', short: '生物', hint: '细胞代谢 · 遗传调节 · 生态', grades: SENIOR_GRADES },
      { id: 'history', name: '历史', short: '历史', hint: '中国史 · 世界史', grades: SENIOR_GRADES },
      { id: 'geography', name: '地理', short: '地理', hint: '自然地理 · 人文地理', grades: SENIOR_GRADES },
      { id: 'politics', name: '政治', short: '政治', hint: '经济 · 政治 · 哲学', grades: SENIOR_GRADES },
    ],
  },
  {
    id: 'college',
    name: '大学与考证',
    tag: '四六级 · 雅思托福 · 考研',
    intro: '英语考试按考试拆开，考研按四个科目拆开。',
    subjects: [
      {
        id: 'college-english',
        name: '大学英语',
        short: '英语',
        hint: '四级 · 六级 · 雅思 · 托福',
        grades: [g('cet4', '四级'), g('cet6', '六级'), g('ielts', '雅思'), g('toefl', '托福')],
      },
      { id: 'kaoyan-zhengzhi', name: '考研政治', short: '政治', hint: '马原 · 毛中特 · 史纲', grades: [g('ky', '初试')] },
      { id: 'kaoyan-english', name: '考研英语', short: '英语', hint: '词汇 · 长难句 · 阅读', grades: [g('ky', '初试')] },
      { id: 'kaoyan-math', name: '考研数学', short: '数学', hint: '极限 · 积分 · 概率', grades: [g('ky', '初试')] },
      { id: 'kaoyan-cs', name: '考研计算机', short: '计算机', hint: '数据结构 · 组成原理 · 系统', grades: [g('ky', '初试')] },
    ],
  },
  {
    id: 'career',
    name: '求职与资格考试',
    tag: '行测 · 技术面试',
    intro: '公务员行测按五个模块练，技术面试按六个方向练。',
    subjects: [
      {
        id: 'xingce',
        name: '公务员行测',
        short: '行测',
        hint: '常识 · 言语 · 数量 · 判断 · 资料',
        grades: [g('bs', '笔试')],
      },
      {
        id: 'cs-job',
        name: '计算机求职',
        short: '计算机',
        hint: '数据结构 · 算法 · 网络 · 系统 · 数据库 · 前端',
        grades: [g('tech', '技术岗')],
      },
    ],
  },
];

export const TOPIC_LABELS: Record<string, string> = {
  // 学前
  'qm-renzhi': '认知与常识',
  // 小学语文
  'pri-ch-pinyin': '拼音与字词',
  'pri-ch-gushi': '古诗与课文',
  'pri-ch-yuedu': '阅读与表达',
  // 小学数学按年级
  'pri-ma-p1': '20 以内加减',
  'pri-ma-p2': '表内乘除与元角分',
  'pri-ma-p3': '多位数乘除与周长',
  'pri-ma-p4': '大数、角与运算律',
  'pri-ma-p5': '小数、分数与面积',
  'pri-ma-p6': '比例、圆与百分数',
  // 小学英语 / 科学
  'pri-en-word': '词汇与句型',
  'pri-en-gram': '基础语法',
  'pri-sc-nature': '自然与物质',
  'pri-sc-life': '生命与地球',
  // 初中数学
  'jun-ma-j7': '有理数与整式方程',
  'jun-ma-j8': '因式分解与函数几何',
  'jun-ma-j9': '二次函数与圆',
  // 初中其他
  'jun-ch-zici': '字词与病句',
  'jun-ch-shiwen': '古诗文默写与理解',
  'jun-ch-yuedu': '现代文阅读',
  'jun-en-word': '词汇辨析',
  'jun-en-gram': '语法与句型',
  'jun-ph-shengguang': '声光与物态',
  'jun-ph-lixue': '力学与压强',
  'jun-ph-dianxue': '电学与磁学',
  'jun-chm-goucheng': '物质构成与化学式',
  'jun-chm-fanying': '化学反应与质量守恒',
  'jun-chm-suanjian': '酸碱盐与溶液',
  'jun-bi-xibao': '细胞与生物体',
  'jun-bi-renti': '人体生理与遗传',
  'jun-hi-gudai': '中国古代史',
  'jun-hi-jindai': '中国近现代史',
  'jun-hi-shijie': '世界史',
  'jun-ge-diqiu': '地球与地图',
  'jun-ge-zhongguo': '中国地理',
  'jun-po-falv': '法律与国情',
  'jun-po-zeren': '责任与秩序',
  // 高中
  'sen-ma-s1': '集合、函数与三角',
  'sen-ma-s2': '数列、向量与立体几何',
  'sen-ma-s3': '导数、圆锥曲线与概率',
  'sen-ch-wenyan': '文言文与默写',
  'sen-ch-xiandai': '现代文阅读',
  'sen-ch-yuyan': '语言运用',
  'sen-en-word': '词汇与搭配',
  'sen-en-gram': '语法与长难句',
  'sen-ph-yundong': '运动与力',
  'sen-ph-dianci': '电场与电磁感应',
  'sen-ph-jindai': '近代物理与实验',
  'sen-chm-jiegou': '物质结构与化学计量',
  'sen-chm-fanying': '反应原理与平衡',
  'sen-chm-youji': '有机化学与电化学',
  'sen-bi-xibao': '细胞与代谢',
  'sen-bi-yichuan': '遗传与调节',
  'sen-bi-shengtai': '生态与工程',
  'sen-hi-zhongguo': '中国史主线',
  'sen-hi-shijie': '世界史主线',
  'sen-ge-ziran': '自然地理',
  'sen-ge-renwen': '人文地理',
  'sen-po-jingji': '经济与社会',
  'sen-po-zhengzhi': '政治与法治',
  'sen-po-zhexue': '哲学与文化',
  // 大学
  'col-en-cet4': '四级词汇语法',
  'col-en-cet6': '六级词汇语法',
  'col-en-ielts': '雅思学术表达',
  'col-en-toefl': '托福学术词汇',
  'ky-zz-mayuan': '马原',
  'ky-zz-maogai': '毛中特与史纲',
  'ky-zz-shizheng': '时政与形势',
  'ky-en-word': '词汇与长难句',
  'ky-en-gram': '语法与完形',
  'ky-ma-jixian': '极限与微分',
  'ky-ma-jifen': '积分与级数',
  'ky-ma-gailv': '概率与线代',
  'ky-cs-shuju': '数据结构',
  'ky-cs-zucheng': '组成原理',
  'ky-cs-xitong': '操作系统与网络',
  // 求职
  'job-xc-changshi': '常识判断',
  'job-xc-yanyu': '言语理解',
  'job-xc-shuliang': '数量关系',
  'job-xc-panduan': '判断推理',
  'job-xc-ziliao': '资料分析',
  'job-cs-shuju': '数据结构',
  'job-cs-suanfa': '算法',
  'job-cs-wangluo': '计算机网络',
  'job-cs-os': '操作系统',
  'job-cs-db': '数据库',
  'job-cs-frontend': '前端工程',
};

export function stageMeta(id: StageId): IStage {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}

export function subjectMeta(stage: StageId, subject: string): ISubject | undefined {
  return stageMeta(stage).subjects.find((s) => s.id === subject);
}

export function gradeName(stage: StageId, subject: string, grade: string): string {
  const meta = subjectMeta(stage, subject);
  return meta?.grades.find((x) => x.id === grade)?.name ?? grade;
}

export function topicLabel(topic: string): string {
  return TOPIC_LABELS[topic] ?? topic;
}
