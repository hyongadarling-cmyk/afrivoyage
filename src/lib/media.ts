const px = (id: number, w = 1200, h = 800) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`;

export const MEDIA = {
  heroBus: px(37102472, 1600, 1000),
  vipBus: px(29586609, 1200, 800),
  driver: px(18889487, 600, 600),
  driverHighway: px(34612274, 1200, 800),
  ruralBus: px(5043918, 1200, 800),
  mobilePay: px(6969616, 900, 1200),
  roadHills: px(5305130, 1400, 900),
} as const;

export const CITY_IMAGES: Record<string, string> = {
  Douala: px(16883960, 900, 1200),
  Yaoundé: px(17290985, 900, 1200),
  Bafoussam: px(16083438, 900, 1200),
  Kribi: px(723534, 900, 1200),
  Buéa: px(5305130, 900, 1200),
  Bamenda: px(30255159, 900, 1200),
  Limbé: px(12446345, 900, 1200),
  Dschang: px(24377028, 900, 1200),
  Garoua: px(6007610, 900, 1200),
  Bertoua: px(30255159, 900, 1200),
  Ebolowa: px(16083438, 900, 1200),
  Maroua: px(5043918, 900, 1200),
};

export function cityImage(name: string): string {
  return CITY_IMAGES[name] ?? MEDIA.roadHills;
}
