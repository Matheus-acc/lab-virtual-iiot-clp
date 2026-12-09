(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /**
   * Barramento de Telemetria IIoT (Simulado localmente, pronto para WebSocket / MQTT / Node-RED).
   * Cada evento segue estrutura padrão de payload industrial:
   * { timestamp, topic, tag, value, unit, level, message }
   */
  const logs = [];
  const listeners = new Set();

  // Ponto de extensão futura para CLP real (ex.: ws://localhost:1880/ws/clp)
  const transport = {
    mode: "SIMULATED", // 'SIMULATED' | 'WEBSOCKET'
    socket: null,
    publishExternal(payload) {
      if (this.mode === "WEBSOCKET" && this.socket && this.socket.readyState === 1) {
        this.socket.send(JSON.stringify(payload));
      }
    }
  };

  function formatTime(date) {
    return date.toLocaleTimeString("pt-BR", { hour12: false });
  }

  Lab.IIoT = {
    publish({ topic, tag, value, unit = "", level = "INFO", message }) {
      const entry = {
        timestamp: formatTime(new Date()),
        topic,
        tag,
        value,
        unit,
        level, // 'INFO' | 'OK' | 'WARN' | 'CRIT'
        message
      };
      logs.unshift(entry);
      if (logs.length > 60) logs.pop();
      transport.publishExternal(entry);
      listeners.forEach((cb) => cb(entry, logs));
      return entry;
    },
    getLogs() {
      return logs;
    },
    clear() {
      logs.length = 0;
      listeners.forEach((cb) => cb(null, logs));
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    }
  };
})(window);
