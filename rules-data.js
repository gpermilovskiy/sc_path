// ============================================================================
//  rules-data.js — всё содержимое «Паста Горя: Сектор Копрулу» (v1.3)
//  index.html только рендерит эти данные. Правьте контент здесь.
// ============================================================================

// ---------- Справочники генератора (цены и слоты) ----------

const FACTIONS = {
  taf:     { name: "Terran Armed Forces", race: "terran" },
  rr:      { name: "Raynor's Raiders",    race: "terran" },
  nova:    { name: "Nova Covert Ops",     race: "terran" },
  zs:      { name: "Zerg Swarm",          race: "zerg", creep: ["creep_accel"] },
  ks:      { name: "Kerrigan's Swarm",    race: "zerg", creep: ["creep_accel","creep_malignant"] },
  zag:     { name: "Zagara's Swarm",      race: "zerg", creep: ["creep_accel","creep_reactive"] },
  daelaam: { name: "Daelaam",             race: "protoss" },
  khalai:  { name: "Khalai",              race: "protoss" },
  nerazim: { name: "Nerazim",             race: "protoss" },
  templar: { name: "Templar Caste",       race: "protoss" }
};

// Приложение А: базовые слоты фракций {Core, Elite, Support, Air, Hero}
const BASE_SLOTS = {
  taf:{c:3,e:1,s:1,a:1,h:0}, rr:{c:3,e:0,s:1,a:1,h:1}, nova:{c:3,e:1,s:1,a:0,h:1},
  zs:{c:3,e:1,s:1,a:1,h:0},  ks:{c:3,e:2,s:0,a:0,h:1}, zag:{c:4,e:0,s:1,a:0,h:1},
  daelaam:{c:3,e:1,s:1,a:1,h:0}, khalai:{c:3,e:2,s:0,a:0,h:1},
  nerazim:{c:2,e:3,s:0,a:0,h:1}, templar:{c:3,e:0,s:2,a:0,h:1}
};

// Юниты: составы {модели, цена, Supply} и известные апгрейды.
// ВНИМАНИЕ: апгрейды и составы заполнены по примерам документа —
// дополните пулы по Cost Table 09.10.2026, генератор подхватит автоматически.
const UNITS = {
  marine:        { name:"Marine", slot:"Core", compositions:[{cost:170,supply:1}], upgrades:[] },
  marauder:      { name:"Marauder", slot:"Core", compositions:[{cost:160,supply:1}], upgrades:[] },
  medic:         { name:"Medic", slot:"Support", compositions:[{cost:120,supply:1}], upgrades:[] },
  goliath:       { name:"Goliath", slot:"Elite", compositions:[{cost:180,supply:1}], upgrades:[], tags:["MECHANICAL"] },
  siege_tank:    { name:"Siege Tank", slot:"Elite", compositions:[{cost:220,supply:2}], upgrades:[], tags:["MECHANICAL"] },
  rr_marine:     { name:"Raynor's Raider", slot:"Core", compositions:[{cost:230,supply:1}], upgrades:[] },
  nova_marauder: { name:"Spec Ops Marauder", slot:"Core", compositions:[{cost:230,supply:1}], upgrades:[] },
  raven:         { name:"Raven", slot:"Support", compositions:[{cost:null,supply:1}], upgrades:[] },

  zergling:  { name:"Zergling", slot:"Core", compositions:[{models:12,cost:150,supply:2},{models:18,cost:null,supply:2}],
               upgrades:[{name:"Shredding Claws",cost:10},{name:"Adrenal Glands",cost:20},{name:"Creep Speed",cost:10}] },
  swarmling: { name:"Swarmling", slot:"Core", compositions:[{models:18,cost:210,supply:1}], upgrades:[] },
  roach:     { name:"Roach", slot:"Core", compositions:[{models:3,cost:170,supply:1}],
               upgrades:[{name:"Tunneling Claws",cost:10}] },
  vile:      { name:"Vile", slot:"Core", compositions:[{cost:190,supply:1}], upgrades:[] },
  corpser:   { name:"Corpser", slot:"Core", compositions:[{cost:220,supply:1}], upgrades:[] },
  ravager:   { name:"Ravager", slot:"Core", compositions:[{cost:160,supply:1}], upgrades:[] },
  vileling:  { name:"Vileling", slot:"Core", compositions:[{cost:180,supply:2}], upgrades:[] },
  queen:     { name:"Queen", slot:"Support", compositions:[{cost:140,supply:1}],
               upgrades:[{name:"Hydriodic Bile",cost:10}] },
  defiler:   { name:"Defiler", slot:"Support", compositions:[{cost:130,supply:1}], upgrades:[] },
  raptor:    { name:"Raptor", slot:"Elite", compositions:[{cost:210,supply:1}], upgrades:[] },
  hydralisk: { name:"Hydralisk", slot:"Elite", compositions:[{models:1,cost:140,supply:1},{models:2,cost:null,supply:2}], upgrades:[] },
  ks_raptor: { name:"Kerrigan Swarm Raptor", slot:"Elite", compositions:[{cost:230,supply:1}], upgrades:[] },
  bile_launcher: { name:"Bile Launcher", slot:"Support", compositions:[{cost:null,supply:1}], upgrades:[] },

  zealot:   { name:"Zealot", slot:"Core", compositions:[{models:3,cost:170,supply:2}],
              upgrades:[{name:"My Life for Aiur",cost:10},{name:"Leg Enhancements",cost:20},{name:"We Stand as One",cost:20}] },
  adept:    { name:"Adept", slot:"Core", compositions:[{cost:160,supply:1}], upgrades:[] },
  watchers: { name:"Nerazim Watchers", slot:"Core", compositions:[{cost:210,supply:1}], upgrades:[] },
  sentry:   { name:"Sentry", slot:"Support", compositions:[{cost:130,supply:1}], upgrades:[] },
  ht:       { name:"High Templar", slot:"Support", compositions:[{cost:130,supply:1}], upgrades:[], tags:["PSIONIC"] },
  twilight: { name:"Twilight Templar", slot:"Support", compositions:[{cost:230,supply:1}], upgrades:[] },
  stalker:  { name:"Stalker", slot:"Elite", compositions:[{cost:160,supply:1}], upgrades:[] },
  immortal: { name:"Immortal", slot:"Elite", compositions:[{models:1,cost:280,supply:2}], upgrades:[], tags:["MECHANICAL"] },
  praetor:  { name:"Praetor Guard", slot:"Elite", compositions:[{cost:260,supply:2}], upgrades:[] }
};

// Пулы основ командира (§2.2), цены указаны с полевым званием (+50)
const COMMANDER_POOLS = {
  taf:{ line:[["marine",220],["marauder",210],["medic",170]], heavy:[["goliath",230],["siege_tank",270]] },
  rr:{ line:[["marine",220],["marauder",210],["rr_marine",280],["medic",170]], heavy:[["goliath",230],["siege_tank",270]] },
  nova:{ line:[["marine",220],["marauder",210],["nova_marauder",280],["medic",170]], heavy:[["goliath",230],["siege_tank",270]] },
  zs:{ line:[["zergling",200],["swarmling",260],["roach",220],["vile",240],["corpser",270],["ravager",210],["queen",190],["defiler",180]],
       heavy:[["raptor",260],["hydralisk",190]] },
  ks:{ line:[["zergling",200],["swarmling",260],["roach",220],["vile",240],["corpser",270],["ravager",210]],
       heavy:[["raptor",260],["hydralisk",190],["ks_raptor",280]] },
  zag:{ line:[["zergling",200],["swarmling",260],["roach",220],["vile",240],["corpser",270],["ravager",210],["vileling",230],["queen",190],["defiler",180]],
        heavy:[["raptor",260],["hydralisk",190]] },
  daelaam:{ line:[["zealot",220],["adept",210],["sentry",180],["ht",180]], heavy:[["stalker",210],["immortal",330]] },
  khalai:{ line:[["zealot",220],["adept",210]], heavy:[["stalker",210],["immortal",330],["praetor",310]] },
  nerazim:{ line:[["zealot",220],["adept",210],["watchers",260]], heavy:[["stalker",210],["immortal",330]] },
  templar:{ line:[["zealot",220],["adept",210],["sentry",180],["ht",180],["twilight",280]], heavy:[["stalker",210],["immortal",330]] }
};

