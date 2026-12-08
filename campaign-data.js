// ============================================================
//  campaign-data.js — игроки и ростеры кампании «Паста Горя»
//  Сохранено campaign.html. Структура: чистый JSON.
// ============================================================

const CAMPAIGN_DATA = {
  "meta": {
    "version": 1,
    "storageKey": "pasta-gorya-campaign-v1"
  },
  "players": [
    {
      "id": "pmxe6pq02",
      "name": "Иван",
      "faction": "taf",
      "glory": 5,
      "roster": {
        "commander": {
          "base": "marine",
          "upgrades": []
        },
        "units": [
          {
            "unit": "siege_tank",
            "comp": 0,
            "upgrades": [],
            "veteran": 3
          }
        ],
        "guest": "Nova Stealth",
        "notes": ""
      }
    }
  ]
};
