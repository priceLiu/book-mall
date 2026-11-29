/** 海报设计 · 「筛选」弹窗分类与画布尺寸（对齐美图设计室） */
export type ImageEditorPosterFilterCategoryId =
  | "ecom"
  | "social"
  | "wechat"
  | "oa"
  | "office"
  | "lifestyle";

export type ImageEditorPosterCanvasPreset = {
  id: string;
  label: string;
  width: number;
  height: number;
};

export type ImageEditorPosterFilterCategory = {
  id: ImageEditorPosterFilterCategoryId;
  label: string;
  items: ImageEditorPosterCanvasPreset[];
};

function item(id: string, label: string, width: number, height: number): ImageEditorPosterCanvasPreset {
  return { id, label, width, height };
}

export const IMAGE_EDITOR_POSTER_FILTER_CATEGORIES: ImageEditorPosterFilterCategory[] = [
  {
    id: "ecom",
    label: "电商",
    items: [
      item("ecom-main-11", "电商主图 (1:1)", 800, 800),
      item("ecom-main-34", "电商主图 (3:4)", 750, 1000),
      item("ecom-detail", "商品详情页", 750, 35000),
      item("ecom-live", "直播间素材", 1242, 2690),
      item("ecom-poster-v", "电商竖版海报", 1200, 1920),
      item("ecom-poster-h", "电商横版海报", 1200, 675),
      item("ecom-main-icon", "主图图标", 800, 800),
      item("ecom-cb-main", "跨境电商主图", 800, 800),
      item("ecom-cb-poster-v", "跨境电商竖版海报", 1080, 1920),
      item("ecom-cb-poster-h", "跨境电商横版海报", 1200, 628),
      item("ecom-logo", "LOGO", 1242, 1242),
      item("ecom-list", "商品列表", 1200, 600),
      item("ecom-seed", "种草主图", 1242, 1656),
      item("ecom-coupon", "优惠券", 1200, 675),
      item("ecom-after-sale", "售后卡", 750, 960),
      item("ecom-popup", "弹窗广告", 1080, 1920),
      item("ecom-capsule", "胶囊banner", 750, 280),
      item("ecom-shop-home", "手机端店铺首页装修", 1200, 950),
      item("ecom-sign", "店招", 1920, 150),
    ],
  },
  {
    id: "social",
    label: "社交媒体",
    items: [
      item("social-douyin", "抖音图文带货", 1242, 1656),
      item("social-xhs-cover", "小红书风格封面", 1242, 1656),
      item("social-xhs-inner", "小红书风格内页", 1242, 1656),
      item("social-xhs-bg", "小红书风格主页背景", 1125, 633),
      item("social-video-v", "竖版视频封面", 1242, 1656),
      item("social-video-h", "横版视频封面", 1242, 699),
      item("social-douyin-live", "抖音直播间背景", 1125, 633),
      item("social-weibo", "微博封面", 980, 300),
    ],
  },
  {
    id: "wechat",
    label: "微信营销",
    items: [
      item("wx-full", "手机全屏海报", 1242, 2688),
      item("wx-mobile", "手机海报", 1242, 2208),
      item("wx-square", "方形海报", 800, 800),
      item("wx-h", "横版海报", 900, 500),
      item("wx-long", "长图海报", 800, 2000),
      item("wx-logo", "LOGO", 1242, 1242),
      item("wx-moments-bg", "朋友圈背景", 800, 800),
      item("wx-base", "底图素材", 1242, 2208),
    ],
  },
  {
    id: "oa",
    label: "公众号",
    items: [
      item("oa-cover", "公众号首图", 900, 383),
      item("oa-sub", "公众号次图", 800, 800),
      item("oa-title", "文章标题", 1000, 756),
      item("oa-inner", "内页海报", 1242, 2208),
      item("oa-qr", "公众号二维码", 900, 500),
      item("oa-author", "作者名片", 900, 500),
      item("oa-article", "图文模板", 1242, 2208),
      item("oa-collage", "拼图模板", 1224, 1656),
      item("oa-link", "超链接配图", 600, 200),
    ],
  },
  {
    id: "office",
    label: "行政办公/教育",
    items: [
      item("office-recruit", "招聘海报", 1242, 2208),
      item("office-full", "手机全屏海报", 1242, 2688),
      item("office-mobile", "手机海报", 1242, 2208),
      item("office-h", "横版海报", 2484, 1242),
      item("office-long", "长图海报", 800, 2000),
      item("office-resume", "简历简介", 1242, 2208),
      item("office-badge-logo", "徽章LOGO", 1242, 1242),
      item("office-badge", "工牌工作证", 709, 1087),
      item("office-award", "奖状证书", 3437, 2550),
      item("office-hand", "手抄报", 3437, 2551),
      item("office-name", "姓名牌", 2480, 1417),
      item("office-checkin", "打卡计划表", 2480, 3508),
      item("office-journal", "手帐笔记本", 2480, 3508),
      item("office-card", "名片", 94, 58),
    ],
  },
  {
    id: "lifestyle",
    label: "生活娱乐",
    items: [
      item("life-full", "手机全屏海报", 1242, 2688),
      item("life-mobile", "手机海报", 1242, 2208),
      item("life-avatar", "头像", 1242, 1242),
      item("life-wall-mobile", "手机壁纸", 1242, 2688),
      item("life-collage", "拼图晒照", 1242, 2208),
      item("life-bg", "背景素材", 1667, 2500),
      item("life-chat-bg", "聊天背景", 1242, 2208),
      item("life-h", "横版海报", 1920, 1080),
      item("life-wall-pc", "电脑壁纸", 1920, 1080),
    ],
  },
];

export function imageEditorPosterPresetById(id: string): ImageEditorPosterCanvasPreset | undefined {
  for (const group of IMAGE_EDITOR_POSTER_FILTER_CATEGORIES) {
    const hit = group.items.find((item) => item.id === id);
    if (hit) return hit;
  }
  return undefined;
}

export function imageEditorPosterCategoryIdForPreset(
  presetId: string,
): ImageEditorPosterFilterCategoryId | undefined {
  for (const group of IMAGE_EDITOR_POSTER_FILTER_CATEGORIES) {
    if (group.items.some((item) => item.id === presetId)) return group.id;
  }
  return undefined;
}

export const IMAGE_EDITOR_POSTER_FILTER_STORAGE_KEY = "ecom-image-editor-poster-filter";