// §4.2 Таблицы юнитов (для генератора и рендера)
const UNIT_TABLES = [
  { race:"terran", slot:"Core", factions:["taf"], rows:[["1–3","marine"],["4–6","marauder"]] },
  { race:"terran", slot:"Core", factions:["rr"], rows:[["1–2","marine"],["3–4","marauder"],["5–6","rr_marine"]] },
  { race:"terran", slot:"Core", factions:["nova"], rows:[["1–2","marine"],["3–4","marauder"],["5–6","nova_marauder"]] },
  { race:"terran", slot:"Elite", factions:"all", rows:[["1–3","goliath"],["4–6","siege_tank"]] },
  { race:"terran", slot:"Support", factions:"all", rows:[["1–3","medic"],["4–6","raven"]] },

  { race:"zerg", slot:"Core", factions:["zs","ks"], rows:[["1","zergling"],["2","swarmling"],["3","roach"],["4","vile"],["5","corpser"],["6","ravager"]] },
  { race:"zerg", slot:"Core", factions:["zag"], rows:[["1","zergling"],["2","swarmling"],["3","roach"],["4","vile"],["5","corpser"],
    ["6",{reroll:[["1–3","ravager"],["4–6","vileling"]]}]] },
  { race:"zerg", slot:"Elite", factions:["zs","zag"], rows:[["1–3","raptor"],["4–6","hydralisk"]] },
  { race:"zerg", slot:"Elite", factions:["ks"], rows:[["1–2","raptor"],["3–4","hydralisk"],["5–6","ks_raptor"]] },
  { race:"zerg", slot:"Support", factions:"all", rows:[["1–2","queen"],["3–4","defiler"],["5–6","bile_launcher"]] },

  { race:"protoss", slot:"Core", factions:["daelaam","khalai","templar"], rows:[["1–3","zealot"],["4–6","adept"]] },
  { race:"protoss", slot:"Core", factions:["nerazim"], rows:[["1–2","zealot"],["3–4","adept"],["5–6","watchers"]] },
  { race:"protoss", slot:"Elite", factions:["daelaam","nerazim","templar"], rows:[["1–3","stalker"],["4–6","immortal"]] },
  { race:"protoss", slot:"Elite", factions:["khalai"], rows:[["1–2","stalker"],["3–4","immortal"],["5–6","praetor"]] },
  { race:"protoss", slot:"Support", factions:["daelaam","khalai","nerazim"], rows:[["1–3","sentry"],["4–6","ht"]] },
  { race:"protoss", slot:"Support", factions:["templar"], rows:[["1–2","sentry"],["3–4","ht"],["5–6","twilight"]] }
];

// Приложение Б: тактические карты {газ, слоты, Unique}
const CARDS = {
  barracks:{name:"Barracks",race:"terran",gas:30,slots:[["Core",1]]},
  barracks_proxy:{name:"Barracks (Proxy)",race:"terran",gas:40,slots:[["Core",2]],unique:1},
  barracks_techlab:{name:"Barracks (Tech Lab)",race:"terran",gas:40,slots:[["Core",1],["Elite",1]],unique:1},
  supply_depot:{name:"Supply Depot",race:"terran",gas:40,slots:[["Core",1],["Elite",1],["Hero",1]],unique:1},
  factory:{name:"Factory",race:"terran",gas:35,slots:[["Elite",2]]},
  factory_techlab:{name:"Factory (Tech Lab)",race:"terran",gas:40,slots:[["Elite",2]],unique:1},
  engineering_bay:{name:"Engineering Bay",race:"terran",gas:25,slots:[["Core",1]]},
  armory:{name:"Armory",race:"terran",gas:30,slots:[["Elite",1]]},
  academy:{name:"Academy",race:"terran",gas:40,slots:[["Support",2]],unique:1},
  orbital_command:{name:"Orbital Command",race:"terran",gas:25,slots:[["Core",1]],unique:1},
  dropship:{name:"Dropship",race:"terran",gas:35,slots:[["Core",1],["Support",1]],unique:1},
  vanadium:{name:"Vanadium Plating",race:"terran",gas:25,slots:[["Support",1]]},

  spawning_pool:{name:"Spawning Pool",race:"zerg",gas:25,slots:[["Core",1]]},
  six_pool:{name:"Spawning Pool (Six Pool)",race:"zerg",gas:35,slots:[["Core",2]],unique:1},
  roach_warren:{name:"Roach Warren",race:"zerg",gas:25,slots:[["Core",1]]},
  hydralisk_den:{name:"Hydralisk Den",race:"zerg",gas:30,slots:[["Elite",2]]},
  evolution_chamber:{name:"Evolution Chamber",race:"zerg",gas:25,slots:[["Core",1]]},
  hatchery:{name:"Hatchery",race:"zerg",gas:30,slots:[["Support",1]]},
  lair:{name:"Lair",race:"zerg",gas:35,slots:[["Core",1],["Elite",1]],unique:1},
  overseer:{name:"Overseer",race:"zerg",gas:25,slots:[["Support",1]],unique:1},
  overlord:{name:"Overlord",race:"zerg",gas:35,slots:[["Core",1],["Elite",1],["Hero",1]],unique:1},
  cocoon:{name:"Cocoon",race:"zerg",gas:30,slots:[["Elite",1]],unique:1},
  defiler_mound:{name:"Defiler Mound",race:"zerg",gas:35,slots:[["Elite",1],["Support",1]],unique:1},
  creep_accel:{name:"Accelerating Creep",race:"zerg",gas:0,slots:[],unique:1,creep:1},
  creep_malignant:{name:"Malignant Creep",race:"zerg",gas:10,slots:[],unique:1,creep:1,note:"Kerrigan's Swarm"},
  creep_reactive:{name:"Reactive Creep",race:"zerg",gas:10,slots:[],unique:1,creep:1,note:"Zagara's Swarm"},

  gateway:{name:"Gateway",race:"protoss",gas:25,slots:[["Core",1]]},
  warp_gate:{name:"Warp Gate",race:"protoss",gas:40,slots:[["Core",2]],unique:1},
  gate_chrono:{name:"Gate Chronoboosted",race:"protoss",gas:35,slots:[["Core",1],["Elite",1]],unique:1},
  observer:{name:"Observer",race:"protoss",gas:25,slots:[["Support",1]],unique:1},
  nexus:{name:"Nexus",race:"protoss",gas:40,slots:[["Core",2]],unique:1},
  overcharged_nexus:{name:"Overcharged Nexus",race:"protoss",gas:35,slots:[["Core",1],["Elite",1]],unique:1},
  power_field:{name:"Power Field",race:"protoss",gas:40,slots:[["Core",1],["Elite",1],["Hero",1]],unique:1},
  forge:{name:"Forge",race:"protoss",gas:30,slots:[["Elite",1]]},
  warp_prism:{name:"Warp Prism",race:"protoss",gas:35,slots:[["Core",2]],unique:1},
  twilight_council:{name:"Twilight Council",race:"protoss",gas:40,slots:[["Support",1],["Elite",1]],unique:1},
  robotics:{name:"Robotics Facility",race:"protoss",gas:35,slots:[["Elite",2]]},
  void_seeker:{name:"Void Seeker",race:"protoss",gas:40,slots:[["Core",1]],unique:1,note:"Nerazim"},
  templar_archives:{name:"Templar Archives",race:"protoss",gas:40,slots:[["Support",2]],unique:1}
};

// §4.3 Таблицы тактических карт
const CARD_TABLES = [
  { race:"terran", group:"Группа 1–3 · Производство", rows:[["1","barracks"],["2","barracks_proxy"],["3","barracks_techlab"],["4","factory"],["5","factory_techlab"],["6","armory"]] },
  { race:"terran", group:"Группа 4–6 · Поддержка", rows:[["1","engineering_bay"],["2","academy"],["3","orbital_command"],["4","supply_depot"],["5","dropship"],["6","vanadium"]] },
  { race:"zerg", group:"Группа 1–3 · Выводок", rows:[["1","spawning_pool"],["2","six_pool"],["3","roach_warren"],["4","hydralisk_den"],["5","cocoon"],["6","defiler_mound"]] },
  { race:"zerg", group:"Группа 4–6 · Инфраструктура", rows:[["1","evolution_chamber"],["2","hatchery"],["3","lair"],["4","overseer"],["5","overlord"],["6",{reroll:[["1–3","hatchery"],["4–6","lair"]]}]] },
  { race:"protoss", group:"Группа 1–3 · Врата", rows:[["1","gateway"],["2","warp_gate"],["3","gate_chrono"],["4","warp_prism"],["5","nexus"],["6","overcharged_nexus"]] },
  { race:"protoss", group:"Группа 4–6 · Технологии", rows:[["1","forge"],["2","robotics"],["3","observer"],["4","twilight_council"],["5","power_field"],
    ["6",{special:"archives",options:[["1–3","templar_archives"],["4–6","void_seeker"]],fallback:"templar_archives"}]] }
];

// ---------- Контент разделов ----------

