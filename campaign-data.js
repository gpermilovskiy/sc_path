// ============================================================
//  campaign-data.js — игроки и ростеры кампании
//  Редактируется через campaign.html.
//  Поле owner у планеты в sector-data.js ссылается на player.id.
// ============================================================

const CAMPAIGN_DATA = {
  meta: { version: 1, storageKey: "pasta-gorya-campaign-v1" },
  players: [
    // Пример структуры (раскомментируйте и заполните, либо добавьте через campaign.html):
    // {
    //   id: "p1",
    //   name: "Игрок 1",
    //   faction: "taf",            // id фракции из rules-data.js (FACTIONS)
    //   glory: 0,                  // Очки Славы
    //   roster: {
    //     commander: { base: "marine", upgrades: [] },        // основа + апгрейды (цена базы уже с +50)
    //     units: [ { unit: "marine", comp: 0, upgrades: [], veteran: -1 } ],
    //     guest: "",               // имя Гостя или ""
    //     notes: ""
    //   }
    // }
  ]
};