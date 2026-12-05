// config.js — Constantes centrais do motor (PLUTO 6 v3.1.1 — Blocos 1 a 4)

module.exports = {
  DICE_SIDES: 6,
  GUARD_FD_BONUS: 2,
  CONCENTRATION_MIN_TARGET: 5,
  LEAP_2C_TARGET: 5,
  SMALL_AGILE_RACES: ["Halfling", "Gnomo", "Goblin", "Kobold"],
  DISENGAGE_MINOR_ADVANTAGES: ["Aceleração", "Teleporte"],
  COVER_BONUS: {
    none: 0,
    half: 1,
    threeQuarters: 2
  },
  BOSS_HP_MULTIPLIER: 1.5,
  BOSS_CONTROL_BONUS: 2,
  BOSS_CONTROL_CONDITIONS: ["paralyzed", "stunned", "dominated", "unconscious"],
  MAGIC_ITEM_SLOTS: ["weapon", "armor", "accessory"],
  MAGIC_ITEM_MAX_BONUS: 2,
  PE_COST_PP: 10,
  PE_COST_ATTR_HIGH: 20,
  PE_COST_EXTRA_SPELL: 2,
  NINGEN_ATTR_CAP: 7,
  COVER_TYPES: {
    NONE: "none",
    HALF: "half",
    THREE_QUARTERS: "threeQuarters",
    TOTAL: "total"
  },
  MAX_FLIGHT_ALTITUDE: 10,
  FLIGHT_TAKEOFF_COST: 1,
  FLIGHT_LANDING_COST: 1,
};