const SECTIONS = [
{ id:"sec-0", num:"00", title:"Источники и приоритет", blocks:[
  {type:"p",html:"<b>База:</b> StarCraft TMG Core Rules, FAQ v1.3 (11.11.2026), карточки юнитов и фракций W1–W3, Cost Table 09.10.2026. Всё, что касается командира, Реноуна, черт, реквизиции, Арсенала, Гостя, ветеранства, шрамов и андердога, — фанатский слой. Официальные правила боя не изменяются, кроме прямо оговорённых мест."},
  {type:"p",html:"<b>Приоритет при конфликте:</b> FAQ → Core Rules → карточка юнита/фракции → Cost Table → этот документ."},
  {type:"p",html:"<b>Цены:</b> только Cost Table 09.10.2026. Quick Reference в рулбуке устарел (Barracks 25→30, Academy 35→40, Nexus 35→40, Twilight Council 45→40, Hydralisk Den 35→30, Zergling 12: 180→150, Raynor 250→280 и др.)."},
  {type:"p",html:"<b>Чтение карт:</b> «increase [characteristic] by 1» означает улучшение (Kinetic Foam, Creep Speed, Veteran of Tarsonis). Для Target Number это снижение порога. TN не лучше 2+ и не хуже 6+; натуральные 6 и 1 всегда успех/провал."},
  {type:"p",html:"<b>Теги фракций:</b> все Faction Tags карты должны присутствовать на Faction Card. Именные герои несут только тег расы и легальны в любой фракции своей расы. Сабфракционный тег несут один уникальный юнит и, у части фракций, одна тактическая карта (Приложение В)."},
  {type:"p",html:"<b>Приоритет перед боем:</b> кампания использует ролл-офф по Core Rules. Вариант Organised Play («меньше газа → меньше минералов») — опциональный модуль §13."},
  {type:"note",title:"Импорт в Google Docs",html:"Нажмите «Для Docs» в шапке — документ скопируется с форматированием и всеми таблицами всех рас. Вставьте в пустой Google Doc (Ctrl+V). Либо «Печать» → «Сохранить как PDF». Кнопка «Все расы» разворачивает вкладки, если нужно читать без переключений."},
  {type:"h4",text:"Changelog v1.3"},
  {type:"list",items:[
    "Именные герои доступны любой фракции своей расы (только тег расы).",
    "Hero-слот зарезервирован под Гостя; Air-слоты не компенсируются и пустуют до релиза авиации.",
    "Гость без наценки, но с Контрактом и немеханической ценой (§6).",
    "Тяжёлый штаб: техника и Elite-юниты могут быть командиром; потолок основы 350; 2 стартовые черты.",
    "Уточнено определение таблицы черт (§2.5) и порядок стартовых апгрейдов (§3)."
  ]}
]},

{ id:"sec-1", num:"01", title:"Паспорт кампании и лестница", blocks:[
  {type:"p",html:"10 боёв, ~2 партии в неделю, 6 недель. 1v1 или лига 2–9 игроков. Победа — по Очкам Славы."},
  {type:"h4",text:"Лестница боёв"},
  {type:"table",head:["Бой","Минералы","Газ","Стол","Масштаб миссий"],mark:[3,5,7,9],rows:[
    ["1","600","60","36×36","Skirmish"],["2","750","75","36×36","Skirmish"],
    ["3","900","90","36×36","Skirmish"],["4","1000","100","36×36","Skirmish"],
    ["5","1200","120","36×36","Skirmish"],["6","1350","135","36×54","Standard"],
    ["7","1500","150","36×54","Standard"],["8","1650","165","36×54","Standard"],
    ["9","1800","180","36×54","Standard"],["10","2000","200","36×54","Standard"]
  ]},
  {type:"p",html:"Выделенные строки — официальные якоря Archon (1000 / 1350 / 1650 / 2000). Газ = 10% потолка минералов."},
  {type:"p",html:"<b>Потолок минералов</b> — максимум суммарной стоимости ростера (юниты + апгрейды + полевое звание + Гость). Ростер выставляется целиком, скамейки нет. Faction Card фиксируется на всю кампанию. Состав ростера меняется только через реквизицию."}
]},

{ id:"sec-2", num:"02", title:"Командир", blocks:[
  {type:"p",html:"Именные персонажи запрещены в ростере на постоянной основе. Варлорд один, создаётся генератором, не меняется."},
  {type:"h4",text:"2.1 · Класс и основа"},
  {type:"p",html:"Перед броском основы игрок объявляет класс:"},
  {type:"table",head:["Класс","Пул основ","Стартовые черты"],rows:[
    ["Линейный штаб","юниты Core и Support","1"],
    ["Тяжёлый штаб","юниты Elite","2"]
  ]},
  {type:"p",html:"Если в выбранном классе нет ни одного легального юнита — автоматический откат к другому классу, без штрафа."},
  {type:"p",html:"<b>Легальная основа:</b> не-Hero юнит, легальный для вашей Faction Card по тегам, без тега Flying, со Speed не «−». Берётся минимальный Composition Option из прайса. UNIQUE-варианты (Praetor Guard, Kerrigan Swarm Raptor, Twilight Templar) допустимы."},
  {type:"p",html:"<b>Слоты:</b> командирский юнит занимает свой обычный Army Slot в количестве, равном стартовому Supply (§9.1.6 Core Rules). Никаких льгот. Танк-командир Supply 2 съедает два Elite-слота — это и есть цена тяжёлого штаба."},
  {type:"p",html:"<b>Полевое звание:</b> +50 минералов — плата за персону, черты, Реноун и клятву."},
  {type:"p",html:"<b>Потолок стоимости:</b> основа + 50 ≤ 350. Не влезает — переброс основы."},
  {type:"p",html:"<b>Апгрейд основы:</b> один случайный апгрейд, если он есть и влезает в бюджет боя."},
  {type:"p",html:"Командир обязан выставляться на стол не позже 3-го раунда, иначе −1 Реноун за бой. Черты действуют на командирский юнит; «эта модель» — только на персону."},
  {type:"note",html:"Исключение Flying и Speed «−» существует потому, что командир обязан уметь держать маркеры и маневрировать: отсекаются Raven и Bile Launcher."},

  {type:"h4",text:"2.2 · Пул основ по фракциям"},
  {type:"p",html:"Стоимость указана с полевым званием (+50). Тяжёлый штаб доступен, только если Elite-слотов хватает после выбора тактических карт (§3, шаг 2)."},
  {type:"tabs",panes:[
    {race:"terran",title:"Терраны",blocks:[{type:"table",title:"Основы командира · цены с +50",head:["Фракция","Линейный штаб","Тяжёлый штаб"],rows:[
      ["Terran Armed Forces","Marine 220 · Marauder 210 · Medic 170","Goliath 230 · Siege Tank 270"],
      ["Raynor's Raiders","Marine 220 · Marauder 210 · Raynor's Raider 280 · Medic 170","Goliath 230 · Siege Tank 270"],
      ["Nova Covert Ops","Marine 220 · Marauder 210 · Spec Ops Marauder 280 · Medic 170","Goliath 230 · Siege Tank 270"]]}]},
    {race:"zerg",title:"Зерги",blocks:[{type:"table",title:"Основы командира · цены с +50",head:["Фракция","Линейный штаб","Тяжёлый штаб"],rows:[
      ["Zerg Swarm","Zergling 200 · Swarmling 260 · Roach 220 · Vile 240 · Corpser 270 · Ravager 210 · Queen 190 · Defiler 180","Raptor 260 · Hydralisk 190"],
      ["Kerrigan's Swarm","Zergling 200 · Swarmling 260 · Roach 220 · Vile 240 · Corpser 270 · Ravager 210","Raptor 260 · Hydralisk 190 · Kerrigan Swarm Raptor 280"],
      ["Zagara's Swarm","Zergling 200 · Swarmling 260 · Roach 220 · Vile 240 · Corpser 270 · Ravager 210 · Vileling 230 · Queen 190 · Defiler 180","Raptor 260 · Hydralisk 190"]]}]},
    {race:"protoss",title:"Протоссы",blocks:[{type:"table",title:"Основы командира · цены с +50",head:["Фракция","Линейный штаб","Тяжёлый штаб"],rows:[
      ["Daelaam","Zealot 220 · Adept 210 · Sentry 180 · High Templar 180","Stalker 210 · Immortal 330"],
      ["Khalai","Zealot 220 · Adept 210","Stalker 210 · Immortal 330 · Praetor Guard 310"],
      ["Nerazim","Zealot 220 · Adept 210 · Nerazim Watchers 260","Stalker 210 · Immortal 330"],
      ["Templar Caste","Zealot 220 · Adept 210 · Sentry 180 · High Templar 180 · Twilight Templar 280","Stalker 210 · Immortal 330"]]}]}
  ]},

  {type:"h4",text:"2.3 · Происхождение (d6)"},
  {type:"tabs",panes:[
    {race:"terran",title:"Терраны",blocks:[{type:"table",id:"tbl-origin-terran",dice:"row",head:["d6","Происхождение","Эффект"],rows:[
      ["1","Ветеран Тарсониса","<k>PASSIVE</k> Supply +1 только для контроля/оспаривания маркеров и выполнения задач"],
      ["2","Мобилизованный колонист","+1\" к дистанции при Deploy этого юнита"],
      ["3","Ресциализованный","Раз за бой: одна своя <k>ACTIVE</k> ценой 1 ресурс — бесплатно, карту не истощать"],
      ["4","Техник-самоучка","<k>ACTIVE</k> Movement, 0: <k>HEAL(1)</k> себе"],
      ["5","Связист","<k>REACTION</k> когда вы забираете First Player Marker, этот юнит делает Move 2\" вне лимита действий"],
      ["6","Наёмник Тирадора","+1 Реноун за бой, если юнит выжил"]]}]},
    {race:"zerg",title:"Зерги",blocks:[{type:"table",id:"tbl-origin-zerg",dice:"row",head:["d6","Происхождение","Эффект"],rows:[
      ["1","Выводок Чара","<k>PASSIVE</k> +1 Speed, пока юнит <k>ON CREEP</k>"],
      ["2","Первичная кровь","<k>PASSIVE</k> первое Close Combat оружие получает <k>PRECISION(1)</k>"],
      ["3","Матка выводка","Раз за раунд: −1 BM к стоимости своей <k>ACTIVE</k> (min 0)"],
      ["4","Туннельный выводок","Раз за бой игнорирует штраф Disengage"],
      ["5","Пожиратель падали","+1 Реноун, если уничтожил ≥1 вражеского Supply в Combat Phase"],
      ["6","Хитиновый мутант","+1 HP этому юниту"]]}]},
    {race:"protoss",title:"Протоссы",blocks:[{type:"table",id:"tbl-origin-protoss",dice:"row",head:["d6","Происхождение","Эффект"],rows:[
      ["1","Закалённый на Айуре","+1 Shield этому юниту"],
      ["2","Изгнанник Неразим","Раз за раунд: Evade Roll против первой дальней атаки по юниту"],
      ["3","Пурификатор","Не получает шрамов; после уничтожения возвращается без штрафа"],
      ["4","Тал'дарим","+1 Реноун за бой с успешным Charge"],
      ["5","Хранитель памяти","Раз за бой перебросить свой S Die"],
      ["6","Каста Храмовников","Открывает таблицу D независимо от тега"]]}]}
  ]},
  {type:"p",html:"Если происхождение дублирует эффект черты — черта перебрасывается."},

  {type:"h4",text:"2.4 · Имя и звание"},
  {type:"p",html:"Косметика, фиксируется в листе ростера навсегда. Три броска d6."},
  {type:"tabs",panes:[
    {race:"terran",title:"Терраны",blocks:[{type:"table",id:"tbl-name-terran",dice:"name",head:["d6","Имя","Позывной","Звание"],rows:[
      ["1","Дэн","«Гвоздь»","Капрал"],["2","Марла","«Пепел»","Сержант"],
      ["3","Кайл","«Свинцовый»","Лейтенант"],["4","Одри","«Тарсонец»","Коммандер"],
      ["5","Ренцо","«Ржавый»","Бригадир"],["6","Вита","«Тихий»","«Майор без портфеля»"]]}]},
    {race:"zerg",title:"Зерги",blocks:[{type:"table",id:"tbl-name-zerg",dice:"name",head:["d6","Корень","Суффикс","Титул"],rows:[
      ["1","Зар'","-так","Вожак стаи"],["2","Крел'","-зак","Наседка"],
      ["3","Сши'","-мур","Матка выводка"],["4","Мок'","-кил","Пожиратель"],
      ["5","Гхал'","-раш","Теневой вожак"],["6","Тен'","-нок","Голос Роя"]]}]},
    {race:"protoss",title:"Протоссы",blocks:[{type:"table",id:"tbl-name-protoss",dice:"name",head:["d6","Имя","Эпитет","Титул"],rows:[
      ["1","Тэлин","«Клинок Айура»","Претор"],["2","Варун","«Тень Шакураса»","Экзекутор"],
      ["3","Сэлас","«Последний из касты»","Хранитель"],["4","Ириан","«Хранитель Кхалы»","Клинок"],
      ["5","Кораан","«Безмолвный»","Смотритель"],["6","Мэрет","«Опалённый»","Безымянный иерарх"]]}]}
  ]},

  {type:"h4",text:"2.5 · Реноун и черты"},
  {type:"table",title:"Реноун за бой · максимум 5",head:["Реноун","Условие"],rows:[
    ["+1","участие в бою"],["+1","командирский юнит выжил"],
    ["+1","уничтожено ≥2 вражеского Supply"],
    ["+1","командирский юнит контролирует маркер в конце боя"],["+1","вы победили"]
  ]},
  {type:"p",html:"<b>Покупка черты:</b> 4 Реноуна. Бросок d6 → таблица, затем d6 → черта. Дубли и уже имеющееся — перебрасывать. Доплата: +2 — выбрать таблицу; +4 — выбрать конкретную черту. Максимум 6 черт; после потолка Реноун тратится на ветеранские апгрейды и ремонт."},
  {type:"p",html:"<b>Определение таблицы:</b> d6 → 1–2 A, 3–4 B, 5–6 C. Если доступна D: 1–2 A, 3–4 B, 5 C, 6 D."},
  {type:"p",html:"<b>Доступ:</b> A, B, C — всем. D — если у основы есть тег PSIONIC или MECHANICAL, либо происхождение «Каста Храмовников». Стоимость в ресурсе оплачивается CP/BM/PE истощением карты или жетоном ОР. Ограничения Core Rules соблюдаются: одна Reaction на активацию, именованная способность раз за раунд на юнит, ключевые слова не стакаются."},
  {type:"table",id:"tbl-trait-a",dice:"row",title:"A · Командование",head:["d6","Черта"],rows:[
    ["1","FIELD PROMOTION. <k>PASSIVE</k> Supply +1 только для контроля/оспаривания маркеров и задач"],
    ["2","GO! GO! GO! <k>ACTIVE</k> Movement, 1 — Move 2\" вне лимита действий"],
    ["3","RALLY POINT. <k>ACTIVE</k> Movement, 1, раз за бой: немедленно забрать First Player Marker"],
    ["4","FIELD COMMS. <k>PASSIVE</k>, раз за раунд: первая Special Ability дружественного юнита в 6\" costing ресурс — стоимость −1 (min 0)"],
    ["5","TRIAGE. <k>REACTION</k> 1 когда дружественный юнит в 4\" получает DEBUFF — снять с него все DEBUFF"],
    ["6","REQUISITION AUTHORITY. <k>PASSIVE</k>, раз за бой: вернуть одну истощённую не-Unique тактическую карту в Ready"]]},
  {type:"table",id:"tbl-trait-b",dice:"row",title:"B · Огневая мощь",head:["d6","Черта"],rows:[
    ["1","MARKED FOR DEATH. <k>ACTIVE</k> Assault, 1 — первое дальнее оружие получает <k>CRITICAL HIT(1)</k>"],
    ["2","CALLED SHOT. <k>ACTIVE</k> Assault, 1 — первое оружие получает <k>PRECISION(2)</k>"],
    ["3","OVERCHARGE. <k>ACTIVE</k> Assault, 1 — первое дальнее оружие получает <k>ANTI-EVADE(2)</k>"],
    ["4","SUPPRESSING FIRE. <k>REACTION</k> 1 — враг, объявивший Charge по дружественному юниту в 8\", получает <k>DEBUFF Speed(2)</k>"],
    ["5","STEADY AIM. <k>PASSIVE</k> пока юнит Stationary, первое дальнее оружие получает <k>PRECISION(1)</k>"],
    ["6","BURST DRILL. <k>PASSIVE</k> первое дальнее оружие получает <k>BURST FIRE 6\"(1)</k>"]]},
  {type:"table",id:"tbl-trait-c",dice:"row",title:"C · Живучесть",head:["d6","Черта"],rows:[
    ["1","REINFORCED PLATING. <k>PASSIVE</k> <k>TOUGH(1)</k> на первом Armour Roll каждой активации"],
    ["2","EVASIVE MANOEUVRES. <k>REACTION</k> 1 — перед своим Armour Roll юнит получает <k>DODGE(2)</k>"],
    ["3","FIELD MEDIC. <k>ACTIVE</k> Movement, 1 — <k>HEAL(2)</k> себе"],
    ["4","REACTIVE SHIELDS. <k>PASSIVE</k>, раз за раунд: Evade Roll против первой дальней атаки по юниту"],
    ["5","SMOKE SCREEN. <k>ACTIVE</k> Movement, 1 — <k>HIDDEN</k> до следующего своего действия"],
    ["6","LAST STAND. <k>PASSIVE</k> пока в юните одна модель, Armour улучшается на 1 (не лучше 2+)"]]},
  {type:"table",id:"tbl-trait-d",dice:"row",title:"D · Спецсредства",head:["d6","Черта"],rows:[
    ["1","OVERLOAD. <k>ACTIVE</k> Assault, 1 — враг в 8\" получает <k>NON-LETHAL DAMAGE(2)</k>"],
    ["2","SHIELD MATRIX. <k>REACTION</k> 1 — Attack Pool по дружественному юниту в 4\" уменьшается на 1 куб"],
    ["3","BLINK. <k>ACTIVE</k> Movement, 1 — <k>PLACE(6)</k>"],
    ["4","SENSOR SWEEP. <k>ACTIVE</k> Movement, 0 — Faction Indicator; враги в 6\" от него теряют <k>HIDDEN</k>"],
    ["5","REPAIR BEAM. <k>ACTIVE</k> Movement, 1 — до 2 дружественных юнитов в 6\" получают <k>HEAL(1)</k>"],
    ["6","REACTIVE ARMOUR. <k>PASSIVE</k>, раз за раунд: Total Damage по этому юниту −1 (min 0)"]]},
  {type:"p",html:"<b>Ранги (косметика):</b> 0–1 черт — Новобранец; 2–3 — Ветеран; 4–5 — Герой; 6 — Легенда."},

  {type:"h4",text:"2.6 · Клятва"},
  {type:"p",html:"Одна активная, бросок d6 при создании. Выполнение: бесплатный бросок черты + 2 Реноуна, затем бросается новая клятва."},
  {type:"table",id:"tbl-oath",dice:"row",title:"Клятвы · d6",head:["d6","Клятва","Цель"],rows:[
    ["1","Дуэль","уничтожить вражеский командирский юнит"],
    ["2","Не отступать","3 боя подряд без Disengage командирским юнитом"],
    ["3","Захват","контролировать центральный маркер в конце 3 боёв"],
    ["4","Мясорубка","уничтожить командирским юнитом суммарно 10 вражеского Supply"],
    ["5","Выжить","не быть уничтоженным 4 боя подряд"],
    ["6","Против сильнейшего","победить, когда ваш ростер дешевле вражеского на 150+ минералов"]]},

  {type:"h4",text:"2.7 · Выбыл из строя"},
  {type:"p",html:"Бросок d6, если командирский юнит уничтожен."},
  {type:"table",id:"tbl-oia",dice:"row",title:"Выбыл из строя · d6",head:["d6","Результат"],rows:[
    ["1","<b>Гибель.</b> Генерируется новый командир по §2, наследует половину Реноуна (округляя вниз). Имя и клятва теряются"],
    ["2","<b>Тяжёлое ранение:</b> следующий бой юнит начинает с <k>NON-LETHAL DAMAGE(2)</k> и −1 Speed"],
    ["3","<b>Шрам:</b> −1 Speed до ремонта"],
    ["4","<b>Контузия:</b> в следующем бою юнит не может использовать Active-способности в 1-м раунде"],
    ["5","<b>Эвакуация:</b> без последствий, −2 Реноуна"],
    ["6","<b>Закалённый:</b> без последствий, +1 Реноун"]]},
  {type:"p",html:"Переброс — 3 Реноуна. Один раз за кампанию результат «1» можно конвертировать в «2» за 5 Реноуна. Ремонт — 20 минералов из бюджета боя или 3 Реноуна. NON-LETHAL DAMAGE не удаляет модели — это гандикап, а не скрытая потеря отряда."}
]},

{ id:"sec-3", num:"03", title:"Стартовая генерация", blocks:[
  {type:"p",html:"Бюджет боя 1: 600 минералов / 60 газа. Все броски при свидетеле."},
  {type:"deflist",items:[
    ["Фракция","Выбрать расу и Faction Card. Фиксируется навсегда."],
    ["Арсенал","Бросить 3 случайные легальные тактические карты (§4.3) — это пул разблокированного. Затем выбрать, какие карты выставляются в бой, в пределах газа. Слоты дают только выставленные карты. Для зергов отдельно и обязательно — Creep-карта (выбирается, не бросается, её цена платится из газа; Zerg Swarm может взять только Accelerating Creep за 0)."],
    ["Командир","Объявить класс (§2.1) → бросить основу среди легальных, влезающих в свободные слоты → минимальный состав → +50 → проверка потолка 350 → один случайный апгрейд, если влезает. Затем происхождение → имя → звание → стартовые черты (1 или 2) → клятва."],
    ["Реквизиция","Число бросков по полной стоимости командира (таблица ниже). На старте апгрейды реквизиционных юнитов не бросаются: весь остаток минералов уходит в шаг 5. Процедура апгрейдов из §4 применяется при послебоевой реквизиции."],
    ["Остаточная реквизиция","Пока остаётся ≥10 минералов: случайный юнит ростера + случайный отсутствующий апгрейд; влезает — покупаете. Максимум 10 попыток."],
    ["Рероллы на создании","2. Один «командирский» (класс / основа / состав / происхождение / черта), один любой."]
  ]},
  {type:"table",title:"Броски реквизиции",head:["Стоимость командира","Броски"],rows:[
    ["≤ 190","1 гарантированный Core + 3 случайных"],
    ["191–230","1 Core + 2"],
    ["231–280","1 Core + 1"],
    ["281+","1 Core + 0"]
  ]},
  {type:"h4",text:"Стоп-правила"},
  {type:"list",items:[
    "Бросок не влезает в бюджет → 3 попытки → бросок сгорает. Неиспользованные броски не переносятся.",
    "Бросок не влезает в свободные слоты → берётся максимальный влезающий состав; если ни один не влезает — переброс юнита.",
    "Свободных слотов нет вообще → бросок юнита превращается в бросок тактической карты.",
    "Гарантированный Core-бросок при отсутствии свободного Core-слота → бросок тактической карты, дающей Core. Выпала и влезла в газ — Core-бросок выполняется; иначе сгорает.",
    "UNIQUE-юнит уже в ростере → переброс.",
    "Боеспособность: в ростере всегда ≥1 юнит с оружием и ≥1 юнит с Current Supply ≥1. Иначе переброс."
  ]},
  {type:"note",html:"Слоты командира — жёсткое ограничение при выборе карт в каждом бою: обязан выставлять набор, вмещающий командира, даже в ущерб другим картам. Газ и Арсенал только растут, поэтому выполнимость сохраняется."}
]},

{ id:"sec-4", num:"04", title:"Процедура броска", blocks:[
  {type:"h4",text:"4.1 · Юнит"},
  {type:"p",html:"Слот → юнит → состав → апгрейды."},
  {type:"list",items:[
    "<b>Слот</b> — случайно среди свободных Core / Elite / Support, взвешенно по числу свободных слотов. Hero и Air в броске не участвуют никогда: Hero зарезервирован под Гостя, Air пуст до релиза авиации.",
    "<b>Юнит</b> — по таблице слота вашей фракции (§4.2).",
    "<b>Состав</b> — случайно среди Composition Options из прайса. Диапазоны Supply Profile на карте — это падение Supply от потерь, а не варианты покупки.",
    "<b>Апгрейды</b> — по одному случайному, пока хватает минералов. SPECIALIST — не более одного такого на модель, одинаковые не дублируются."
  ]},
  {type:"h4",text:"4.2 · Таблицы юнитов"},
  {type:"auto-unit-tables"},
  {type:"note",title:"Кампейн-заметки",html:"Bile Launcher имеет Speed «−»: без Burrow Ambush он деплоится вплотную к краю и почти не играет. Это не баг формата. Swarmling (18 моделей, Supply 1) конкурирует с обычным Zergling (18 моделей, Supply 2) — законный «плохой ролл». Air-слот в таблицах отсутствует намеренно."},
  {type:"h4",text:"4.3 · Таблицы тактических карт"},
  {type:"p",html:"Бросок d6 дважды: сначала группа (1–3 первая, 4–6 вторая), затем карта. Результат, уже имеющийся в Арсенале, перебрасывается. Карта с нелегальным сабфракционным тегом перебрасывается. Creep-карты в броске не участвуют."},
  {type:"auto-card-tables"}
]},

{ id:"sec-5", num:"05", title:"Экономика", blocks:[
  {type:"deflist",items:[
    ["Минералы","Потолок стоимости ростера: юниты + апгрейды + полевое звание + Гость. Растёт по лестнице. Неизрасходованные сгорают."],
    ["Газ","10% потолка. Тратится каждый бой заново на подмножество Арсенала. В минералы не конвертируется, остаток сгорает."],
    ["Арсенал","Пул открытых тактических карт. +1 случайная карта после каждого боя. Дубликаты не выпадают. Лимита на число карт в бою нет — только газ и требование вместить командира."],
    ["Creep-карта","Отдельная, обязательная для зергов, не занимает место в Арсенале, всегда в игре."],
    ["Оперативный Резерв (ОР)","+1 жетон после каждого боя, максимум 5. В начале боя все жетоны готовы. Жетон тратится вместо истощения карты для оплаты 1 CP/BM/PE. Не более 1 жетона за раунд. Восстанавливаются после боя."]
  ]}
]},

{ id:"sec-6", num:"06", title:"Гость — именной герой на один бой", blocks:[
  {type:"p",html:"Hero-слот существует именно для этого."},
  {type:"h4",text:"6.1 · Правила вызова"},
  {type:"list",items:[
    "Цена: прайсовая стоимость, без наценки. Платится из бюджета боя.",
    "Слот: 1 Hero-слот. Все именные — Supply 1.",
    "Легальность: именные несут только тег расы, поэтому доступны любой фракции своей расы. Terran Armed Forces может вызвать Raynor или Nova; Zerg Swarm — Kerrigan или Zagara; Daelaam — Artanis, Zeratul или Tassadar.",
    "Если Hero-слота на Faction Card нет (TAF, Zerg Swarm, Daelaam), нужна тактическая карта с Hero: Supply Depot / Overlord / Power Field.",
    "Nova: только один режим в армии (Battle Preparation).",
    "Объявляется при раскрытии ростера, до драфта.",
    "Лимит: 3 вызова за кампанию, не более 1 за бой."
  ]},
  {type:"h4",text:"6.2 · Неминеральная цена"},
  {type:"list",items:[
    "Оппонент получает +1 Благословение в этом бою, даже если не андердог.",
    "Командир не получает Реноун за победу в этом бою (максимум 4 вместо 5) — слава достаётся Гостю.",
    "Гость не получает Реноун, черт, шрамов и бросков «Выбыл из строя». Уничтожен — просто уничтожен.",
    "Гость не входит в ростер постоянно и не учитывается в клятвах командира."
  ]},
  {type:"h4",text:"6.3 · Контракт — причина его брать"},
  {type:"p",html:"При вызове объявляется Контракт Гостя. Выполнение даёт награду сверх боевых заслуг. Не выполнен — награды нет, штраф сверх §6.2 не начисляется."},
  {type:"table",id:"tbl-contracts",title:"Контракты гостей",head:["Гость","Цена","Контракт","Награда"],rows:[
    ["Jim Raynor","280","«Не бросаем своих»: в конце боя на столе есть ≥1 дружественный юнит с Current Supply 0","+2 Реноуна командиру"],
    ["Nova Stealth","240","«Тихая работа»: уничтожить вражеский юнит дальней атакой, пока Nova имеет HIDDEN или Stationary","бесплатный бросок реквизиции"],
    ["Nova Assault","260","«Прорыв»: Nova совершает успешный Charge и уничтожает ≥1 вражеского Supply в Combat Phase","бесплатный бросок реквизиции"],
    ["Kerrigan","250","«Королева Клинков»: уничтожить Kerrigan ≥3 вражеского Supply за бой","+2 Реноуна командиру"],
    ["Zagara","250","«Рой не останавливается»: ≥2 дружественных юнита выставлены через Infested Drop за бой","бесплатная карта в Арсенал"],
    ["Artanis","270","«Мы стоим как один»: в конце боя Artanis жив и Engaged","+2 Реноуна командиру"],
    ["Zeratul","230","«Из тени»: уничтожить вражеский юнит Close Combat атакой Zeratul, начавшейся из HIDDEN","бесплатный бросок реквизиции"],
    ["Tassadar","230","«Воля Экзекутора»: разрешить Executor's Will и провести обе помеченные активации","бесплатная карта в Арсенал"]
  ]}
]},

{ id:"sec-7", num:"07", title:"После боя", blocks:[
  {type:"p",html:"Порядок обязателен, броски при свидетеле."},
  {type:"olist",items:[
    "<b>Слава.</b> Зафиксировать VP. Победитель +1 Слава; проигравший +1 реролл; ничья — обоим реролл, Славы нет.",
    "<b>Реквизиция.</b> Случайный юнит по §4 (оба игрока).",
    "<b>Стройка.</b> Случайная тактическая карта в Арсенал.",
    "<b>Опыт командира.</b> Начислить Реноун → купить черты.",
    "<b>ОР.</b> +1 жетон Оперативного Резерва.",
    "<b>Ветеранство и шрамы.</b> По §8.",
    "<b>Лист ростера.</b> Обновить, проверить потолки. Юнит сверх потолка — переброс; если и переброс не влезает — бросок превращается в случайный апгрейд."
  ]}
]},

{ id:"sec-8", num:"08", title:"Ветеранство и шрамы", blocks:[
  {type:"h4",text:"8.1 · Ветеранские апгрейды"},
  {type:"p",html:"Стоимость: 5 Реноуна. Дополнительно один бесплатный апгрейд в конце боёв 4 / 6 / 8 / 10 для любого выжившего юнита. Глобальный лимит на ростер: 3 / 5 / 7 / 9 апгрейдов (бои 1–4 / 5–6 / 7–8 / 9–10). На один юнит — не более 3. Командирский юнит тоже может их получать."},
  {type:"table",id:"tbl-vet",dice:"row",title:"Ветеранский апгрейд · d6",head:["d6","Апгрейд"],rows:[
    ["1","<k>TOUGH(1)</k> на первом Armour Roll каждой активации"],
    ["2","+1 HP"],
    ["3","Первое дальнее оружие получает <k>PRECISION(1)</k>"],
    ["4","Первое Close Combat оружие получает <k>PRECISION(1)</k>"],
    ["5","<k>ACTIVE</k> Movement, 0, раз за бой: <k>HEAL(2)</k> себе"],
    ["6","+1 Supply только для контроля/оспаривания маркеров (лишь для юнитов со стартовым Supply ≤2)"]]},
  {type:"p",html:"Апгрейд, дублирующий уже имеющуюся у юнита способность или ключевое слово, перебрасывается."},
  {type:"h4",text:"8.2 · Шрамы"},
  {type:"p",html:"Бросок d6, если не-командирский юнит уничтожен. Ремонт — 20 минералов из бюджета боя или 3 Реноуна. Андердог снимает все шрамы бесплатно."},
  {type:"table",id:"tbl-scars",dice:"row",title:"Шрамы · d6",head:["d6","Шрам"],rows:[
    ["1–2","ничего"],["3","−1 Speed"],["4","Armour хуже на 1"],
    ["5","начинает бой с <k>NON-LETHAL DAMAGE(2)</k>"],
    ["6","не может использовать Active-способности в 1-м раунде"]]},
  {type:"note",title:"Почему не постоянные потери моделей",html:"Составы в SC TMG фиксированные: «5 морпехов» не существует как Composition Option. Потери переводятся в шрамы и деньги. Это главное конструктивное отличие от 40k-кампаний."}
]},

{ id:"sec-9", num:"09", title:"Андердог", blocks:[
  {type:"h4",text:"9.1 · Определение"},
  {type:"p",html:"Считается перед каждым боем. ΔG — разрыв Славы, ΔM — разрыв стоимости ростеров."},
  {type:"note",title:"Анти-сэндбэггинг",html:"Для сравнения берётся большее из фактической стоимости ростера и «потолок боя − 150». Недотратить минералы, чтобы притвориться слабым, не работает."},
  {type:"table",title:"Тиры андердога",head:["Тир","Условие"],rows:[
    ["I","ΔG = 2, или ΔM ≥ 200, или 2 поражения подряд, или новичок"],
    ["II","ΔG = 3, или (ΔG ≥ 2 и ΔM ≥ 200)"],
    ["III","ΔG ≥ 4, или (ΔG ≥ 3 и ΔM ≥ 300)"]
  ]},
  {type:"p",html:"Если оба подходят по разным критериям — андердог тот, у кого меньше Славы; при равной Славе — у кого дешевле ростер; при полном равенстве андердога нет."},
  {type:"underdog-calc"},
  {type:"h4",text:"9.2 · Бонусы"},
  {type:"table",title:"Бонусы андердога",head:["Бонус","I","II","III"],rows:[
    ["Дополнительный газ на этот бой","+10","+20","+30"],
    ["Рероллы на послебоевые броски","+1","+2","+3"],
    ["Реноун командиру после боя","+1","+2","+3"],
    ["Дополнительная реквизиция","—","+1","+2"],
    ["Выбрать слот для одной реквизиции","—","да","да"],
    ["Выбрать юнит для одной реквизиции","—","—","да"],
    ["Снять все шрамы бесплатно","да","да","да"],
    ["Благословения в бою","1","2","3"],
    ["Приоритет перед драфтом вместо ролл-оффа","—","—","да"]
  ]},
  {type:"p",html:"Лимиты: не более 2 дополнительных юнитов за бой; «выбрать юнит» и «+2 реквизиции» взаимоисключающие. Бонусы боя не меняют потолок ростера."},
  {type:"h4",text:"9.3 · Благословения"},
  {type:"p",html:"Объявляются в начале любого раунда до активаций, действуют до конца раунда, каждое — раз за бой."},
  {type:"table",title:"Благословения",head:["Благословение","Эффект"],rows:[
    ["Emergency Reinforcements","+1 к вашему Supply Pool в этом раунде"],
    ["No Quarter","один дружественный юнит считается с Supply +1 для контроля маркеров"],
    ["Gun 'em Down","дальние оружия одного дружественного юнита получают +1 RoA"],
    ["Impervious to Pain","один дружественный юнит может делать Evade Roll против всех атак"],
    ["Rush the Perimeter","один дружественный юнит получает <k>BUFF Speed(2)</k>"],
    ["Stand Your Ground","один дружественный юнит получает <k>TOUGH(3)</k>, пока оспаривает маркер"],
    ["Seize Control","атаки одного дружественного юнита по врагу, оспаривающему маркер, применяют Surge независимо от тега"],
    ["Rightfully Ours","оружия одного дружественного юнита получают <k>PRECISION(3)</k>"]
  ]},
  {type:"p",html:"Юнит с Evade «−» не может получить Evade Roll ни от Благословения, ни от способности (Core Rules 5.1.4)."},
  {type:"note",title:"Без двойного счёта",html:"В нарративных миссиях с Fog of War андердог не бросает D3, а выбирает результат из таблицы самой миссии. Отдельные Благословения в таких миссиях не выдаются. В драфтовых миссиях работает список выше, N = тир, с 1-го раунда."},
  {type:"h4",text:"9.4 · Агенды андердога"},
  {type:"p",html:"Только андердог: перед боем выбирает 2, за каждую выполненную — +1 Реноун или +1 реролл (объявить при выборе)."},
  {type:"table",title:"Агенды",head:["Агенда","Условие"],rows:[
    ["Первая кровь","уничтожить первый вражеский Supply в бою"],
    ["Кровь за кровь","уничтожить ≥3 вражеского Supply"],
    ["Удержать","контролировать ≥1 маркер в конце 3+ раундов"],
    ["Не отступить","ни один ваш юнит не совершил Disengage"],
    ["Трофеи","уничтожить вражеский юнит дороже вашего командира"],
    ["Живой командир","командирский юнит не уничтожен и выставлен до 3-го раунда"]
  ]}
]},

{ id:"sec-10", num:"10", title:"Миссии и драфт", blocks:[
  {type:"h4",text:"10.1 · Драфт"},
  {type:"p",html:"По Core Rules §9.2: каждый приносит 2 Mission + 2 Deployment, ролл-офф, победитель выбирает цвет и контроль одного драфта, оппонент снимает 2 карты, контроллер выбирает 1 из оставшихся. Андердог III получает приоритет вместо ролл-оффа."},
  {type:"h4",text:"10.2 · Пул миссий"},
  {type:"table",title:"Миссии · Supply / эскалация / раунды",head:["Миссия","Skirmish","Standard"],rows:[
    ["Supply Drop","4 / +1 / 4","6 / +2 / 5"],
    ["Hold Position","3 / +1 / 5","6 / +2 / 5"],
    ["Frontlines","3 / +1 / 5","6 / +2 / 5"],
    ["Gather the Resources","3 / +1 / 5","6 / +2 / 5"],
    ["Divide and Conquer","4 / +1 / 4","8 / +2 / 4"],
    ["Artefact Hunt","3 / +1 / 5","6 / +2 / 5"],
    ["Fire in the Sky","3 / +2 / 5","5 / +3 / 5"]
  ]},
  {type:"p",html:"<b>Деплои Skirmish (36×36):</b> Agria Valley, Abandoned Camp, Frontier, Dirt Side, Char Plains, Green Valleys, Power Lines."},
  {type:"p",html:"<b>Деплои Standard (36×54):</b> Gauntlet, Typhoon, Acropolis, Breach, Proving Grounds, Meeting Engagement, One Bridge Too Close."},
  {type:"h4",text:"10.3 · Поправка на малый ростер"},
  {type:"p",html:"Starting Supply = min(значение карты, суммарный Supply вашего ростера). Остальное — как на карте, включая неограниченный Supply Pool в последнем раунде и учёт нераскрытых резервов как уничтоженных при финальном скоринге. На боях 1–3 это давит сильно и намеренно: сидеть в резерве нельзя."},
  {type:"h4",text:"10.4 · Альтернатива: нарративные миссии"},
  {type:"p",html:"Вместо драфта можно играть нарративные миссии Archon: Quadrant Sweep, Resource Run, Protoss Relics, Perimeter Defence, Contested Minerals, Pincer Attack, Vespene Runners. Асимметричные (Perimeter Defence, Contested Minerals, Pincer Attack): обороняющийся стартует с 3 Supply на столе в Sentry Zone. Оборона отдаётся андердогу; при отсутствии андердога — по ролл-оффу. Fog of War работает по правилам миссии, андердог выбирает результат вместо броска (§9.3)."}
]},

{ id:"sec-11", num:"11", title:"Победа в кампании", blocks:[
  {type:"p",html:"Первый до 5 Славы либо больше Славы после 10-го боя."},
  {type:"p",html:"<b>Тай-брейк:</b> суммарные VP → число боёв, выигранных с меньшим ростером по минералам."}
]},

{ id:"sec-12", num:"12", title:"Лист ростера", blocks:[
  {type:"roster"}
]},

{ id:"sec-13", num:"13", title:"Опциональные модули", blocks:[
  {type:"deflist",items:[
    ["«Худший из двух»","Каждый бросок делается дважды, берётся худший результат. Хардкор-вариант The False Emperor."],
    ["«Бремя лидера»","Лидер по Славе бросает реквизицию дважды и берёт худший, −1 реролл."],
    ["Дубликаты карт","До 2 копий не-Unique карт в Арсенале (Barracks, Factory, Engineering Bay, Armory, Vanadium Plating, Gateway, Forge, Robotics Facility, Spawning Pool, Roach Warren, Evolution Chamber, Hatchery, Hydralisk Den). Больше слотов и ресурса за раунд."],
    ["ОП-приоритет","Заменить ролл-офф на «меньше газа → меньше минералов → ролл-офф» (Organised Play). Тогда убрать у андердога бонус «Приоритет» и урезать Благословения на 1."],
    ["Догоняющий рост","Новичок входит на один шаг лестницы ниже, с готовым командиром (3 Реноуна) и статусом Андердог II на первые два боя."],
    ["Закрытые листы","По соглашению обеих сторон. Faction Card и тактические карты всё равно всегда лицом вверх."],
    ["Короткая кампания (8 боёв)","Убрать бои 3 и 7 из лестницы, потолок черт — 5, цена черты — 3 Реноуна, лимит вызовов Гостя — 2."],
    ["Карта сектора","6 секторов (Мар-Сара, Антига, Тарсонис, Чар, Айур, Шакурас) + малые объекты — см. страницу <a href=\"sector-map.html\">sector-map.html</a>. Победа даёт захват соединённого объекта; каждый даёт постоянный бонус. Альтернативная победа — 4 основные планеты."]
  ]}
]},

{ id:"app-a", num:"А", title:"Приложение А · Слоты фракций", blocks:[
  {type:"auto-slot-table"},
  {type:"p",html:"Air-слоты не заполняются ни одним выпущенным юнитом W1–W3 (Raven — Support). Hero-слот используется только Гостем."}
]},

{ id:"app-b", num:"Б", title:"Приложение Б · Тактические карты", blocks:[
  {type:"auto-card-list"}
]},

{ id:"app-c", num:"В", title:"Приложение В · Структура сабфракций", blocks:[
  {type:"p",html:"Именные герои несут только тег расы и доступны всем фракциям расы. Сабфракцию определяют один уникальный юнит и, у части фракций, одна тактическая карта."},
  {type:"table",title:"Сабфракции",head:["Сабфракция","Уникальный юнит","Слот / Supply / цена","Карта с тегом"],rows:[
    ["Raynor's Raiders","Raynor's Raider (Marine)","Core / 1 / 230","—"],
    ["Nova Covert Ops","Spec Ops Marauder","Core / 1 / 230","—"],
    ["Kerrigan's Swarm","Kerrigan Swarm Raptor","Elite / 1 / 230 · UNIQUE","Malignant Creep"],
    ["Zagara's Swarm","Vileling","Core / 2 / 180","Reactive Creep"],
    ["Khalai","Praetor Guard","Elite / 2 / 260 · UNIQUE","—"],
    ["Nerazim","Nerazim Watchers","Core / 1 / 210","Void Seeker"],
    ["Templar Caste","Twilight Templar","Support / 1 / 230 · UNIQUE","—"]
  ]},
  {type:"p",html:"Генерические фракции (Terran Armed Forces, Zerg Swarm, Daelaam) уникальных юнитов не имеют. Саммоны вне ростера: Point Defense Drone, Holo Decoy, Auto-Turret, Sabotage Drone, Roachling, Omega Worm, Pylon — не покупаются, не занимают слотов, входят только через способность."}
]},

{ id:"app-d", num:"Г", title:"Приложение Г · Именные герои (Гости)", blocks:[
  {type:"table",head:["Герой","Раса","Цена","Supply","Слот"],rows:[
    ["Jim Raynor","Terran","280","1","Hero"],
    ["Nova Stealth Mode","Terran","240","1","Hero"],
    ["Nova Assault Mode","Terran","260","1","Hero"],
    ["Kerrigan","Zerg","250","1","Hero"],
    ["Zagara","Zerg","250","1","Hero"],
    ["Artanis","Protoss","270","1","Hero"],
    ["Zeratul","Protoss","230","1","Hero"],
    ["Tassadar","Protoss","230","1","Hero"]
  ]}
]},

{ id:"app-e", num:"Д", title:"Приложение Д · Примеры старта", blocks:[
  {type:"example",title:"Зерги · Zerg Swarm · бой 1 — 600 / 60",parts:[
    ["Арсенал","Броски → Roach Warren 25 (1 Core), Evolution Chamber 25 (1 Core), Overseer 25 (1 Support) = 75 > 60. В игру: Roach Warren + Evolution Chamber = 50, 10 сгорает. Creep: Accelerating Creep 0. Слоты: Core 5, Elite 1, Support 1."],
    ["Командир","Линейный штаб. Бросок → Roach 3 = 170, +50 = 220, случайный апгрейд Tunneling Claws 10 → 230. Занимает 1 Core. Происхождение 3 «Матка выводка», имя Крел'-зак, Вожак стаи, черта C1, клятва «Выжить»."],
    ["Реквизиция","230 → 1 Core + 2 случайных. Core → Zergling 12 = 150 (380). Support → Queen 140 (520). Elite → Hydralisk 2 модели = Supply 2 > 1 Elite → переброс → Raptor 210 > остатка 80 → 3 попытки → сгорает."],
    ["Остаток","80 → Shredding Claws 10, Adrenal Glands 20, Creep Speed 10, Hydriodic Bile 10 = 50. Итого 570."],
    ["Ростер","Roach-командир, Zergling 12, Queen. Supply 3. Core 2/5, Elite 0/1, Support 1/1."]
  ]},
  {type:"example",title:"Протоссы · Khalai · бой 1 — 600 / 60",parts:[
    ["Арсенал","Броски → Forge 30 (1 Elite), Robotics Facility 35 (2 Elite), Gateway 25 (1 Core). В игру: Forge + Gateway = 55, 5 сгорает. Слоты: Core 4, Elite 3, Hero 1."],
    ["Командир","Тяжёлый штаб. Бросок → Immortal 1 = 280, +50 = 330 (≤350). Занимает 2 Elite. Апгрейд не влезает в остаток. Происхождение 1 «Закалённый на Айуре» (+1 Shield), имя Сэлас «Опалённый», Экзекутор. Две стартовые черты: B2 CALLED SHOT, C1 REINFORCED PLATING. Клятва «Мясорубка». Тег Mechanical открывает таблицу D."],
    ["Реквизиция","330 → 1 Core + 0. Core → Zealot 3 = 170 (Supply 2, занимает 2 Core). Итого 500."],
    ["Остаток","100 → My Life for Aiur 10, Leg Enhancements 20, We Stand as One 20 = 50. Итого 550."],
    ["Ростер","Immortal-командир (Supply 2), Zealot 3 (Supply 2). Supply 4. Core 2/4, Elite 2/3, Hero 0/1. Две «единицы» на столе, 4 модели, тяжёлый штаб с двумя чертами. Ровно та степень боли, за которую формат и любят."]
  ]}
]},

{ id:"gen", num:"Е", title:"Приложение Е · Генератор старта", blocks:[
  {type:"p",html:"Полная стартовая генерация по §3: Арсенал → командир → реквизиция → остаточная реквизиция. Бюджет боя 1 — 600/60, цены 09.10.2026. Рероллы на создании (2 шт.) остаются ручным решением игрока — просто перезапустите генератор, если хотите воспользоваться «худшим» модулем или зафиксировать часть бросков."},
  {type:"generator"}
]}
];

