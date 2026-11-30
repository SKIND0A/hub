import type { IconType, MediaCategory, PosterTheme } from '../../domain/entities.js';
import { SEED_MOVIES } from './seedMovies.js';

export interface SeedUser {
  id: string;
  username: string;
  displayName: string;
  iconType: IconType;
  accentColor: string;
}

export interface SeedUserStatus {
  score: number | null;
  comment?: string;
}

export interface SeedMediaItem {
  id: string;
  category: MediaCategory;
  title: string;
  originalTitle?: string | null;
  releaseYear?: number | null;
  genres: string;
  externalId?: string | null;
  externalUrl?: string | null;
  posterUrl?: string | null;
  posterTheme: PosterTheme;
  statuses?: Partial<Record<'usr_serega' | 'usr_vova' | 'usr_dan' | 'usr_danya', SeedUserStatus>>;
}

export const SEED_USERS: SeedUser[] = [
  {
    id: 'usr_serega',
    username: 'serega',
    displayName: 'Сережа',
    iconType: 'green_check_box',
    accentColor: '#22C55E',
  },
  {
    id: 'usr_vova',
    username: 'vova',
    displayName: 'Вова',
    iconType: 'blue_check_box',
    accentColor: '#3B82F6',
  },
  {
    id: 'usr_dan',
    username: 'dan',
    displayName: 'Дан',
    iconType: 'green_check',
    accentColor: '#10B981',
  },
  {
    id: 'usr_danya',
    username: 'danya',
    displayName: 'Даня',
    iconType: 'green_star',
    accentColor: '#4ADE80',
  },
];

