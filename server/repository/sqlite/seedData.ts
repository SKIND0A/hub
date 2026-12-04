import type { IconType, MediaCategory, PosterTheme } from '../../domain/entities.js';
import { SEED_MOVIES } from './seedMovies.js';
import { SEED_SERIES } from './seedSeries.js';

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

export { SEED_SERIES };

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
