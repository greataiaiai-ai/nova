export interface GiftItem {
  id: string;
  name: string;
  description: string;
  price: 5 | 10 | 20 | 50 | 100;
  rarity: 'common' | 'rare' | 'epic' | 'mythic' | 'legendary';
  accentFrom: string;
  accentTo: string;
}

export interface ProfileBackgroundItem {
  id: string;
  name: string;
  description: string;
  price: number;
  animated: boolean;
  category: 'classic' | 'nature' | 'neon' | 'space';
}

export interface TextSkinItem {
  id: string;
  name: string;
  description: string;
  price: number;
  animated: boolean;
  gradient: string;
  glowColor: string;
  badgeIcon: 'none' | 'leaf' | 'sparkles' | 'flame' | 'snowflake' | 'crown' | 'zap' | 'prism';
}

export const GIFTS_CATALOG: GiftItem[] = [
  {
    id: 'crystal_spark',
    name: 'Искра Космоса',
    description: 'Малый сияющий кристалл внимания и тёплого привета.',
    price: 5,
    rarity: 'common',
    accentFrom: '#9147FF',
    accentTo: '#C084FC',
  },
  {
    id: 'neon_heart',
    name: 'Неоновое сердце',
    description: 'Пульсирующий розовый знак симпатии в свете NOVA.',
    price: 5,
    rarity: 'common',
    accentFrom: '#FF55C8',
    accentTo: '#FB7185',
  },
  {
    id: 'nova_vinyl',
    name: 'Космический винил',
    description: 'Звуковая пластинка с вашими лучшими разговорами.',
    price: 10,
    rarity: 'rare',
    accentFrom: '#7C3AED',
    accentTo: '#FF55C8',
  },
  {
    id: 'comet_rose',
    name: 'Звёздная роза',
    description: 'Хрустальный цветок с тёплым лепестковым сиянием.',
    price: 10,
    rarity: 'rare',
    accentFrom: '#EC4899',
    accentTo: '#A855F7',
  },
  {
    id: 'cyber_headphones',
    name: 'Аура-наушники',
    description: 'Коллекционная аудиогарнитура для ночных бесед.',
    price: 20,
    rarity: 'epic',
    accentFrom: '#9147FF',
    accentTo: '#38BDF8',
  },
  {
    id: 'aurora_orb',
    name: 'Сфера Авроры',
    description: 'Заключённое в стекло полярное сияние далеких миров.',
    price: 20,
    rarity: 'epic',
    accentFrom: '#A855F7',
    accentTo: '#FF55C8',
  },
  {
    id: 'nebula_crown',
    name: 'Корона Туманности',
    description: 'Венец из фиолетовой плазмы для особенных людей.',
    price: 50,
    rarity: 'mythic',
    accentFrom: '#9147FF',
    accentTo: '#F472B6',
  },
  {
    id: 'plasma_phoenix',
    name: 'Плазменный Феникс',
    description: 'Редкий дух, зажигающий профиль живыми огнями.',
    price: 50,
    rarity: 'mythic',
    accentFrom: '#FF55C8',
    accentTo: '#F59E0B',
  },
  {
    id: 'supernova_core',
    name: 'Ядро Сверхновой',
    description: 'Легендарный артефакт чистой энергии новой звезды.',
    price: 100,
    rarity: 'legendary',
    accentFrom: '#9147FF',
    accentTo: '#FF55C8',
  },
  {
    id: 'galactic_prism',
    name: 'Галактическая Призма',
    description: 'Высший коллекционный кристалл вселенной NOVA.',
    price: 100,
    rarity: 'legendary',
    accentFrom: '#C026D3',
    accentTo: '#FF55C8',
  },
];