export const SEED_SERIES: SeedMediaItem[] = [
  {
    "id": "ser_001",
    "category": "SERIES",
    "title": "Игра престолов",
    "originalTitle": "Game of Thrones",
    "releaseYear": 2011,
    "genres": "Боевик, Драма, Приключения",
    "externalId": "464963",
    "externalUrl": "https://www.kinopoisk.ru/series/464963/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_464963.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_002",
    "category": "SERIES",
    "title": "Чёрная весна",
    "originalTitle": "Chyornaya vesna",
    "releaseYear": 2022,
    "genres": "Драма",
    "externalId": "4771892",
    "externalUrl": "https://www.kinopoisk.ru/series/4771892/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4771892.jpg",
    "posterTheme": "ocean"
  },
  {
    "id": "ser_003",
    "category": "SERIES",
    "title": "Во все тяжкие",
    "originalTitle": "Breaking Bad",
    "releaseYear": 2008,
    "genres": "Драма, Вестерн, Комедия",
    "externalId": "404900",
    "externalUrl": "https://www.kinopoisk.ru/series/404900/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_404900.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_dan": {
        "score": 10
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_004",
    "category": "SERIES",
    "title": "Одни из нас",
    "originalTitle": "The Last of Us",
    "releaseYear": 2023,
    "genres": "Драма, Триллер",
    "externalId": "839458",
    "externalUrl": "https://www.kinopoisk.ru/series/839458/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_839458.jpg",
    "posterTheme": "noir"
  },
  {
    "id": "ser_005",
    "category": "SERIES",
    "title": "Ходячие мертвецы",
    "originalTitle": "Fear the Walking Dead",
    "releaseYear": 2010,
    "genres": "Драма, Ужасы",
    "externalId": "846892",
    "externalUrl": "https://www.kinopoisk.ru/series/846892/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_846892.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_dan": {
        "score": 9
      },
      "usr_danya": {
        "score": 9,
        "comment": "8 сезонов"
      }
    }
  },
  {
    "id": "ser_006",
    "category": "SERIES",
    "title": "Острые козырьки",
    "originalTitle": "Peaky Blinders: The Immortal Man",
    "releaseYear": 2026,
    "genres": "Драма, Криминал",
    "externalId": "5461947",
    "externalUrl": "https://www.kinopoisk.ru/series/5461947/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5461947.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_007",
    "category": "SERIES",
    "title": "Очень странные дела",
    "originalTitle": "Stranger Things",
    "releaseYear": 2016,
    "genres": "Драма, Фантастика, История",
    "externalId": "915196",
    "externalUrl": "https://www.kinopoisk.ru/series/915196/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_915196.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_dan": {
        "score": 10
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_008",
    "category": "SERIES",
    "title": "Бумажный дом",
    "originalTitle": "Paperhouse",
    "releaseYear": 1988,
    "genres": "Драма, Фэнтези",
    "externalId": "25162",
    "externalUrl": "https://www.kinopoisk.ru/series/25162/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_25162.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_dan": {
        "score": 10
      },
      "usr_danya": {
        "score": 9,
        "comment": "2 сезона"
      }
    }
  },
  {
    "id": "ser_009",
    "category": "SERIES",
    "title": "Прослушка",
    "originalTitle": "The Wire",
    "releaseYear": 2002,
    "genres": "Драма, Криминал",
    "externalId": "402955",
    "externalUrl": "https://www.kinopoisk.ru/series/402955/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_402955.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_010",
    "category": "SERIES",
    "title": "Бесстыжие",
    "originalTitle": "Shameless",
    "releaseYear": 2011,
    "genres": "Комедия",
    "externalId": "571335",
    "externalUrl": "https://www.kinopoisk.ru/series/571335/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_571335.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_dan": {
        "score": 11
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ser_011",
    "category": "SERIES",
    "title": "Викинги",
    "originalTitle": "Northmen: A Viking Saga",
    "releaseYear": 2014,
    "genres": "Боевик",
    "externalId": "673716",
    "externalUrl": "https://www.kinopoisk.ru/series/673716/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_673716.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_dan": {
        "score": 10
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_012",
    "category": "SERIES",
    "title": "Мистер Робот",
    "originalTitle": "Mr. Robot",
    "releaseYear": 2015,
    "genres": "Триллер, Драма",
    "externalId": "859908",
    "externalUrl": "https://www.kinopoisk.ru/series/859908/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_859908.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ser_013",
    "category": "SERIES",
    "title": "Грань",
    "originalTitle": "Fringe",
    "releaseYear": 2008,
    "genres": "Драма, Триллер, Фантастика",
    "externalId": "412342",
    "externalUrl": "https://www.kinopoisk.ru/series/412342/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_412342.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_014",
    "category": "SERIES",
    "title": "Дедвуд",
    "originalTitle": "Deadwood",
    "releaseYear": 2004,
    "genres": "Драма, Вестерн, Криминал",
    "externalId": "255671",
    "externalUrl": "https://www.kinopoisk.ru/series/255671/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_255671.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_015",
    "category": "SERIES",
    "title": "Кремниевая долина",
    "originalTitle": "Silicon Valley",
    "releaseYear": 2014,
    "genres": "Комедия",
    "externalId": "723959",
    "externalUrl": "https://www.kinopoisk.ru/series/723959/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_723959.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_016",
    "category": "SERIES",
    "title": "Сверхъестественное",
    "originalTitle": "Supernatural",
    "releaseYear": 2005,
    "genres": "Боевик, Драма, Приключения",
    "externalId": "178707",
    "externalUrl": "https://www.kinopoisk.ru/series/178707/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_178707.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_dan": {
        "score": 10
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_017",
    "category": "SERIES",
    "title": "24 часа",
    "originalTitle": "Trapped",
    "releaseYear": 2002,
    "genres": "Драма, Триллер",
    "externalId": "6179",
    "externalUrl": "https://www.kinopoisk.ru/series/6179/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_6179.jpg",
    "posterTheme": "noir"
  },
  {
    "id": "ser_018",
    "category": "SERIES",
    "title": "Кости",
    "originalTitle": "Kosti",
    "releaseYear": 2005,
    "genres": "Драма, Криминал, Ужасы",
    "externalId": "838264",
    "externalUrl": "https://www.kinopoisk.ru/series/838264/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_838264.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_019",
    "category": "SERIES",
    "title": "Флэш",
    "originalTitle": "The Flash",
    "releaseYear": 2015,
    "genres": "Боевик, Драма, Приключения",
    "externalId": "817506",
    "externalUrl": "https://www.kinopoisk.ru/series/817506/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_817506.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_020",
    "category": "SERIES",
    "title": "Гримм",
    "originalTitle": "Grimm",
    "releaseYear": 2011,
    "genres": "Драма, Фэнтези, Криминал",
    "externalId": "582314",
    "externalUrl": "https://www.kinopoisk.ru/series/582314/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_582314.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 11,
        "comment": "13/10 в списке"
      },
      "usr_dan": {
        "score": 11,
        "comment": "13/10 в списке · 4 сезона"
      }
    }
  },
  {
    "id": "ser_021",
    "category": "SERIES",
    "title": "Люцифер",
    "originalTitle": "Lucifer",
    "releaseYear": 2016,
    "genres": "Комедия, Фэнтези, Криминал",
    "externalId": "893621",
    "externalUrl": "https://www.kinopoisk.ru/series/893621/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_893621.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_022",
    "category": "SERIES",
    "title": "Ведьмак",
    "originalTitle": "The Hexer",
    "releaseYear": 2001,
    "genres": "Приключения, Фэнтези",
    "externalId": "63704",
    "externalUrl": "https://www.kinopoisk.ru/series/63704/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_63704.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_023",
    "category": "SERIES",
    "title": "Форс-мажоры",
    "originalTitle": "Suits",
    "releaseYear": 2011,
    "genres": "Драма, Комедия",
    "externalId": "557806",
    "externalUrl": "https://www.kinopoisk.ru/series/557806/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_557806.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_024",
    "category": "SERIES",
    "title": "Фишер",
    "originalTitle": "Fisher",
    "releaseYear": 2023,
    "genres": "Драма, Триллер, Детектив",
    "externalId": "4443734",
    "externalUrl": "https://www.kinopoisk.ru/series/4443734/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4443734.jpg",
    "posterTheme": "noir"
  },
  {
    "id": "ser_025",
    "category": "SERIES",
    "title": "Конец света",
    "originalTitle": "On the Beach",
    "releaseYear": 1959,
    "genres": "Драма, Фантастика",
    "externalId": "8373",
    "externalUrl": "https://www.kinopoisk.ru/series/8373/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_8373.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_026",
    "category": "SERIES",
    "title": "Вампиры средней полосы",
    "originalTitle": "Central Russia's Vampires",
    "releaseYear": 2021,
    "genres": "Комедия, Детектив, Фэнтези",
    "externalId": "1224067",
    "externalUrl": "https://www.kinopoisk.ru/series/1224067/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1224067.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_027",
    "category": "SERIES",
    "title": "Чернобыль: Зона отчуждения",
    "originalTitle": "Chernobyl: Zone of Exclusion",
    "releaseYear": 2014,
    "genres": "История, Фантастика",
    "externalId": "727157",
    "externalUrl": "https://www.kinopoisk.ru/series/727157/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_727157.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_serega": {
        "score": 11
      }
    }
  },
  {
    "id": "ser_028",
    "category": "SERIES",
    "title": "Киберсталкер",
    "originalTitle": "Stalk",
    "releaseYear": 2020,
    "genres": "Драма",
    "externalId": "1254840",
    "externalUrl": "https://www.kinopoisk.ru/series/1254840/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1254840.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_029",
    "category": "SERIES",
    "title": "Кобра Кай",
    "originalTitle": "Cobra Kai",
    "releaseYear": 2018,
    "genres": "Боевик, Комедия",
    "externalId": "1047617",
    "externalUrl": "https://www.kinopoisk.ru/series/1047617/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1047617.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_030",
    "category": "SERIES",
    "title": "Скрежет металла",
    "originalTitle": "Twisted Metal",
    "releaseYear": 2023,
    "genres": "Боевик",
    "externalId": "4397762",
    "externalUrl": "https://www.kinopoisk.ru/series/4397762/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4397762.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_dan": {
        "score": 7
      }
    }
  },
  {
    "id": "ser_031",
    "category": "SERIES",
    "title": "Линия времени",
    "originalTitle": "Dark",
    "releaseYear": null,
    "genres": "Фантастика, Триллер, Драма",
    "externalId": "1032606",
    "externalUrl": "https://www.kinopoisk.ru/series/1032606/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1032606.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_032",
    "category": "SERIES",
    "title": "Ривердейл",
    "originalTitle": "Riverdale",
    "releaseYear": 2017,
    "genres": "Драма",
    "externalId": "962012",
    "externalUrl": "https://www.kinopoisk.ru/series/962012/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_962012.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_dan": {
        "score": 8
      }
    }
  },
  {
    "id": "ser_033",
    "category": "SERIES",
    "title": "Хороший доктор",
    "originalTitle": "A Good Doctor",
    "releaseYear": 2019,
    "genres": "Комедия",
    "externalId": "1312839",
    "externalUrl": "https://www.kinopoisk.ru/series/1312839/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1312839.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_dan": {
        "score": 10
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_034",
    "category": "SERIES",
    "title": "Ход королевы",
    "originalTitle": "The Queen's Gambit",
    "releaseYear": 2020,
    "genres": "Спорт, Драма, История",
    "externalId": "1253633",
    "externalUrl": "https://www.kinopoisk.ru/series/1253633/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1253633.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_035",
    "category": "SERIES",
    "title": "Сотня",
    "originalTitle": "The 100",
    "releaseYear": 2014,
    "genres": "Фантастика",
    "externalId": "733493",
    "externalUrl": "https://www.kinopoisk.ru/series/733493/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_733493.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_036",
    "category": "SERIES",
    "title": "Эйфория",
    "originalTitle": "Euphoria",
    "releaseYear": 2018,
    "genres": "Драма",
    "externalId": "978886",
    "externalUrl": "https://www.kinopoisk.ru/series/978886/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_978886.jpg",
    "posterTheme": "ocean"
  },
  {
    "id": "ser_037",
    "category": "SERIES",
    "title": "Убить Риту",
    "originalTitle": null,
    "releaseYear": 2023,
    "genres": "Боевик, Криминал",
    "externalId": "5065777",
    "externalUrl": "https://www.kinopoisk.ru/series/5065777/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5065777.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_038",
    "category": "SERIES",
    "title": "Настоящая кровь",
    "originalTitle": "True Blood",
    "releaseYear": 2008,
    "genres": "Драма, Ужасы, Фэнтези",
    "externalId": "415001",
    "externalUrl": "https://www.kinopoisk.ru/series/415001/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_415001.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ser_039",
    "category": "SERIES",
    "title": "Долина соблазна",
    "originalTitle": "P-Valley",
    "releaseYear": 2020,
    "genres": "Драма, Криминал",
    "externalId": "1220026",
    "externalUrl": "https://www.kinopoisk.ru/series/1220026/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1220026.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_040",
    "category": "SERIES",
    "title": "Молокососы",
    "originalTitle": "Skins",
    "releaseYear": 2007,
    "genres": "Драма, История",
    "externalId": "324657",
    "externalUrl": "https://www.kinopoisk.ru/series/324657/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_324657.jpg",
    "posterTheme": "ocean"
  },
  {
    "id": "ser_041",
    "category": "SERIES",
    "title": "Элита",
    "originalTitle": "Elite",
    "releaseYear": 2018,
    "genres": "Драма, Триллер",
    "externalId": "1117735",
    "externalUrl": "https://www.kinopoisk.ru/series/1117735/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1117735.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_042",
    "category": "SERIES",
    "title": "Волчонок",
    "originalTitle": "Teen Wolf",
    "releaseYear": 1985,
    "genres": "Комедия, Фэнтези",
    "externalId": "17603",
    "externalUrl": "https://www.kinopoisk.ru/series/17603/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_17603.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_043",
    "category": "SERIES",
    "title": "Теория большого взрыва",
    "originalTitle": "The Big Bang Theory",
    "releaseYear": 2007,
    "genres": "Комедия",
    "externalId": "306084",
    "externalUrl": "https://www.kinopoisk.ru/series/306084/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_306084.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_dan": {
        "score": 11
      }
    }
  },
  {
    "id": "ser_044",
    "category": "SERIES",
    "title": "Новобранец",
    "originalTitle": "The Rookie",
    "releaseYear": 2018,
    "genres": "Драма, Боевик",
    "externalId": "1142153",
    "externalUrl": "https://www.kinopoisk.ru/series/1142153/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1142153.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 11
      }
    }
  },
  {
    "id": "ser_045",
    "category": "SERIES",
    "title": "Дневники вампира",
    "originalTitle": "The Vampire Diaries",
    "releaseYear": 2009,
    "genres": "Драма, Ужасы, Фэнтези",
    "externalId": "453191",
    "externalUrl": "https://www.kinopoisk.ru/series/453191/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_453191.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ser_046",
    "category": "SERIES",
    "title": "Записки юного врача",
    "originalTitle": "A Young Doctor's Notebook",
    "releaseYear": 1991,
    "genres": "Драма",
    "externalId": "255035",
    "externalUrl": "https://www.kinopoisk.ru/series/255035/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_255035.jpg",
    "posterTheme": "ocean"
  },
  {
    "id": "ser_047",
    "category": "SERIES",
    "title": "Аркейн",
    "originalTitle": "Arcane",
    "releaseYear": 2021,
    "genres": "Боевик, Фэнтези, Приключения",
    "externalId": "4445150",
    "externalUrl": "https://www.kinopoisk.ru/series/4445150/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4445150.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_048",
    "category": "SERIES",
    "title": "Побег из тюрьмы",
    "originalTitle": "The Escapist",
    "releaseYear": 2008,
    "genres": "Драма, Криминал",
    "externalId": "279624",
    "externalUrl": "https://www.kinopoisk.ru/series/279624/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_279624.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_049",
    "category": "SERIES",
    "title": "Уэйн",
    "originalTitle": "Wayne",
    "releaseYear": 2019,
    "genres": "Боевик",
    "externalId": "1167154",
    "externalUrl": "https://www.kinopoisk.ru/series/1167154/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1167154.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_dan": {
        "score": 9
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_050",
    "category": "SERIES",
    "title": "Королева Чхорин",
    "originalTitle": "Mr. Queen",
    "releaseYear": 2020,
    "genres": "Комедия, Фэнтези, История",
    "externalId": "1387213",
    "externalUrl": "https://www.kinopoisk.ru/series/1387213/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1387213.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ser_051",
    "category": "SERIES",
    "title": "Охотничьи псы",
    "originalTitle": "Bloodhounds of the North",
    "releaseYear": 1913,
    "genres": "Драма",
    "externalId": "38640",
    "externalUrl": "https://www.kinopoisk.ru/series/38640/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_38640.jpg",
    "posterTheme": "ocean"
  },
  {
    "id": "ser_052",
    "category": "SERIES",
    "title": "Штамм",
    "originalTitle": "The Strain",
    "releaseYear": 2014,
    "genres": "Ужасы",
    "externalId": "737843",
    "externalUrl": "https://www.kinopoisk.ru/series/737843/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_737843.jpg",
    "posterTheme": "emerald"
  },
  {
    "id": "ser_053",
    "category": "SERIES",
    "title": "Однажды в сказке",
    "originalTitle": "Once Upon a Time",
    "releaseYear": 2011,
    "genres": "Драма, Приключения, Фэнтези",
    "externalId": "585595",
    "externalUrl": "https://www.kinopoisk.ru/series/585595/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_585595.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_054",
    "category": "SERIES",
    "title": "Фантом",
    "originalTitle": "The Darkest Hour",
    "releaseYear": 2011,
    "genres": "Боевик, Ужасы, Фантастика",
    "externalId": "394371",
    "externalUrl": "https://www.kinopoisk.ru/series/394371/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_394371.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_dan": {
        "score": 11
      }
    }
  },
  {
    "id": "ser_055",
    "category": "SERIES",
    "title": "Задача трёх тел",
    "originalTitle": "3 Body Problem",
    "releaseYear": 2024,
    "genres": "Драма, Фантастика, Фэнтези",
    "externalId": "4693201",
    "externalUrl": "https://www.kinopoisk.ru/series/4693201/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4693201.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_056",
    "category": "SERIES",
    "title": "Такой близкий предатель",
    "originalTitle": "Doubt",
    "releaseYear": 2024,
    "genres": "Триллер, Криминал",
    "externalId": "6226439",
    "externalUrl": "https://www.kinopoisk.ru/series/6226439/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_6226439.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_057",
    "category": "SERIES",
    "title": "Уэнздей",
    "originalTitle": "Wednesday",
    "releaseYear": 2022,
    "genres": "Комедия, Фэнтези, Триллер",
    "externalId": "4365427",
    "externalUrl": "https://www.kinopoisk.ru/series/4365427/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4365427.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_058",
    "category": "SERIES",
    "title": "Пожарная часть Такомы",
    "originalTitle": "Tacoma FD",
    "releaseYear": 2019,
    "genres": "Комедия",
    "externalId": "1119113",
    "externalUrl": "https://www.kinopoisk.ru/series/1119113/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1119113.jpg",
    "posterTheme": "emerald"
  },
  {
    "id": "ser_059",
    "category": "SERIES",
    "title": "Декстер",
    "originalTitle": "Dexter",
    "releaseYear": 2007,
    "genres": "Триллер, Драма",
    "externalId": "277537",
    "externalUrl": "https://www.kinopoisk.ru/series/277537/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_277537.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_serega": {
        "score": 11,
        "comment": "12/10 в списке"
      },
      "usr_danya": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_060",
    "category": "SERIES",
    "title": "Банши",
    "originalTitle": "Banshee",
    "releaseYear": 2013,
    "genres": "Боевик, Драма",
    "externalId": "696973",
    "externalUrl": "https://www.kinopoisk.ru/series/696973/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_696973.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_061",
    "category": "SERIES",
    "title": "Остаться в живых",
    "originalTitle": "Stay Alive",
    "releaseYear": 2006,
    "genres": "Ужасы",
    "externalId": "102295",
    "externalUrl": "https://www.kinopoisk.ru/series/102295/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_102295.jpg",
    "posterTheme": "emerald"
  },
  {
    "id": "ser_062",
    "category": "SERIES",
    "title": "Настоящий детектив",
    "originalTitle": "True Detective",
    "releaseYear": 2014,
    "genres": "Драма, Криминал",
    "externalId": "681831",
    "externalUrl": "https://www.kinopoisk.ru/series/681831/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_681831.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_dan": {
        "score": 11
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_063",
    "category": "SERIES",
    "title": "Ты",
    "originalTitle": "You",
    "releaseYear": 2018,
    "genres": "Триллер",
    "externalId": "1115630",
    "externalUrl": "https://www.kinopoisk.ru/series/1115630/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1115630.jpg",
    "posterTheme": "noir"
  },
  {
    "id": "ser_064",
    "category": "SERIES",
    "title": "Секретные материалы",
    "originalTitle": "The X-Files",
    "releaseYear": 1998,
    "genres": "Драма, Боевик, Фантастика",
    "externalId": "8179",
    "externalUrl": "https://www.kinopoisk.ru/series/8179/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_8179.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_065",
    "category": "SERIES",
    "title": "Тьма",
    "originalTitle": "The Dark",
    "releaseYear": 2018,
    "genres": "Фантастика, Триллер",
    "externalId": "1046557",
    "externalUrl": "https://www.kinopoisk.ru/series/1046557/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1046557.jpg",
    "posterTheme": "noir"
  },
  {
    "id": "ser_066",
    "category": "SERIES",
    "title": "13 причин почему",
    "originalTitle": "13 Reasons Why",
    "releaseYear": 2017,
    "genres": "Драма, Триллер",
    "externalId": "582358",
    "externalUrl": "https://www.kinopoisk.ru/series/582358/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_582358.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_067",
    "category": "SERIES",
    "title": "Пацаны",
    "originalTitle": "Boys",
    "releaseYear": 1983,
    "genres": "Драма, Криминал",
    "externalId": "42905",
    "externalUrl": "https://www.kinopoisk.ru/series/42905/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_42905.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ser_068",
    "category": "SERIES",
    "title": "Тёмные начала",
    "originalTitle": "His Dark Materials",
    "releaseYear": 2019,
    "genres": "Семейный, Приключения, Фэнтези",
    "externalId": "1159922",
    "externalUrl": "https://www.kinopoisk.ru/series/1159922/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1159922.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ser_069",
    "category": "SERIES",
    "title": "Голяк",
    "originalTitle": "Brassic",
    "releaseYear": 2019,
    "genres": "Комедия",
    "externalId": "1236393",
    "externalUrl": "https://www.kinopoisk.ru/series/1236393/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1236393.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_serega": {
        "score": 11,
        "comment": "12/10 в списке"
      }
    }
  },
  {
    "id": "ser_070",
    "category": "SERIES",
    "title": "Как приручить лису",
    "originalTitle": null,
    "releaseYear": 2025,
    "genres": "Триллер, Детектив",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "emerald"
  },
  {
    "id": "ser_071",
    "category": "SERIES",
    "title": "Джек Ричер",
    "originalTitle": "Reacher",
    "releaseYear": 2022,
    "genres": "Боевик, Криминал, Детектив",
    "externalId": "1209839",
    "externalUrl": "https://www.kinopoisk.ru/series/1209839/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1209839.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_072",
    "category": "SERIES",
    "title": "Извне",
    "originalTitle": "The Beyond",
    "releaseYear": 1981,
    "genres": "Ужасы",
    "externalId": "178578",
    "externalUrl": "https://www.kinopoisk.ru/series/178578/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_178578.jpg",
    "posterTheme": "emerald"
  },
  {
    "id": "ser_073",
    "category": "SERIES",
    "title": "Общество",
    "originalTitle": "Society",
    "releaseYear": 1989,
    "genres": "Ужасы, Комедия",
    "externalId": "35786",
    "externalUrl": "https://www.kinopoisk.ru/series/35786/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_35786.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_dan": {
        "score": 11
      }
    }
  },
  {
    "id": "ser_074",
    "category": "SERIES",
    "title": "Место преступления",
    "originalTitle": "Scene of the Crime",
    "releaseYear": 1986,
    "genres": "Драма",
    "externalId": "21305",
    "externalUrl": "https://www.kinopoisk.ru/series/21305/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_21305.jpg",
    "posterTheme": "ocean"
  },
  {
    "id": "ser_075",
    "category": "SERIES",
    "title": "Клиент всегда мёртв",
    "originalTitle": "Six Feet Under",
    "releaseYear": 2001,
    "genres": "Комедия",
    "externalId": "181807",
    "externalUrl": "https://www.kinopoisk.ru/series/181807/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_181807.jpg",
    "posterTheme": "emerald"
  },
  {
    "id": "ser_076",
    "category": "SERIES",
    "title": "Бухта вдов",
    "originalTitle": "Widow's Bay",
    "releaseYear": null,
    "genres": "Ужасы, Драма, Комедия",
    "externalId": "6555657",
    "externalUrl": "https://www.kinopoisk.ru/series/6555657/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_6555657.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 11
      }
    }
  },
  {
    "id": "ser_077",
    "category": "SERIES",
    "title": "Лаки",
    "originalTitle": "Lucky",
    "releaseYear": 2019,
    "genres": "Фэнтези, Комедия, Мультфильм",
    "externalId": "1244404",
    "externalUrl": "https://www.kinopoisk.ru/series/1244404/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1244404.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ser_078",
    "category": "SERIES",
    "title": "Тёмная материя",
    "originalTitle": "Dark Matter",
    "releaseYear": 2024,
    "genres": "Фантастика, Драма",
    "externalId": "861614",
    "externalUrl": "https://www.kinopoisk.ru/series/861614/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_861614.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ser_079",
    "category": "SERIES",
    "title": "Я — зомби",
    "originalTitle": "iZombie",
    "releaseYear": 2015,
    "genres": "Комедия, Криминал",
    "externalId": "824275",
    "externalUrl": "https://www.kinopoisk.ru/series/824275/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_824275.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_080",
    "category": "SERIES",
    "title": "Озарк",
    "originalTitle": "Ozark",
    "releaseYear": 2017,
    "genres": "Криминал, Драма",
    "externalId": "1045553",
    "externalUrl": "https://www.kinopoisk.ru/series/1045553/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1045553.jpg",
    "posterTheme": "crimson"
  },
  {
    "id": "ser_081",
    "category": "SERIES",
    "title": "Под куполом",
    "originalTitle": "Under the Dome",
    "releaseYear": 2013,
    "genres": "Фантастика, Триллер, Драма",
    "externalId": "574704",
    "externalUrl": "https://www.kinopoisk.ru/series/574704/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_574704.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_serega": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_082",
    "category": "SERIES",
    "title": "Тайный орден",
    "originalTitle": "The Order",
    "releaseYear": 2019,
    "genres": "Ужасы, Драма, Фэнтези",
    "externalId": "1130837",
    "externalUrl": "https://www.kinopoisk.ru/series/1130837/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1130837.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ser_083",
    "category": "SERIES",
    "title": "Книжный",
    "originalTitle": "Bookie",
    "releaseYear": 2023,
    "genres": "Комедия",
    "externalId": "5124994",
    "externalUrl": "https://www.kinopoisk.ru/series/5124994/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5124994.jpg",
    "posterTheme": "amber"
  }
];

