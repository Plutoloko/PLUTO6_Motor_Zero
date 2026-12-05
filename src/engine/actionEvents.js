// actionEvents.js — Cria eventos estruturados para log, UI 2D e depuracao

function createEvent(type, payload = {}) {
  return {
    type,
    timestamp: Date.now(),
    ...payload
  };
}

function attachEvents(result, events = []) {
  return {
    ...result,
    events
  };
}

module.exports = {
  createEvent,
  attachEvents
};