// ---------- Данные калькулятора андердога ----------

const UNDERDOG = {
  bonuses: {
    1: ["+10 газа на этот бой","+1 реролл на послебоевые броски","+1 Реноун командиру после боя","Снять все шрамы бесплатно","1 Благословение в бою","Агенды: выберите 2 из §9.4"],
    2: ["+20 газа на этот бой","+2 реролла на послебоевые броски","+2 Реноуна командиру после боя","+1 дополнительная реквизиция","Выбрать слот для одной реквизиции","Снять все шрамы бесплатно","2 Благословения в бою"],
    3: ["+30 газа на этот бой","+3 реролла на послебоевые броски","+3 Реноуна командиру после боя","+2 дополнительных реквизиции","Выбрать юнит для одной реквизиции","Снять все шрамы бесплатно","3 Благословения в бою","Приоритет перед драфтом вместо ролл-оффа"]
  }
};

// ---------- Шапка, герой, оглавление ----------

const ROSTER_TEMPLATE = `ФРАКЦИЯ ______  РАСА ______  Игрок ______
БОЙ № __  Потолок минералов ____  Газ ____ (+андердог ____)

КОМАНДИР
  Имя ______ позывной ______ звание ______
  Класс: Линейный / Тяжёлый
  Основа ______ состав ____ Supply ____ слот ______
  Стоимость: основа ____ + звание 50 + апгрейды ____ = ____ (≤350)
  Происхождение ______
  Клятва ______ (прогресс ____)
  Реноун ____  Черты: A__ B__ C__ D__ (__/6)  Ранг ______
  Шрамы/ранения ______  Выбыл из строя: ___ раз

РЕСУРСЫ
  ОР: __/5   Слава: ____   Рероллы: ____
  Вызовов Гостя осталось: __/3
  Гость этого боя: ______  Контракт ______

БАЗА
  Арсенал (открытые карты): ______________________
  В игре (по газу): ______________________
  Creep-карта: ______
  Слоты: Core _/_  Elite _/_  Support _/_  Hero _/_  Air _/_

ЮНИТЫ
  название | состав | Supply | слот | апгрейды | ветеран-апгрейды | минералы | шрам
  ______
  ______
  ______
  ИТОГО минералов ____ / ____

АНДЕРДОГ
  Тир ____  Триггер ______
  Агенды: ______ / ______
  Благословения: ______

ИТОГ БОЯ
  VP __ / __   Победа / Поражение / Ничья
  Реноун за бой ____   Контракт выполнен: да / нет`;