export const SEED_ANIME: SeedMediaItem[] = [
  {
    "id": "ani_001",
    "category": "ANIME",
    "title": "Страна чудес смертников",
    "originalTitle": "Deadman Wonderland",
    "releaseYear": 2011,
    "genres": "Боевик, Фантастика",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "crimson",
    "statuses": {
      "usr_serega": {
        "score": 8
      },
      "usr_danya": {
        "score": 6
      },
      "usr_dan": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_002",
    "category": "ANIME",
    "title": "Хантер х Хантер",
    "originalTitle": "Hunter × Hunter",
    "releaseYear": 2011,
    "genres": "Аниме",
    "externalId": "647602",
    "externalUrl": "https://www.kinopoisk.ru/series/647602/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_647602.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      },
      "usr_dan": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_003",
    "category": "ANIME",
    "title": "Реинкарнация безработного",
    "originalTitle": "Mushoku Tensei",
    "releaseYear": 2021,
    "genres": "Аниме",
    "externalId": "1312253",
    "externalUrl": "https://www.kinopoisk.ru/series/1312253/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1312253.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      },
      "usr_dan": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_004",
    "category": "ANIME",
    "title": "Лунное путешествие приведёт к новому миру",
    "originalTitle": "Tsukimichi",
    "releaseYear": 2021,
    "genres": "Фэнтези, Комедия",
    "externalId": "7854",
    "externalUrl": "https://www.kinopoisk.ru/series/7854/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_7854.jpg",
    "posterTheme": "space"
  },
  {
    "id": "ani_005",
    "category": "ANIME",
    "title": "Вакфу",
    "originalTitle": "Wakfu",
    "releaseYear": 2008,
    "genres": "Драма, Комедия, Приключения",
    "externalId": "467957",
    "externalUrl": "https://www.kinopoisk.ru/series/467957/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_467957.jpg",
    "posterTheme": "amber"
  },
  {
    "id": "ani_006",
    "category": "ANIME",
    "title": "Маги: Лабиринт волшебства",
    "originalTitle": "Magi: The Labyrinth of Magic",
    "releaseYear": 2012,
    "genres": "Аниме",
    "externalId": "718628",
    "externalUrl": "https://www.kinopoisk.ru/series/718628/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_718628.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 5
      }
    }
  },
  {
    "id": "ani_007",
    "category": "ANIME",
    "title": "Эта фарфоровая кукла влюбилась",
    "originalTitle": "My Dress-Up Darling",
    "releaseYear": 2022,
    "genres": "Аниме",
    "externalId": "4836543",
    "externalUrl": "https://www.kinopoisk.ru/series/4836543/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4836543.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      },
      "usr_dan": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_008",
    "category": "ANIME",
    "title": "Магическая битва",
    "originalTitle": "Jujutsu Kaisen",
    "releaseYear": 2020,
    "genres": "Фэнтези, Аниме",
    "externalId": "1381125",
    "externalUrl": "https://www.kinopoisk.ru/series/1381125/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1381125.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      },
      "usr_dan": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_009",
    "category": "ANIME",
    "title": "Евангелион",
    "originalTitle": "Neon Genesis Evangelion",
    "releaseYear": 1995,
    "genres": "Фэнтези, Аниме",
    "externalId": "95323",
    "externalUrl": "https://www.kinopoisk.ru/series/95323/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_95323.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ani_010",
    "category": "ANIME",
    "title": "Клинок, рассекающий демонов",
    "originalTitle": "Demon Slayer: Kimetsu no Yaiba",
    "releaseYear": 2019,
    "genres": "Аниме, Фэнтези",
    "externalId": "1220920",
    "externalUrl": "https://www.kinopoisk.ru/series/1220920/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1220920.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9
      },
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_011",
    "category": "ANIME",
    "title": "Девушка напрокат",
    "originalTitle": "Kanojo, Okarishimasu",
    "releaseYear": 2020,
    "genres": "Романтика, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "amber"
  },
  {
    "id": "ani_012",
    "category": "ANIME",
    "title": "Тетрадь смерти",
    "originalTitle": "Death Note",
    "releaseYear": 2006,
    "genres": "Драма, Детектив",
    "externalId": "257534",
    "externalUrl": "https://www.kinopoisk.ru/series/257534/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_257534.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_serega": {
        "score": 11,
        "comment": "12/10 в списке"
      },
      "usr_danya": {
        "score": 9
      },
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ani_013",
    "category": "ANIME",
    "title": "Обещанный Неверленд",
    "originalTitle": "The Promised Neverland",
    "releaseYear": 2020,
    "genres": "Триллер, Фантастика",
    "externalId": "1309549",
    "externalUrl": "https://www.kinopoisk.ru/series/1309549/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1309549.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_serega": {
        "score": 8
      },
      "usr_danya": {
        "score": 6
      },
      "usr_dan": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_014",
    "category": "ANIME",
    "title": "Моя геройская академия",
    "originalTitle": "My Hero Academia",
    "releaseYear": 2016,
    "genres": "Боевик, Фантастика",
    "externalId": "975897",
    "externalUrl": "https://www.kinopoisk.ru/series/975897/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_975897.jpg",
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 6
      },
      "usr_dan": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_015",
    "category": "ANIME",
    "title": "Гуррен-Лаганн",
    "originalTitle": "Gurren Lagann",
    "releaseYear": 2007,
    "genres": "Аниме, Фантастика",
    "externalId": "452973",
    "externalUrl": "https://www.kinopoisk.ru/series/452973/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_452973.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_016",
    "category": "ANIME",
    "title": "Добро пожаловать в класс превосходства",
    "originalTitle": "Classroom of the Elite",
    "releaseYear": 2017,
    "genres": "Драма, Триллер",
    "externalId": "1048155",
    "externalUrl": "https://www.kinopoisk.ru/series/1048155/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1048155.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_017",
    "category": "ANIME",
    "title": "Сатана на подработке",
    "originalTitle": "The Devil Is a Part-Timer!",
    "releaseYear": 2013,
    "genres": "Комедия, Фэнтези",
    "externalId": "760019",
    "externalUrl": "https://www.kinopoisk.ru/series/760019/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_760019.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_dan": {
        "score": 9
      },
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_018",
    "category": "ANIME",
    "title": "Семья шпионов",
    "originalTitle": "Family of Spies",
    "releaseYear": 1990,
    "genres": "Биография",
    "externalId": "277727",
    "externalUrl": "https://www.kinopoisk.ru/series/277727/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_277727.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_019",
    "category": "ANIME",
    "title": "Твоё имя",
    "originalTitle": "Your Name",
    "releaseYear": 2016,
    "genres": "Фэнтези, Мелодрама",
    "externalId": "958722",
    "externalUrl": "https://www.kinopoisk.ru/series/958722/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_958722.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 11
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_020",
    "category": "ANIME",
    "title": "Мастера меча онлайн",
    "originalTitle": "Sword Art Online",
    "releaseYear": 2012,
    "genres": "Аниме",
    "externalId": "691223",
    "externalUrl": "https://www.kinopoisk.ru/series/691223/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_691223.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 10
      },
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_021",
    "category": "ANIME",
    "title": "Провожающая в последний путь Фрирен",
    "originalTitle": "Frieren",
    "releaseYear": 2023,
    "genres": "Аниме",
    "externalId": "5401195",
    "externalUrl": "https://www.kinopoisk.ru/series/5401195/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5401195.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_022",
    "category": "ANIME",
    "title": "Код Гиас",
    "originalTitle": "Code Geass Lelouch of the Rebellion",
    "releaseYear": 2006,
    "genres": "История, Аниме",
    "externalId": "408674",
    "externalUrl": "https://www.kinopoisk.ru/series/408674/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_408674.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_023",
    "category": "ANIME",
    "title": "Восхождение Героя Щита",
    "originalTitle": "Tate no Yuusha no Nariagari",
    "releaseYear": 2019,
    "genres": "Фэнтези, Приключения",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "amber",
    "statuses": {
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_024",
    "category": "ANIME",
    "title": "Башня Бога",
    "originalTitle": "Tower of God",
    "releaseYear": 2020,
    "genres": "Аниме",
    "externalId": "1363114",
    "externalUrl": "https://www.kinopoisk.ru/series/1363114/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1363114.jpg",
    "posterTheme": "violet"
  },
  {
    "id": "ani_025",
    "category": "ANIME",
    "title": "Тоннель в лето, выход прощаний",
    "originalTitle": "Natsu e no Tunnel, Sayonara no Deguchi",
    "releaseYear": 2022,
    "genres": "Драма, Фантастика",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 11
      }
    }
  },
  {
    "id": "ani_026",
    "category": "ANIME",
    "title": "Клинок зла",
    "originalTitle": "Ubel Blatt",
    "releaseYear": 2025,
    "genres": "Фэнтези, Боевик",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "noir"
  },
  {
    "id": "ani_027",
    "category": "ANIME",
    "title": "Поднятие уровня в одиночку",
    "originalTitle": "Solo Leveling",
    "releaseYear": 2024,
    "genres": "Боевик, Фэнтези",
    "externalId": "2040161",
    "externalUrl": "https://www.kinopoisk.ru/series/2040161/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_2040161.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 9
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_028",
    "category": "ANIME",
    "title": "Детектив уже мёртв",
    "originalTitle": "Tantei wa Mou, Shindeiru.",
    "releaseYear": 2021,
    "genres": "Детектив, Романтика",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "ocean",
    "statuses": {
      "usr_vova": {
        "score": 10
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_029",
    "category": "ANIME",
    "title": "Эхо террора",
    "originalTitle": "Terror in Resonance",
    "releaseYear": 2014,
    "genres": "Аниме",
    "externalId": "840972",
    "externalUrl": "https://www.kinopoisk.ru/series/840972/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_840972.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 7
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_030",
    "category": "ANIME",
    "title": "Милый во Франксе",
    "originalTitle": "Darling in the Franxx",
    "releaseYear": 2018,
    "genres": "Фантастика, Романтика",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "crimson",
    "statuses": {
      "usr_vova": {
        "score": 8
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_031",
    "category": "ANIME",
    "title": "Сад изящных слов",
    "originalTitle": "Kotonoha no Niwa",
    "releaseYear": 2013,
    "genres": "Драма, Романтика",
    "externalId": "730665",
    "externalUrl": "https://www.kinopoisk.ru/series/730665/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_730665.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_serega": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_032",
    "category": "ANIME",
    "title": "Адский рай",
    "originalTitle": "Hell's Paradise",
    "releaseYear": 2023,
    "genres": "Аниме, Фэнтези",
    "externalId": "4786341",
    "externalUrl": "https://www.kinopoisk.ru/series/4786341/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4786341.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_033",
    "category": "ANIME",
    "title": "Дневник будущего",
    "originalTitle": "Future Diary",
    "releaseYear": 2011,
    "genres": "Аниме",
    "externalId": "650663",
    "externalUrl": "https://www.kinopoisk.ru/series/650663/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_650663.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_034",
    "category": "ANIME",
    "title": "Оседлав волну с тобой",
    "originalTitle": "Ride Your Wave",
    "releaseYear": 2019,
    "genres": "Аниме",
    "externalId": "1238721",
    "externalUrl": "https://www.kinopoisk.ru/series/1238721/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1238721.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_serega": {
        "score": 10
      }
    }
  },
  {
    "id": "ani_035",
    "category": "ANIME",
    "title": "Шарлотта",
    "originalTitle": "Charlotte",
    "releaseYear": 2021,
    "genres": "Фантастика, Драма",
    "externalId": "4510266",
    "externalUrl": "https://www.kinopoisk.ru/series/4510266/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4510266.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_036",
    "category": "ANIME",
    "title": "Единственному мне, кто любил",
    "originalTitle": "Kimi wo Aishita Hitori no Boku e",
    "releaseYear": 2022,
    "genres": "Романтика, Фантастика",
    "externalId": "95323",
    "externalUrl": "https://www.kinopoisk.ru/series/95323/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_95323.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_037",
    "category": "ANIME",
    "title": "Форма голоса",
    "originalTitle": "A Silent Voice",
    "releaseYear": 2016,
    "genres": "Драма",
    "externalId": "963343",
    "externalUrl": "https://www.kinopoisk.ru/series/963343/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_963343.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 8
      },
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_038",
    "category": "ANIME",
    "title": "Воспоминания о Марни",
    "originalTitle": "When Marnie Was There",
    "releaseYear": 2014,
    "genres": "Драма",
    "externalId": "817623",
    "externalUrl": "https://www.kinopoisk.ru/series/817623/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_817623.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_serega": {
        "score": 11
      }
    }
  },
  {
    "id": "ani_039",
    "category": "ANIME",
    "title": "Ложные воспоминания",
    "originalTitle": null,
    "releaseYear": null,
    "genres": "Детектив, Драма",
    "externalId": "715063",
    "externalUrl": "https://www.kinopoisk.ru/series/715063/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_715063.jpg",
    "posterTheme": "noir"
  },
  {
    "id": "ani_040",
    "category": "ANIME",
    "title": "Когда плачут цикады",
    "originalTitle": "Higurashi no Naku Koro ni",
    "releaseYear": 2008,
    "genres": "Ужасы",
    "externalId": "402243",
    "externalUrl": "https://www.kinopoisk.ru/series/402243/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_402243.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_dan": {
        "score": 9
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_041",
    "category": "ANIME",
    "title": "Чёрный клевер",
    "originalTitle": "Black Clover",
    "releaseYear": 2017,
    "genres": "Фэнтези, Боевик",
    "externalId": "1049731",
    "externalUrl": "https://www.kinopoisk.ru/series/1049731/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1049731.jpg",
    "posterTheme": "noir",
    "statuses": {
      "usr_dan": {
        "score": 8
      },
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_042",
    "category": "ANIME",
    "title": "Очень приятно, Бог",
    "originalTitle": "Kamisama Kiss",
    "releaseYear": 2012,
    "genres": "Аниме",
    "externalId": "707097",
    "externalUrl": "https://www.kinopoisk.ru/series/707097/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_707097.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_dan": {
        "score": 9
      },
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_043",
    "category": "ANIME",
    "title": "Рубеж Шангри-Ла",
    "originalTitle": "Shangri-La Frontier",
    "releaseYear": 2023,
    "genres": "Фэнтези, Боевик",
    "externalId": "5428398",
    "externalUrl": "https://www.kinopoisk.ru/series/5428398/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5428398.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_044",
    "category": "ANIME",
    "title": "Кабанери железной крепости",
    "originalTitle": "Kabaneri of the Iron Fortress",
    "releaseYear": 2016,
    "genres": "Аниме",
    "externalId": "975655",
    "externalUrl": "https://www.kinopoisk.ru/series/975655/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_975655.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_045",
    "category": "ANIME",
    "title": "Повесть о конце света",
    "originalTitle": "Record of Ragnarok",
    "releaseYear": 2021,
    "genres": "Боевик, Фэнтези",
    "externalId": "8233",
    "externalUrl": "https://www.kinopoisk.ru/series/8233/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_8233.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 7
      },
      "usr_dan": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_046",
    "category": "ANIME",
    "title": "Ковбой Бибоп",
    "originalTitle": "Cowboy Bebop: The Movie",
    "releaseYear": 2001,
    "genres": "Боевик, Фантастика, Аниме",
    "externalId": "41832",
    "externalUrl": "https://www.kinopoisk.ru/series/41832/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_41832.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_047",
    "category": "ANIME",
    "title": "Оружейницы",
    "originalTitle": "Gunsmith Cats",
    "releaseYear": 1995,
    "genres": "Боевик, Комедия",
    "externalId": "335821",
    "externalUrl": "https://www.kinopoisk.ru/series/335821/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_335821.jpg",
    "posterTheme": "amber"
  },
  {
    "id": "ani_048",
    "category": "ANIME",
    "title": "86",
    "originalTitle": "86: Eighty-Six",
    "releaseYear": 2021,
    "genres": "Фантастика, Аниме",
    "externalId": "4428441",
    "externalUrl": "https://www.kinopoisk.ru/series/4428441/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_4428441.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_vova": {
        "score": 10,
        "comment": "1 и 2 сезон"
      }
    }
  },
  {
    "id": "ani_049",
    "category": "ANIME",
    "title": "Истории мечей",
    "originalTitle": "Katanagatari",
    "releaseYear": 2010,
    "genres": "Аниме",
    "externalId": "607020",
    "externalUrl": "https://www.kinopoisk.ru/series/607020/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_607020.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_vova": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_050",
    "category": "ANIME",
    "title": "Наруто",
    "originalTitle": "Naruto",
    "releaseYear": 2002,
    "genres": "Аниме",
    "externalId": "283290",
    "externalUrl": "https://www.kinopoisk.ru/series/283290/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_283290.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      },
      "usr_dan": {
        "score": 11
      }
    }
  },
  {
    "id": "ani_051",
    "category": "ANIME",
    "title": "Ван-Пис",
    "originalTitle": "One Piece",
    "releaseYear": 2000,
    "genres": "Аниме",
    "externalId": "304487",
    "externalUrl": "https://www.kinopoisk.ru/series/304487/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_304487.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_052",
    "category": "ANIME",
    "title": "Блич",
    "originalTitle": "Bleach",
    "releaseYear": 2018,
    "genres": "Фэнтези, Боевик, Приключения",
    "externalId": "1007427",
    "externalUrl": "https://www.kinopoisk.ru/series/1007427/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1007427.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8,
        "comment": "7–8 в списке"
      }
    }
  },
  {
    "id": "ani_053",
    "category": "ANIME",
    "title": "Хвост Фей",
    "originalTitle": "Fairy Tail",
    "releaseYear": 2009,
    "genres": "Аниме",
    "externalId": "480158",
    "externalUrl": "https://www.kinopoisk.ru/series/480158/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_480158.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_054",
    "category": "ANIME",
    "title": "Боруто",
    "originalTitle": "Boruto",
    "releaseYear": 2017,
    "genres": "Боевик, Приключения",
    "externalId": "1042757",
    "externalUrl": "https://www.kinopoisk.ru/series/1042757/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1042757.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 4
      },
      "usr_dan": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_055",
    "category": "ANIME",
    "title": "Ванпанчмен",
    "originalTitle": "One-Punch Man",
    "releaseYear": 2015,
    "genres": "Боевик, Комедия",
    "externalId": "942544",
    "externalUrl": "https://www.kinopoisk.ru/series/942544/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_942544.jpg",
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_056",
    "category": "ANIME",
    "title": "Город, в котором меня нет",
    "originalTitle": "Boku dake ga Inai Machi",
    "releaseYear": 2016,
    "genres": "Триллер, Детектив",
    "externalId": "928516",
    "externalUrl": "https://www.kinopoisk.ru/series/928516/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_928516.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 10
      },
      "usr_dan": {
        "score": 10
      }
    }
  },
  {
    "id": "ani_057",
    "category": "ANIME",
    "title": "Самурай Чамплу",
    "originalTitle": "Samurai Champloo",
    "releaseYear": 2004,
    "genres": "Аниме",
    "externalId": "256147",
    "externalUrl": "https://www.kinopoisk.ru/series/256147/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_256147.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_058",
    "category": "ANIME",
    "title": "Вайолет Эвергарден",
    "originalTitle": "Violet Evergarden",
    "releaseYear": 2018,
    "genres": "Аниме",
    "externalId": "1097392",
    "externalUrl": "https://www.kinopoisk.ru/series/1097392/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1097392.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_059",
    "category": "ANIME",
    "title": "Ведьмина служба доставки",
    "originalTitle": "Kiki's Delivery Service",
    "releaseYear": 1989,
    "genres": "Фэнтези, Семейный",
    "externalId": "2428",
    "externalUrl": "https://www.kinopoisk.ru/series/2428/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_2428.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_060",
    "category": "ANIME",
    "title": "Предсмертный список зомби",
    "originalTitle": "Zom 100",
    "releaseYear": 2023,
    "genres": "Комедия, Боевик",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_061",
    "category": "ANIME",
    "title": "Сага о Винланде",
    "originalTitle": "Vinland Saga",
    "releaseYear": 2019,
    "genres": "Аниме",
    "externalId": "1274280",
    "externalUrl": "https://www.kinopoisk.ru/series/1274280/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1274280.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_062",
    "category": "ANIME",
    "title": "Стальной алхимик: Братство",
    "originalTitle": "Fullmetal Alchemist: Brotherhood",
    "releaseYear": 2009,
    "genres": "Фэнтези, Аниме, Военный",
    "externalId": "452838",
    "externalUrl": "https://www.kinopoisk.ru/series/452838/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_452838.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_063",
    "category": "ANIME",
    "title": "Моя возлюбленная забыла свои очки",
    "originalTitle": "Suki na Ko ga Megane wo Wasureta",
    "releaseYear": 2023,
    "genres": "Романтика, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 4
      }
    }
  },
  {
    "id": "ani_064",
    "category": "ANIME",
    "title": "Токийский гуль",
    "originalTitle": "Tokyo Ghoul",
    "releaseYear": 2017,
    "genres": "Боевик, Ужасы, Драма",
    "externalId": "989968",
    "externalUrl": "https://www.kinopoisk.ru/series/989968/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_989968.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_065",
    "category": "ANIME",
    "title": "Триган",
    "originalTitle": "Trigun",
    "releaseYear": 1998,
    "genres": "Вестерн, Аниме",
    "externalId": "408442",
    "externalUrl": "https://www.kinopoisk.ru/series/408442/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_408442.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_066",
    "category": "ANIME",
    "title": "91 день",
    "originalTitle": "91 Days",
    "releaseYear": 2016,
    "genres": "Криминал, Драма",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "noir",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_067",
    "category": "ANIME",
    "title": "Берсерк",
    "originalTitle": "Berserk",
    "releaseYear": 1997,
    "genres": "Аниме, Фэнтези",
    "externalId": "257376",
    "externalUrl": "https://www.kinopoisk.ru/series/257376/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_257376.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_068",
    "category": "ANIME",
    "title": "Класс убийц",
    "originalTitle": "Assassination Classroom",
    "releaseYear": 2015,
    "genres": "Фантастика",
    "externalId": "855469",
    "externalUrl": "https://www.kinopoisk.ru/series/855469/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_855469.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_069",
    "category": "ANIME",
    "title": "Хёка",
    "originalTitle": "Hyouka",
    "releaseYear": 2012,
    "genres": "Детектив, Драма",
    "externalId": "257374",
    "externalUrl": "https://www.kinopoisk.ru/series/257374/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_257374.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_070",
    "category": "ANIME",
    "title": "Атака титанов",
    "originalTitle": "Attack on Titan",
    "releaseYear": 2015,
    "genres": "Фэнтези, Боевик",
    "externalId": "635184",
    "externalUrl": "https://www.kinopoisk.ru/series/635184/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_635184.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_071",
    "category": "ANIME",
    "title": "Врата: Там бьются наши воины",
    "originalTitle": "The Gate",
    "releaseYear": 2014,
    "genres": "Драма",
    "externalId": "822865",
    "externalUrl": "https://www.kinopoisk.ru/series/822865/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_822865.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_072",
    "category": "ANIME",
    "title": "Киберпанк: Бегущие по краю",
    "originalTitle": "Cyberpunk: Edgerunners",
    "releaseYear": 2022,
    "genres": "Аниме",
    "externalId": "2000102",
    "externalUrl": "https://www.kinopoisk.ru/series/2000102/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_2000102.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_073",
    "category": "ANIME",
    "title": "Корона грешника",
    "originalTitle": "Guilty Crown",
    "releaseYear": 2011,
    "genres": "Аниме",
    "externalId": "652740",
    "externalUrl": "https://www.kinopoisk.ru/series/652740/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_652740.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_074",
    "category": "ANIME",
    "title": "Может, я встречу тебя в подземелье?",
    "originalTitle": "Is It Wrong to Try to Pick Up Girls in a Dungeon?",
    "releaseYear": 2015,
    "genres": "Фэнтези, Приключения",
    "externalId": "917289",
    "externalUrl": "https://www.kinopoisk.ru/series/917289/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_917289.jpg",
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_075",
    "category": "ANIME",
    "title": "Патэма наоборот",
    "originalTitle": "Patema Inverted",
    "releaseYear": 2013,
    "genres": "Фэнтези, Фантастика",
    "externalId": "684131",
    "externalUrl": "https://www.kinopoisk.ru/series/684131/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_684131.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_076",
    "category": "ANIME",
    "title": "Пираты «Чёрной лагуны»",
    "originalTitle": "Black Lagoon",
    "releaseYear": 2006,
    "genres": "Аниме",
    "externalId": "408690",
    "externalUrl": "https://www.kinopoisk.ru/series/408690/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_408690.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_077",
    "category": "ANIME",
    "title": "Убийца Акаме!",
    "originalTitle": "Akame ga Kill!",
    "releaseYear": 2014,
    "genres": "Фэнтези, Аниме",
    "externalId": "841026",
    "externalUrl": "https://www.kinopoisk.ru/series/841026/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_841026.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_078",
    "category": "ANIME",
    "title": "Килл ла Килл",
    "originalTitle": "Kill la Kill",
    "releaseYear": 2013,
    "genres": "Аниме",
    "externalId": "789249",
    "externalUrl": "https://www.kinopoisk.ru/series/789249/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_789249.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_079",
    "category": "ANIME",
    "title": "Человек-бензопила",
    "originalTitle": "Chainsaw Man",
    "releaseYear": 2022,
    "genres": "Фэнтези, Аниме",
    "externalId": "2040161",
    "externalUrl": "https://www.kinopoisk.ru/series/2040161/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_2040161.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_080",
    "category": "ANIME",
    "title": "Чудачество любви не помеха!",
    "originalTitle": "Chuunibyou demo Koi ga Shitai!",
    "releaseYear": 2012,
    "genres": "Романтика, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_081",
    "category": "ANIME",
    "title": "Ао Аси",
    "originalTitle": "Aoashi",
    "releaseYear": 2022,
    "genres": "Спорт, Драма",
    "externalId": "1220920",
    "externalUrl": "https://www.kinopoisk.ru/series/1220920/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1220920.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_082",
    "category": "ANIME",
    "title": "Акира",
    "originalTitle": "Akira",
    "releaseYear": 1988,
    "genres": "Боевик, Фантастика",
    "externalId": "8224",
    "externalUrl": "https://www.kinopoisk.ru/series/8224/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_8224.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_083",
    "category": "ANIME",
    "title": "Баки",
    "originalTitle": "Baki",
    "releaseYear": 2018,
    "genres": "Боевик, Спорт",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_084",
    "category": "ANIME",
    "title": "Бек",
    "originalTitle": "Beck",
    "releaseYear": 2004,
    "genres": "Аниме",
    "externalId": "387166",
    "externalUrl": "https://www.kinopoisk.ru/series/387166/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_387166.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_085",
    "category": "ANIME",
    "title": "Гачиакута",
    "originalTitle": "Gachiakuta",
    "releaseYear": 2025,
    "genres": "Аниме, Фэнтези",
    "externalId": "7524629",
    "externalUrl": "https://www.kinopoisk.ru/series/7524629/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_7524629.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_086",
    "category": "ANIME",
    "title": "Дандадан",
    "originalTitle": "Dandadan",
    "releaseYear": 2024,
    "genres": "Аниме",
    "externalId": "5458831",
    "externalUrl": "https://www.kinopoisk.ru/series/5458831/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5458831.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_087",
    "category": "ANIME",
    "title": "Достучаться до тебя",
    "originalTitle": "Kimi ni Todoke",
    "releaseYear": 2010,
    "genres": "Драма, Мелодрама",
    "externalId": "512805",
    "externalUrl": "https://www.kinopoisk.ru/series/512805/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_512805.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_088",
    "category": "ANIME",
    "title": "Золотая пора",
    "originalTitle": "Golden Time",
    "releaseYear": 2013,
    "genres": "Романтика, Драма",
    "externalId": "719990",
    "externalUrl": "https://www.kinopoisk.ru/series/719990/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_719990.jpg",
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_089",
    "category": "ANIME",
    "title": "Как и ожидалось, моя школьная романтическая жизнь не удалась",
    "originalTitle": "Oregairu",
    "releaseYear": 2013,
    "genres": "Комедия, Романтика",
    "externalId": "973750",
    "externalUrl": "https://www.kinopoisk.ru/series/973750/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_973750.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_090",
    "category": "ANIME",
    "title": "Кей-Он!",
    "originalTitle": "K-On! The Movie",
    "releaseYear": 2011,
    "genres": "Аниме",
    "externalId": "636775",
    "externalUrl": "https://www.kinopoisk.ru/series/636775/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_636775.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_091",
    "category": "ANIME",
    "title": "Маленький гражданин",
    "originalTitle": "Shoushimin Series",
    "releaseYear": 2024,
    "genres": "Детектив",
    "externalId": "381727",
    "externalUrl": "https://www.kinopoisk.ru/series/381727/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_381727.jpg",
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_092",
    "category": "ANIME",
    "title": "Моб Психо 100",
    "originalTitle": "Mob Psycho 100",
    "releaseYear": 2016,
    "genres": "Фантастика, Триллер",
    "externalId": "1113102",
    "externalUrl": "https://www.kinopoisk.ru/series/1113102/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1113102.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_093",
    "category": "ANIME",
    "title": "Монолог фармацевта",
    "originalTitle": "The Apothecary Diaries",
    "releaseYear": 2023,
    "genres": "Детектив, Драма",
    "externalId": "5258557",
    "externalUrl": "https://www.kinopoisk.ru/series/5258557/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_5258557.jpg",
    "posterTheme": "emerald",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_094",
    "category": "ANIME",
    "title": "О моём перерождении в слизь",
    "originalTitle": "That Time I Got Reincarnated as a Slime",
    "releaseYear": 2018,
    "genres": "Аниме",
    "externalId": "1224030",
    "externalUrl": "https://www.kinopoisk.ru/series/1224030/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1224030.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_095",
    "category": "ANIME",
    "title": "Повар-боец Сома",
    "originalTitle": "Shokugeki no Souma",
    "releaseYear": 2015,
    "genres": "Комедия, Драма",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 8,
        "comment": "Серега можешь подрочить"
      }
    }
  },
  {
    "id": "ani_096",
    "category": "ANIME",
    "title": "Старшая школа DxD",
    "originalTitle": "High School DxD",
    "releaseYear": 2012,
    "genres": "Фэнтези, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 8,
        "comment": "Тож дрочнуть можешь"
      }
    }
  },
  {
    "id": "ani_097",
    "category": "ANIME",
    "title": "Оверлорд",
    "originalTitle": "Overlord",
    "releaseYear": 2018,
    "genres": "Боевик, Ужасы, Военный",
    "externalId": "1047365",
    "externalUrl": "https://www.kinopoisk.ru/series/1047365/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1047365.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_098",
    "category": "ANIME",
    "title": "Последний серафим",
    "originalTitle": "Seraph of the End",
    "releaseYear": 2015,
    "genres": "Аниме, Фэнтези",
    "externalId": "916108",
    "externalUrl": "https://www.kinopoisk.ru/series/916108/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_916108.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_099",
    "category": "ANIME",
    "title": "Путь аса",
    "originalTitle": "Diamond no Ace",
    "releaseYear": 2013,
    "genres": "Спорт, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_100",
    "category": "ANIME",
    "title": "Ребёнок идола",
    "originalTitle": "Oshi no Ko",
    "releaseYear": 2023,
    "genres": "Драма, Детектив",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_101",
    "category": "ANIME",
    "title": "Киллер Севен",
    "originalTitle": "Scissor Seven",
    "releaseYear": 2018,
    "genres": "Комедия, Боевик",
    "externalId": "1342761",
    "externalUrl": "https://www.kinopoisk.ru/series/1342761/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1342761.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_102",
    "category": "ANIME",
    "title": "Смертельный парад",
    "originalTitle": "Death Parade",
    "releaseYear": 2015,
    "genres": "Аниме",
    "externalId": "879160",
    "externalUrl": "https://www.kinopoisk.ru/series/879160/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_879160.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_103",
    "category": "ANIME",
    "title": "Твоя апрельская ложь",
    "originalTitle": "Your Lie in April",
    "releaseYear": 2014,
    "genres": "Аниме",
    "externalId": "846825",
    "externalUrl": "https://www.kinopoisk.ru/series/846825/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_846825.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_104",
    "category": "ANIME",
    "title": "Табакокошка",
    "originalTitle": "Kemurikusa",
    "releaseYear": 2019,
    "genres": "Фантастика, Приключения",
    "externalId": "1230497",
    "externalUrl": "https://www.kinopoisk.ru/series/1230497/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1230497.jpg",
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 9,
        "comment": "задумывалось как треш, и хорош как треш"
      }
    }
  },
  {
    "id": "ani_105",
    "category": "ANIME",
    "title": "Фронт кровавой блокады",
    "originalTitle": "Kekkai Sensen",
    "releaseYear": 2015,
    "genres": "Боевик, Фэнтези",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "crimson",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_106",
    "category": "ANIME",
    "title": "Коносуба",
    "originalTitle": "KonoSuba",
    "releaseYear": 2016,
    "genres": "Аниме",
    "externalId": "972251",
    "externalUrl": "https://www.kinopoisk.ru/series/972251/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_972251.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_107",
    "category": "ANIME",
    "title": "Я — Сакамото, а что?",
    "originalTitle": "Haven't You Heard? I'm Sakamoto",
    "releaseYear": 2016,
    "genres": "Аниме",
    "externalId": "975898",
    "externalUrl": "https://www.kinopoisk.ru/series/975898/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_975898.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_108",
    "category": "ANIME",
    "title": "Эльфийская песнь",
    "originalTitle": "Elfen Lied",
    "releaseYear": 2004,
    "genres": "Аниме",
    "externalId": "256079",
    "externalUrl": "https://www.kinopoisk.ru/series/256079/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_256079.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_109",
    "category": "ANIME",
    "title": "Ты и я — полные противоположности",
    "originalTitle": "Seihantai na Kimi to Boku",
    "releaseYear": 2026,
    "genres": "Романтика, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "amber",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_110",
    "category": "ANIME",
    "title": "Я хочу съесть твою поджелудочную",
    "originalTitle": "Kimi no Suizou wo Tabetai",
    "releaseYear": 2018,
    "genres": "Драма, Романтика",
    "externalId": "1048908",
    "externalUrl": "https://www.kinopoisk.ru/series/1048908/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1048908.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_111",
    "category": "ANIME",
    "title": "Хоримия",
    "originalTitle": "Horimiya",
    "releaseYear": 2021,
    "genres": "Аниме",
    "externalId": "2000743",
    "externalUrl": "https://www.kinopoisk.ru/series/2000743/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_2000743.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_112",
    "category": "ANIME",
    "title": "Темнее чёрного",
    "originalTitle": "Darker than Black",
    "releaseYear": 2007,
    "genres": "Аниме",
    "externalId": "408714",
    "externalUrl": "https://www.kinopoisk.ru/series/408714/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_408714.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_113",
    "category": "ANIME",
    "title": "Соник Икс",
    "originalTitle": "Sonic X",
    "releaseYear": 2003,
    "genres": "Аниме",
    "externalId": "231023",
    "externalUrl": "https://www.kinopoisk.ru/series/231023/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_231023.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 9,
        "comment": "не ну это детство, пиздюкам оценивать запрещено"
      }
    }
  },
  {
    "id": "ani_114",
    "category": "ANIME",
    "title": "Скейт: Бесконечность",
    "originalTitle": "SK8 the Infinity",
    "releaseYear": 2021,
    "genres": "Спорт, Комедия",
    "externalId": null,
    "externalUrl": null,
    "posterUrl": null,
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_115",
    "category": "ANIME",
    "title": "Президент студсовета — горничная!",
    "originalTitle": "Maid Sama!",
    "releaseYear": 2010,
    "genres": "Аниме",
    "externalId": "521613",
    "externalUrl": "https://www.kinopoisk.ru/series/521613/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_521613.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 6
      }
    }
  },
  {
    "id": "ani_116",
    "category": "ANIME",
    "title": "Повторная жизнь",
    "originalTitle": "ReLIFE",
    "releaseYear": 2017,
    "genres": "Драма, Романтика",
    "externalId": "1007749",
    "externalUrl": "https://www.kinopoisk.ru/series/1007749/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_1007749.jpg",
    "posterTheme": "ocean",
    "statuses": {
      "usr_danya": {
        "score": 8
      }
    }
  },
  {
    "id": "ani_117",
    "category": "ANIME",
    "title": "Одинокий рокер!",
    "originalTitle": "Bocchi the Rock!",
    "releaseYear": 2022,
    "genres": "Комедия, Музыка",
    "externalId": "370494",
    "externalUrl": "https://www.kinopoisk.ru/series/370494/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_370494.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_118",
    "category": "ANIME",
    "title": "О движении Земли",
    "originalTitle": "Chi. Chikyuu no Undou ni Tsuite",
    "releaseYear": 2024,
    "genres": "История, Драма",
    "externalId": "408693",
    "externalUrl": "https://www.kinopoisk.ru/series/408693/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_408693.jpg",
    "posterTheme": "space",
    "statuses": {
      "usr_danya": {
        "score": 9
      }
    }
  },
  {
    "id": "ani_119",
    "category": "ANIME",
    "title": "Нет игры — нет жизни",
    "originalTitle": "No Game No Life",
    "releaseYear": 2014,
    "genres": "Аниме",
    "externalId": "838853",
    "externalUrl": "https://www.kinopoisk.ru/series/838853/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_838853.jpg",
    "posterTheme": "violet",
    "statuses": {
      "usr_danya": {
        "score": 7
      }
    }
  },
  {
    "id": "ani_120",
    "category": "ANIME",
    "title": "Мой сосед Тоторо",
    "originalTitle": "My Neighbor Totoro",
    "releaseYear": 1988,
    "genres": "Драма, Фэнтези, Семейный",
    "externalId": "8221",
    "externalUrl": "https://www.kinopoisk.ru/series/8221/",
    "posterUrl": "https://st.kp.yandex.net/images/film_iphone/iphone360_8221.jpg",
    "posterTheme": "violet"
  }
];

export const SEED_MEDIA_ITEMS: SeedMediaItem[] = [
  ...SEED_MOVIES,
  ...SEED_SERIES,
  ...SEED_ANIME,
];
