const px = (id: number, w = 1200, h = 800) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`;

export const MEDIA = {
  heroBus: px(37102472, 1600, 1000),
  vipBus: px(29586609, 900, 600),
  driver: px(18889487, 480, 480),
  driverHighway: px(34612274, 900, 600),
  ruralBus: px(5043918, 900, 600),
  mobilePay: px(6969616, 600, 800),
  roadHills: px(5305130, 1000, 640),
} as const;

export const CITY_IMAGES: Record<string, string> = {
  Douala: px(16883960, 600, 800),
  Yaoundé: px(17290985, 600, 800),
  Bafoussam: px(16083438, 600, 800),
  Kribi: px(723534, 600, 800),
  Buéa: px(5305130, 600, 800),
  Bamenda: px(30255159, 600, 800),
  Limbé: px(12446345, 600, 800),
  Dschang: px(24377028, 600, 800),
  Garoua: px(6007610, 600, 800),
  Bertoua: px(30255159, 600, 800),
  Ebolowa: px(16083438, 600, 800),
  Maroua: px(5043918, 600, 800),
};

export function cityImage(name: string): string {
  return CITY_IMAGES[name] ?? MEDIA.roadHills;
}