const PAGE = {
  brand: "Паста Горя",
  brandSub: "Сектор Копрулу",
  version: "v1.3",
  docNote: "Нарративная кампания · StarCraft: Tabletop Miniatures Game",
  lead: "Случайные армии, безымянные командиры и десять боёв от 600 до 2000 минералов. Фанатский оверлей по мотивам клубной «Пасты Горя» для 40k и Path to Glory — поверх официальных правил Archon Studio.",
  chips: ["10 боёв","2–9 игроков","цены 09.10.2026","Terran · Zerg · Protoss","W1–W3"],
  headerNav: [
    ["Лестница","#sec-1"],["Командир","#sec-2"],["Броски","#sec-4"],["Гость","#sec-6"],
    ["Андердог","#sec-9"],["Миссии","#sec-10"],["Приложения","#app-a"],["Генератор","#gen"]
  ],
  toc: SECTIONS.map(s => [s.id, s.num, s.title.split("·")[0].trim()]),
  footer: "Паста Горя: Сектор Копрулу · v1.3 · фанатский оверлей для StarCraft: Tabletop Miniatures Game. Неофициальный документ. StarCraft © Blizzard Entertainment; миниатюрная игра © Archon Studio. Базовые правила боя принадлежат правообладателям; кампейн-слой — фанатское творчество по мотивам «Пасты Горя» (Navigator, Таганрог, 2020) и Path to Glory.",
  ladder: [600,750,900,1000,1200,1350,1500,1650,1800,2000]
};

const RULES_DATA = {
  page: PAGE,
  sections: SECTIONS,
  underdog: UNDERDOG,
  rosterTemplate: ROSTER_TEMPLATE,
  data: { FACTIONS, BASE_SLOTS, UNITS, COMMANDER_POOLS, UNIT_TABLES, CARDS, CARD_TABLES }
};