export const BACKGROUNDS_CATALOG: ProfileBackgroundItem[] = [
  {
    id: 'default',
    name: 'Обсидиан',
    description: 'Чистый ночной тон по умолчанию.',
    price: 0,
    animated: false,
    category: 'classic',
  },
  {
    id: 'neon_gradient',
    name: 'Неоновый градиент',
    description: 'Насыщенный переход от фиолетового NOVA к розовому.',
    price: 5,
    animated: false,
    category: 'neon',
  },
  {
    id: 'sakura_sunset',
    name: 'Сакура и закат',
    description: 'Тёплые закатные краски и парящие лепестки сакуры.',
    price: 10,
    animated: true,
    category: 'nature',
  },
  {
    id: 'emerald_forest',
    name: 'Изумрудный лес',
    description: 'Глубокие хвойно-изумрудные оттенки ночной чащи.',
    price: 15,
    animated: false,
    category: 'nature',
  },
  {
    id: 'cosmos',
    name: 'Космос',
    description: 'Глубокое звёздное небо с холодным дальним свечением.',
    price: 15,
    animated: false,
    category: 'space',
  },
  {
    id: 'cyber_wave',
    name: 'Киберволна',
    description: 'Ретровейв-горизонт с неоновой сеткой и свечением.',
    price: 20,
    animated: true,
    category: 'neon',
  },
  {
    id: 'amber_flame',
    name: 'Огненный янтарь',
    description: 'Тёплое золотисто-рубиновое вечернее сияние.',
    price: 25,
    animated: false,
    category: 'classic',
  },
  {
    id: 'purple_mist',
    name: 'Фиолетовый туман',
    description: 'Мягкая многослойная дымка в тонах ночного города.',
    price: 25,
    animated: false,
    category: 'classic',
  },
  {
    id: 'ocean_depth',
    name: 'Морская глубина',
    description: 'Живые океанские волны и бирюзовые блики воды.',
    price: 25,
    animated: true,
    category: 'nature',
  },
  {
    id: 'pink_particles',
    name: 'Розовые частицы',
    description: 'Мерцание парящих розовых и аметистовых искр.',
    price: 30,
    animated: true,
    category: 'neon',
  },
  {
    id: 'galaxy',
    name: 'Галактика',
    description: 'Спиральные рукава звёздной пыли и далёких туманностей.',
    price: 35,
    animated: true,
    category: 'space',
  },
  {
    id: 'aurora_wave',
    name: 'Полярная волна',
    description: 'Анимированные световые ленты над северным горизонтом.',
    price: 50,
    animated: true,
    category: 'nature',
  },
  {
    id: 'crystal_rain',
    name: 'Кристальный дождь',
    description: 'Анимированные капли неонового дождя на тёмном стекле.',
    price: 60,
    animated: true,
    category: 'neon',
  },
];

export const TEXT_SKINS_CATALOG: TextSkinItem[] = [
  {
    id: 'default',
    name: 'Базовый светлый',
    description: 'Стандартное чистое отображение имени и текста.',
    price: 0,
    animated: false,
    gradient: 'linear-gradient(90deg, #FFFFFF 0%, #EDE9FE 100%)',
    glowColor: 'transparent',
    badgeIcon: 'none',
  },
  {
    id: 'botanical',
    name: 'Растительный',
    description: 'Природный изумрудно-лаймовый скин с живым зелёным оттенком.',
    price: 5,
    animated: false,
    gradient: 'linear-gradient(120deg, #86EFAC 0%, #34D399 50%, #10B981 100%)',
    glowColor: 'rgba(52, 211, 153, 0.35)',
    badgeIcon: 'leaf',
  },
  {
    id: 'cosmic_text',
    name: 'Космический',
    description: 'Глубокий звёздный перелив аметиста, индиго и неона.',
    price: 5,
    animated: true,
    gradient: 'linear-gradient(120deg, #C4B5FD 0%, #818CF8 35%, #9147FF 65%, #E879F9 100%)',
    glowColor: 'rgba(145, 71, 255, 0.45)',
    badgeIcon: 'sparkles',
  },
  {
    id: 'neon_nova',
    name: 'Неоновый NOVA',
    description: 'Яркое фирменное сияние от фиолетового к розовому.',
    price: 10,
    animated: true,
    gradient: 'linear-gradient(110deg, #9147FF 0%, #D946EF 50%, #FF55C8 100%)',
    glowColor: 'rgba(255, 85, 200, 0.45)',
    badgeIcon: 'zap',
  },
  {
    id: 'flame_text',
    name: 'Огненный',
    description: 'Раскалённый янтарно-алый перелив с тёплым отблеском.',
    price: 15,
    animated: true,
    gradient: 'linear-gradient(120deg, #FDE047 0%, #FB923C 50%, #F43F5E 100%)',
    glowColor: 'rgba(251, 146, 60, 0.42)',
    badgeIcon: 'flame',
  },
  {
    id: 'frost_text',
    name: 'Ледяной кристалл',
    description: 'Холодное арктическое мерцание и ледяной блеск.',
    price: 15,
    animated: false,
    gradient: 'linear-gradient(120deg, #E0F2FE 0%, #67E8F9 50%, #38BDF8 100%)',
    glowColor: 'rgba(56, 189, 248, 0.4)',
    badgeIcon: 'snowflake',
  },
  {
    id: 'gold_luxe',
    name: 'Золотой',
    description: 'Благородный металлический блеск шампань и золота.',
    price: 20,
    animated: true,
    gradient: 'linear-gradient(115deg, #FEF08A 0%, #FACC15 45%, #F59E0B 80%, #FEF08A 100%)',
    glowColor: 'rgba(250, 204, 21, 0.4)',
    badgeIcon: 'crown',
  },
  {
    id: 'prism_holo',
    name: 'Голограмма',
    description: 'Переливающийся многоцветный призматический скин.',
    price: 30,
    animated: true,
    gradient: 'linear-gradient(90deg, #FF55C8, #9147FF, #38BDF8, #34D399, #FACC15, #FF55C8)',
    glowColor: 'rgba(192, 132, 252, 0.48)',
    badgeIcon: 'prism',
  },
];

export const WELCOME_BONUS_CRYSTALS = 5;
export const SECONDS_PER_CRYSTAL_MILESTONE = 36000; // 10 hours
export const CRYSTALS_PER_MILESTONE = 10;
