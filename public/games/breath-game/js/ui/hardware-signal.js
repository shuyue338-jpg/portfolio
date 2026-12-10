(function () {
  "use strict";
  const IDS = ["mouth", "resist", "blow"];
  const FIELDS = { mouth: "fsr1", resist: "tension", blow: "pressure" };
  const MIN_DELTA = { mouth: 20, resist: 100, blow: 2 };
  const clamp = value => Math.max(0, Math.min(1, value));
  function percentile(values, ratio) {
    const sorted = values.slice().sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) * ratio)];
  }
  function valid(sample, id) {
    const field = FIELDS[id];
    if (!sample || sample.type !== "sample" || !sample.status) return false;
    // LWLP5000's public protocol does not define the status byte. Validate the
    // completed transaction, retain the byte for diagnosis, and calibrate relative
    // pressure; neither 0x00 nor 0x44 establishes sensor health by itself.
    const pressureFrame = sample.pressure_diag && sample.pressure_diag.command_code === 0 &&
      sample.pressure_diag.read_bytes === 7 && sample.pressure_diag.probe_00 === 0 &&
      Number.isInteger(sample.pressure_status) && sample.pressure_status >= 0 && sample.pressure_status <= 255;
    // FSR rail is a clipped ADC measurement, not a missing sample. It can still
    // distinguish contact after calibration; it cannot measure additional force.
    const statusOK = id === "blow" ? pressureFrame &&
      ["ok", "unverified_status"].includes(sample.status[field]) :
      id === "mouth" ? ["ok", "rail"].includes(sample.status[field]) : sample.status[field] === "ok";
    return statusOK &&
      typeof sample[field] === "number" && Number.isFinite(sample[field]) &&
      (id !== "mouth" || (Number.isInteger(sample[field]) && sample[field] >= 0 && sample[field] <= 4095)) &&
      (id !== "blow" || (sample[field] > -600 && sample[field] < 600));
  }
  function create(emit) {
    let enabled = IDS.slice();
    let calibration = null, capture = null, stage = 0, rest = null;
    let active = null, candidate = null, candidateAt = 0, startedAt = 0;
    let lastAt = null, deviceMs = null, zero = null, latest = null;
    let error = "", suspended = false;
    const trained = {};
    function state(id, now, strength) {
      return { id: id, active: true, continuousSec: Math.max(0, (now - startedAt) / 1000),
        strength: strength, source: "hardware", satisfies: id === "resist" ? ["mouth", "resist"] : [id] };
    }
    function release(now, reason) {
      candidate = null;
      if (!active) return;
      const ended = Object.assign({}, active, { active: false, strength: 0,
        continuousSec: Math.max(0, (now - startedAt) / 1000) });
      active = null;
      emit("actioninputend", { action: ended, reason: reason, snapshot: { active: null } });
    }
    function reset(now, reason) {
      release(now, reason);
      calibration = null; capture = null; stage = 0; rest = null;
      IDS.forEach(id => delete trained[id]);
    }
    function beginCapture(now) {
      if (lastAt === null || now - lastAt > 250 || !enabled.every(id => valid(latest, id))) {
        error = "请确认已选通道均有完整数据；若选择差压，须完整返回 7 字节；若选择拉力，须完成空载去皮。";
        return false;
      }
      if (calibration) reset(now, "recalibrate");
      release(now, "calibration");
      capture = { at: now, last: now, samples: [] };
      error = "";
      return true;
    }
    function captureSample(sample, now) {
      if (!enabled.every(id => valid(sample, id)) || now - capture.last > 250) {
        capture = null; error = "采集中断或传感器无效，请检查设备后重试本步。"; return;
      }
      capture.last = now;
      capture.samples.push(sample);
      if (now - capture.at < 2000) return;
      const rows = capture.samples;
      capture = null;
      if (rows.length < 20) { error = "有效采样不足，请重试本步。"; return; }
      if (stage === 0) {
        rest = {};
        enabled.forEach(id => {
          const values = rows.map(row => row[FIELDS[id]]);
          rest[id] = { base: percentile(values, 0.5), noise: percentile(values, 0.9) - percentile(values, 0.1) };
        });
      } else {
        const id = enabled[stage - 1], field = FIELDS[id];
        const target = percentile(rows.map(row => row[field]), 0.5);
        const delta = target - rest[id].base;
        const required = Math.max(MIN_DELTA[id], rest[id].noise * 6);
        const direction = Math.sign(delta);
        const steady = rows.filter(row => (row[field] - rest[id].base) * direction >= Math.abs(delta) * 0.5).length;
        if (Math.abs(delta) < required || steady < rows.length * 0.8) {
          error = id === "mouth" && ((rest[id].base >= 4090 && target >= 4090) || (rest[id].base === 0 && target === 0))
            ? "静息和抿嘴读数都停在同一量程端点，无法区分动作。请检查佩戴或接线，再重新连接校准。"
            : "动作与静息信号区分不足或保持不稳定，请检查佩戴并重试。";
          return;
        }
        if (id === "resist" && enabled.includes("mouth") && percentile(rows.map(row => ratio(row, "mouth", trained)), 0.5) < 0.35) {
          error = "抗阻时还需要保持抿嘴，请保持抿嘴并拉动后重试。"; return;
        }
        trained[id] = { base: rest[id].base, delta: delta };
      }
      stage += 1;
      if (stage === enabled.length + 1) calibration = Object.assign({}, trained);
    }
    function ratio(sample, id, config) {
      return valid(sample, id) && config[id] ? (sample[FIELDS[id]] - config[id].base) / config[id].delta : 0;
    }
    function ingest(sample, now) {
      if (!sample || sample.type !== "sample" || !Number.isFinite(sample.ms) || sample.ms < 0 || !sample.status) return false;
      if (deviceMs !== null && sample.ms <= deviceMs) {
        if (sample.ms === deviceMs) return false;
        reset(now, "device-restarted"); error = "设备已重启，请重新校准。";
      }
      if (enabled.includes("resist") && zero !== null && sample.tension_zero != null && sample.tension_zero !== zero) {
        reset(now, "tare-changed"); error = "拉力零点已改变，请重新校准。";
      }
      deviceMs = sample.ms;
      if (sample.tension_zero != null) zero = sample.tension_zero;
      if (lastAt !== null && now - lastAt > 300) release(now, "sample-gap");
      lastAt = now; latest = sample;
      if (capture) { captureSample(sample, now); return true; }
      if (!calibration || suspended) { release(now, "not-ready"); return true; }
      const ratios = {};
      IDS.forEach(id => { ratios[id] = ratio(sample, id, calibration); });
      const threshold = id => active && active.id === id ? 0.25 : 0.4;
      // In a selected tension-only setup, FSR contact cannot be checked.
      const id = ratios.blow >= threshold("blow") ? "blow" :
        ratios.resist >= threshold("resist") && (!enabled.includes("mouth") || ratios.mouth >= 0.25) ? "resist" :
          ratios.mouth >= threshold("mouth") ? "mouth" : null;
      if (active && active.id !== id) release(now, "sensor-release");
      if (!id) { candidate = null; return true; }
      if (!active) {
        if (candidate !== id) { candidate = id; candidateAt = now; }
        if (now - candidateAt < 100) return true;
        startedAt = now; active = state(id, now, clamp(ratios[id]));
        emit("actioninputstart", { action: Object.assign({}, active), snapshot: { active: Object.assign({}, active) } });
      }
      active = state(id, now, clamp(ratios[id]));
      emit("actioninputtick", { action: Object.assign({}, active), snapshot: { active: Object.assign({}, active) } });
      return true;
    }
    return {
      ingest: ingest, beginCapture: beginCapture,
      setEnabled: function (ids, now) {
        const next = Array.isArray(ids) ? IDS.filter(id => ids.includes(id)) : [];
        if (!next.length) { error = "请至少选择一个接入通道。"; return false; }
        if (next.join() !== enabled.join()) {
          reset(now, "channels-changed"); enabled = next; error = "";
        }
        return true;
      },
      cancelCapture: function () { capture = null; },
      reset: function (now) {
        reset(now, "reset"); error = "";
        latest = null; lastAt = null; deviceMs = null; zero = null;
      },
      suspend: function (value, now) { suspended = value; if (value) release(now, "suspended"); },
      watchdog: function (now) {
        if (lastAt !== null && now - lastAt > 300) release(now, "timeout");
        if (capture && now - capture.last > 250) { capture = null; error = "采集超时，请检查连接后重试。"; }
      },
      snapshot: function () { return active && Object.assign({}, active); },
      status: function (now) { return { ready: !!calibration, stage: stage, capturing: !!capture,
        enabled: enabled.slice(), stepAction: stage === 0 ? "rest" : enabled[stage - 1] || null,
        progress: capture ? clamp((now - capture.at) / 2000) : 0,
        fresh: lastAt !== null && now - lastAt <= 300, sample: latest, error: error }; },
    };
  }
  // Bounded JSON Lines decoder: a truncated/oversized record cannot become an action.
  function decoder(onSample) {
    let buffer = "", discard = false;
    return function (text) {
      for (const part of text.split(/(?<=\n)/)) {
        if (!discard) buffer += part;
        if (buffer.length > 8192) { buffer = ""; discard = true; }
        if (part.endsWith("\n")) {
          if (!discard) {
            try { const row = JSON.parse(buffer.trim()); if (row && row.type === "sample") onSample(row); } catch (_) { /* Boot text and malformed records are ignored. */ }
          }
          buffer = ""; discard = false;
        }
      }
    };
  }
  window.HardwareSignal = { create: create, decoder: decoder, valid: valid };
})();
