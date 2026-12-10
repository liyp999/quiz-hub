// 漫画浏览区：正版免费漫画平台的外链入口。
// 第三方漫画站普遍禁止 iframe 嵌套且资源受版权保护，站内不转载正文，统一以卡片形式引导到官方平台阅读。
export interface IComicSource {
  id: string;
  name: string;
  desc: string;
  url: string;
  tags: string[];
  badge: string;
  note: string;
}

export interface IComicGroup {
  id: string;
  title: string;
  subtitle: string;
  sources: IComicSource[];
}

export const COMIC_GROUPS: IComicGroup[] = [
  {
    id: 'cn',
    title: '国内正版 · 免费区',
    subtitle: '可直接访问，按平台免费规则阅读；最新话多数需会员或付费',
    sources: [
      {
        id: 'bilibili',
        name: '哔哩哔哩漫画',
        desc: '国内头部正版漫画平台，国漫、日漫都有大量免费章节与每日签到福利。',
        url: 'https://manga.bilibili.com/',
        tags: ['国漫', '日漫', '免费章节'],
        badge: '推荐',
        note: '部分话次需大会员或付费，以作品页标识为准',
      },
      {
        id: 'qq',
        name: '腾讯动漫',
        desc: '腾讯官方漫画平台，热门国漫连载与经典作品齐全，设免费专区。',
        url: 'https://ac.qq.com/',
        tags: ['国漫', '连载', '免费专区'],
        badge: '免费专区',
        note: '免费区作品和话次会调整，进站后筛选「免费」',
      },
      {
        id: 'kuaikan',
        name: '快看漫画',
        desc: '以原创条漫见长，大量作品可免费阅读，适合通勤碎片时间。',
        url: 'https://www.kuaikanmanhua.com/',
        tags: ['条漫', '原创', '免费'],
        badge: '条漫',
        note: '条漫竖屏阅读，手机端体验更佳',
      },
      {
        id: 'manman',
        name: '漫漫漫画',
        desc: '正版原创平台，以小众条漫、绘本为主，免费原创内容多。',
        url: 'https://www.manmanapp.com/',
        tags: ['原创', '绘本', '小众'],
        badge: '原创',
        note: '注意认准官方域名，避开同名山寨站',
      },
      {
        id: 'iqiyi',
        name: '爱奇艺叭嗒漫画',
        desc: '动漫一体平台，漫画有免费章节；FUN 会员每日可领免费章节卡。',
        url: 'https://www.iqiyi.com/',
        tags: ['动漫', '免费章节'],
        badge: '动漫IP',
        note: 'FUN 会员与爱奇艺 VIP 不是同一权益',
      },
    ],
  },
  {
    id: 'global',
    title: '海外正版 · 多语言',
    subtitle: '出版社官方运营，免费章节有地区与语言限制，国内访问可能不稳定',
    sources: [
      {
        id: 'mangaplus',
        name: 'MANGA Plus by SHUEISHA',
        desc: '集英社官方平台，《海贼王》《咒术回战》等 Jump 系与日本同步更新，前 3 话与最新 3 话免费。',
        url: 'https://mangaplus.shueisha.co.jp/',
        tags: ['日漫', '官方', '同步更新'],
        badge: '官方',
        note: '主要为英文，中国大陆地区不在服务范围内',
      },
      {
        id: 'manga-million',
        name: 'MANGA MILLION',
        desc: '集英社百年纪念免费漫画网，约 400 部作品、上百种语言，其中 87 部有繁体中文，免注册。',
        url: 'https://mangamillion.shueisha.co.jp/',
        tags: ['日漫', '繁中', '免注册'],
        badge: '繁中',
        note: '周年企划，作品分批上线，有结束日期',
      },
      {
        id: 'webtoon',
        name: 'WEBTOON',
        desc: 'NAVER 国际版条漫平台，原创条漫数量巨大，含繁体中文界面。',
        url: 'https://www.webtoons.com/zh-hant',
        tags: ['条漫', '原创', '繁中'],
        badge: '条漫',
        note: '正式连载作品按更新周期免费，部分需广告解锁',
      },
      {
        id: 'viz',
        name: 'VIZ Manga',
        desc: '美国老牌正版发行商，日漫英文正版授权丰富，每部前几章免费试读。',
        url: 'https://www.viz.com/read',
        tags: ['日漫', '英文', '试读'],
        badge: '英文',
        note: '需要英文阅读能力，部分内容有地区限制',
      },
    ],
  },
  {
    id: 'classic',
    title: '经典名著 · 图像版',
    subtitle: '配合站内公版读物，用公开渠道看名著的图像改编',
    sources: [
      {
        id: 'ndl',
        name: '中国国家图书馆·数字图书馆',
        desc: '持读者卡可在线阅读古籍影印本、连环画等公开数字资源。',
        url: 'https://www.nlc.cn/',
        tags: ['古籍', '连环画', '公版'],
        badge: '公版',
        note: '需办理读者卡，资源按馆方开放范围',
      },
      {
        id: 'zhonghua',
        name: '中华数字书苑',
        desc: '覆盖连环画、绘本与经典名著图像版，部分资源免费开放。',
        url: 'https://www.apabi.cn/',
        tags: ['连环画', '名著'],
        badge: '图像版',
        note: '免费资源范围以平台实时页面为准',
      },
    ],
  },
];

export const COMIC_SOURCES: IComicSource[] = COMIC_GROUPS.flatMap((g) => g.sources);
