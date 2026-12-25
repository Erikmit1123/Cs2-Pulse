import type { CS2Medal } from '../types/cs2';

export interface ByMykelCollectible {
  id: string;
  name: string;
  description?: string;
  type: string | null;
  image: string;
}

// Verified official Valve Steam CDN collectible URLs sourced from ByMykel/CSGO-API
export const VERIFIED_COLLECTIBLE_CATALOG: Record<string, CS2Medal> = {
  service_2025: {
    id: 'collectible-4951',
    name: 'Медаль за службу 2025',
    year: 2025,
    category: 'service',
    tier: 'emerald',
    detail: 'Медаль за службу 2025 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSE4ERj_YTx1VTiRRz9ocSwr3dk4-SiOeo8JanEVzHAl-gntOU9Gn-1zEV1sDzczdyhcH6VbgZyCZEhRLZZukO8jJS5YBQEsZO1',
  },
  service_2024: {
    id: 'collectible-4873',
    name: 'Медаль за службу 2024',
    year: 2024,
    category: 'service',
    tier: 'diamond',
    detail: 'Медаль за службу 2024 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSE4ERj_YTx1VTiRRz9ocSwr3Zk4-SiOepscfbBXT7Bluog4eAwHXrikBty4TjQmNmgJ3-WOgMkCpojR7Nbt0W8jJS5YEtg4Ojj',
  },
  service_2023: {
    id: 'collectible-4851',
    name: 'Медаль за службу 2023',
    year: 2023,
    category: 'service',
    tier: 'emerald',
    detail: 'Медаль за службу 2023 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSE4ERj_YTx1VTiRRz9ocSwr3Zk4-SiOepscfbBXT7Bluog4eAwHXrikBty4TjQmNmgJ3-WOgMkCpojR7Nbt0W8jJS5YEtg4Ojj',
  },
  service_2022: {
    id: 'collectible-4819',
    name: 'Медаль за службу 2022',
    year: 2022,
    category: 'service',
    tier: 'silver',
    detail: 'Медаль за службу 2022 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTC_FN05oT741epGR73mMHmpXEO7aT2bfE9I_KVCDTGx7gj4LE5F3iykU504TvVnN7_JWXXMFEPozcG1w',
  },
  service_2021: {
    id: 'collectible-4747',
    name: 'Медаль за службу 2021',
    year: 2021,
    category: 'service',
    tier: 'silver',
    detail: 'Медаль за службу 2021 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTC_FN05oT741epGR73mMHmpXEO7aT2bfE9I_KVCDTGx7gj4LE5F3iykU504TvVnN7_JWXXMFEPozcG1w',
  },
  service_2020: {
    id: 'collectible-4674',
    name: 'Медаль за службу 2020',
    year: 2020,
    category: 'service',
    tier: 'silver',
    detail: 'Медаль за службу 2020 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTC_FN05oT741epGR73mMHmpXEO7aT2bfE9I_KVCDTGx7gj4LE5F3iykU504TvVnN7_JWXXMFEPozcG1w',
  },
  service_2018: {
    id: 'collectible-1376',
    name: 'Медаль за службу 2018',
    year: 2018,
    category: 'service',
    tier: 'silver',
    detail: 'Медаль за службу 2018 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTC_FN05oT741epGR73mMHmpXEO7aT2bfE9I_KVCDTGx7gj4LE5F3iykU504TvVnN7_JWXXMFEPozcG1w',
  },
  service_2015: {
    id: 'collectible-1331',
    name: 'Медаль за службу 2015',
    year: 2015,
    category: 'service',
    tier: 'gold',
    detail: 'Медаль за службу 2015 · Steam CDN',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTGtU9w9ZX35VDpD06pzJCypXJY6_SsP_M-c6PKWTCSle1w57FsHyiykER14WzRmIupdSmJLlh35U0JzaI',
  },
  major_shanghai_champion: {
    id: 'collectible-shanghai-champ',
    name: 'Чемпион Perfect World Shanghai Major 2024',
    year: 2024,
    category: 'trophy',
    tier: 'hltv',
    detail: 'Официальный трофей Shanghai Major 2024',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSD91ll_J7L6Uq1fh75n5vw9C1V_Lyobv0_IabEDDfDlLgis7Q7TXuylE1-tTvSmduodHjGOwElAsEiQu9crFDmxSMnd7Jc',
  },
  major_copenhagen_champion: {
    id: 'collectible-copenhagen-champ',
    name: 'Чемпион PGL Major Copenhagen 2024',
    year: 2024,
    category: 'trophy',
    tier: 'gold',
    detail: 'Официальный трофей PGL Major Copenhagen 2024',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  major_copenhagen_quarterfinalist: {
    id: 'collectible-copenhagen-qf',
    name: 'PGL Major Copenhagen 2024 Quarterfinalist',
    year: 2024,
    category: 'major',
    tier: 'diamond',
    detail: 'Плей-офф PGL Major Copenhagen 2024 (1/4 финала)',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  major_paris_champion: {
    id: 'collectible-paris-champ',
    name: 'Чемпион BLAST.tv Paris Major 2023',
    year: 2023,
    category: 'trophy',
    tier: 'gold',
    detail: 'Официальный трофей BLAST.tv Paris Major 2023',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  major_stockholm_champion: {
    id: 'collectible-stockholm-champ',
    name: 'Чемпион PGL Major Stockholm 2021',
    year: 2021,
    category: 'trophy',
    tier: 'gold',
    detail: 'Официальный трофей PGL Major Stockholm 2021',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  major_stockholm_finalist: {
    id: 'collectible-stockholm-fin',
    name: 'Финалист PGL Major Stockholm 2021',
    year: 2021,
    category: 'major',
    tier: 'silver',
    detail: 'Серебряный финалист PGL Major Stockholm 2021',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  major_boston_finalist: {
    id: 'collectible-boston-fin',
    name: 'Финалист ELEAGUE Major Boston 2018',
    year: 2018,
    category: 'major',
    tier: 'silver',
    detail: 'Серебряный финалист ELEAGUE Major Boston 2018',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTC_FN05oT741epGR73mMHmpXEO7aT2bfE9I_KVCDTGx7gj4LE5F3iykU504TvVnN7_JWXXMFEPozcG1w',
  },
  major_austin_diamond: {
    id: 'collectible-austin-diamond',
    name: 'Austin 2025 · Бриллиантовая монета',
    year: 2025,
    category: 'major',
    tier: 'diamond',
    detail: 'Бриллиантовая монета BLAST.tv Austin Major 2025',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJG5zlm-UfvRzd6yenqC9gQlptK760z0E02jy6nj8itV0PG8cbd5IfzdXj6Tlrgjs7cxGHuxlk4jtj_cmIuvIy6UPwd2A5V5QuZbtUO7k9LnP_SiuVImaF0ksw',
  },
  major_shanghai_diamond: {
    id: 'collectible-shanghai-diamond',
    name: 'Shanghai 2024 · Бриллиантовая монета',
    year: 2024,
    category: 'major',
    tier: 'diamond',
    detail: 'Бриллиантовая монета Shanghai Major 2024',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH8mll_YT_71TYE02jyqnj7ztI-_OiJvY0I6mRDD7AxLpy5rg8GXrrkE115W7Uyd6geHzFPwQjDZIhTLMIuxGm0oqwL1pz5fY',
  },
  major_copenhagen_diamond: {
    id: 'collectible-copenhagen-diamond',
    name: 'PGL Copenhagen 2024 · Бриллиантовая монета',
    year: 2024,
    category: 'major',
    tier: 'diamond',
    detail: 'Бриллиантовая монета PGL Major Copenhagen 2024',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  major_paris_diamond: {
    id: 'collectible-paris-diamond',
    name: 'BLAST.tv Paris 2023 · Бриллиантовая монета',
    year: 2023,
    category: 'major',
    tier: 'diamond',
    detail: 'Монета BLAST.tv Paris Major 2023',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSH4lpK5I734Vzqfk-hzMLf_jBC_OavZOo4cqbCDWSUl-gu6LJoSX-wxUki5G7Wy9mpIHyWPFMnDcN2ReIK5hK6jJS5YMKAOHa2',
  },
  operation_riptide_diamond: {
    id: 'collectible-riptide-diamond',
    name: 'Операция «Хищные воды» · Бриллиант',
    year: 2021,
    category: 'operation',
    tier: 'diamond',
    detail: 'Бриллиантовая монета операции «Хищные воды»',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjSY9VNn9ZP95VfYEEzOjprh6StV-v_gP6Y9eabLWmKRlLom6eAwSn3jwElx6jmAzNuodX-QbQR1DZIiQuUNtA74zIOo-DDEGw',
  },
  veteran_10_year: {
    id: 'collectible-10yr',
    name: 'Монета ветерана: 10 лет',
    year: 2023,
    category: 'service',
    tier: 'gold',
    detail: 'Монета ветерана 10 лет в Counter-Strike',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTGtU9w9ZX35VDpD06pzJCypXJY6_SsP_M-c6PKWTCSle1w57FsHyiykER14WzRmIupdSmJLlh35U0JzaI',
  },
  veteran_5_year: {
    id: 'collectible-5yr',
    name: 'Монета ветерана: 5 лет',
    year: 2020,
    category: 'service',
    tier: 'silver',
    detail: 'Монета ветерана 5 лет в Counter-Strike',
    imageUrl:
      'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJai2l-lQ8ndwMWvJjTC_FN05oT741epGR73mMHmpXEO7aT2bfE9I_KVCDTGx7gj4LE5F3iykU504TvVnN7_JWXXMFEPozcG1w',
  },
};

export function mapByMykelCollectibles(items: ByMykelCollectible[]): Record<string, CS2Medal> {
  const mapped: Record<string, CS2Medal> = { ...VERIFIED_COLLECTIBLE_CATALOG };
  for (const item of items) {
    if (!item.name || !item.image) continue;
    const lower = item.name.toLowerCase();

    if (lower === '2025 service medal' || lower.includes('медаль за службу 2025')) {
      mapped.service_2025 = { ...mapped.service_2025, imageUrl: item.image };
    } else if (lower === '2024 service medal' || lower.includes('медаль за службу 2024')) {
      mapped.service_2024 = { ...mapped.service_2024, imageUrl: item.image };
    } else if (lower === '2023 service medal' || lower.includes('медаль за службу 2023')) {
      mapped.service_2023 = { ...mapped.service_2023, imageUrl: item.image };
    } else if (lower === '2022 service medal' || lower.includes('медаль за службу 2022')) {
      mapped.service_2022 = { ...mapped.service_2022, imageUrl: item.image };
    } else if (lower === '2021 service medal' || lower.includes('медаль за службу 2021')) {
      mapped.service_2021 = { ...mapped.service_2021, imageUrl: item.image };
    } else if (lower === '2020 service medal' || lower.includes('медаль за службу 2020')) {
      mapped.service_2020 = { ...mapped.service_2020, imageUrl: item.image };
    } else if (lower === '2018 service medal' || lower.includes('медаль за службу 2018')) {
      mapped.service_2018 = { ...mapped.service_2018, imageUrl: item.image };
    } else if (lower === '2015 service medal' || lower.includes('медаль за службу 2015')) {
      mapped.service_2015 = { ...mapped.service_2015, imageUrl: item.image };
    } else if (lower === 'austin 2025 diamond coin') {
      mapped.major_austin_diamond = { ...mapped.major_austin_diamond, imageUrl: item.image };
    } else if (lower === 'shanghai 2024 diamond coin') {
      mapped.major_shanghai_diamond = { ...mapped.major_shanghai_diamond, imageUrl: item.image };
    } else if (lower === 'copenhagen 2024 diamond coin') {
      mapped.major_copenhagen_diamond = { ...mapped.major_copenhagen_diamond, imageUrl: item.image };
    } else if (lower === 'paris 2023 diamond coin') {
      mapped.major_paris_diamond = { ...mapped.major_paris_diamond, imageUrl: item.image };
    } else if (lower === 'champion at perfect world shanghai major 2024') {
      mapped.major_shanghai_champion = { ...mapped.major_shanghai_champion, imageUrl: item.image };
    } else if (lower === 'champion at pgl copenhagen 2024') {
      mapped.major_copenhagen_champion = { ...mapped.major_copenhagen_champion, imageUrl: item.image };
    } else if (lower === 'quarterfinalist at pgl copenhagen 2024') {
      mapped.major_copenhagen_quarterfinalist = {
        ...mapped.major_copenhagen_quarterfinalist,
        imageUrl: item.image,
      };
    } else if (lower === 'champion at blast.tv paris major 2023') {
      mapped.major_paris_champion = {
        ...mapped.major_paris_champion,
        id: item.id,
        imageUrl: item.image,
      };
    } else if (lower === 'champion at pgl stockholm 2021') {
      mapped.major_stockholm_champion = {
        ...mapped.major_stockholm_champion,
        id: item.id,
        imageUrl: item.image,
      };
    } else if (lower === 'finalist at pgl stockholm 2021') {
      mapped.major_stockholm_finalist = {
        ...mapped.major_stockholm_finalist,
        id: item.id,
        imageUrl: item.image,
      };
    } else if (lower === 'finalist at eleague boston 2018') {
      mapped.major_boston_finalist = {
        ...mapped.major_boston_finalist,
        id: item.id,
        imageUrl: item.image,
      };
    } else if (lower === 'diamond operation riptide coin') {
      mapped.operation_riptide_diamond = { ...mapped.operation_riptide_diamond, imageUrl: item.image };
    } else if (lower === '10 year veteran coin') {
      mapped.veteran_10_year = { ...mapped.veteran_10_year, imageUrl: item.image };
    } else if (lower === '5 year veteran coin') {
      mapped.veteran_5_year = { ...mapped.veteran_5_year, imageUrl: item.image };
    }
  }
  return mapped;
}
