(function () {
  "use strict";
  const now = () => performance.now();
  const signal = window.HardwareSignal.create(function (type, detail) {
    document.dispatchEvent(new CustomEvent(type, { detail: detail }));
  });
  let port = null, reader = null, writer = null, readTask = null, closing = false;
  let connecting = false, message = "尚未连接 USB 设备", lastRequest = 0, openedAt = 0;
  let pendingWrite = Promise.resolve();
  let dialog = null, badge = null, pausedRunner = null;
  const supported = !!navigator.serial && window.isSecureContext;
  const keyboardSnapshot = window.ActionInput.snapshot;
  window.ActionInput.snapshot = function () {
    if (!port) return keyboardSnapshot();
    const active = keyboardSnapshot().active || signal.snapshot();
    return { active: active, channels: window.ActionInput.ACTIONS.map(action =>
      active && active.id === action.id ? active : Object.assign({}, action, { active: false, continuousSec: 0, strength: 0 })) };
  };
  function renderStatus() {
    if (!badge) return;
    const status = signal.status(now());
    const label = connecting ? "连接中" : !port ? "未连接" : !status.fresh ? "等待数据" : status.ready ? "已就绪" : "待校准";
    badge.textContent = "设备 · " + label;
    badge.dataset.ready = String(!!port && status.fresh && status.ready);
    if (!dialog.open) return;
    dialog.querySelector("[data-device-status]").textContent = !supported ? "请使用桌面 Chrome 或 Edge，通过本地预览地址或 HTTPS 打开。" : message;
    dialog.querySelector("[data-device-connect]").disabled = !supported || connecting || !!port || closing;
    dialog.querySelector("[data-device-disconnect]").disabled = !port || closing;
    dialog.querySelector("[data-device-tare]").disabled = !port || closing || status.capturing || !status.enabled.includes("resist");
    dialog.querySelector("[data-device-select]").textContent = "选择接入通道（" + status.enabled.length + "/3）";
    const instructions = {
      rest: "保持已选传感器处于自然静息状态：松开嘴唇、不要吹气，拉力传感器空载。",
      mouth: "保持自然抿嘴。",
      resist: status.enabled.includes("mouth") ? "保持抿嘴，同时做舒适的抗阻动作。" : "保持舒适的抗阻动作。仅使用拉力通道时不校验唇部接触。",
      blow: "保持自然吹气。",
    };
    dialog.querySelector("[data-device-step]").textContent = status.ready ? "所选通道已校准。关闭面板即可使用。" : instructions[status.stepAction];
    dialog.querySelector("[data-device-error]").textContent = status.error;
    const capture = dialog.querySelector("[data-device-capture]");
    capture.disabled = !port || !status.fresh || status.capturing || closing;
    capture.textContent = status.capturing ? "正在采集…" : status.ready ? "重新校准" : "采集此步（2 秒）";
    dialog.querySelector("progress").value = status.progress;
    const labels = { mouth: "抿嘴 / FSR", resist: "抗阻 / 拉力", blow: "吹气 / 差压" };
    const fields = { mouth: "fsr1", resist: "tension", blow: "pressure" };
    ["mouth", "resist", "blow"].forEach(function (id) {
      if (!status.enabled.includes(id)) {
        dialog.querySelector('[data-device-sensor="' + id + '"]').textContent = labels[id] + "：未接入（可用数字键 " + ({ mouth: 1, resist: 2, blow: 3 })[id] + " 补充）";
        return;
      }
      const sample = status.sample, field = fields[id];
      const valid = status.fresh && window.HardwareSignal.valid(sample, id);
      const value = sample && typeof sample[field] === "number" ? String(sample[field]) : "—";
      const unit = id === "mouth" ? "ADC" : id === "resist" ? "计数" : "估算 Pa";
      const reason = sample && sample.status ? sample.status[field] : "等待数据";
      let diagnostic = "有数据";
      if (valid && id === "mouth" && (sample[field] === 0 || sample[field] === 4095)) {
        diagnostic = sample[field] === 4095 ? "已达读数上限 · 可识别动作，超出部分无法测量" : "已达读数下限 · 需与动作读数区分";
      }
      if (valid && id === "blow") diagnostic = "完整帧 · 原始状态 0x" + sample.pressure_status.toString(16).padStart(2, "0") + "（含义未定义）";
      dialog.querySelector('[data-device-sensor="' + id + '"]').textContent = labels[id] + "：" + value + " " + unit + " · " + (valid ? diagnostic : !status.fresh ? "数据中断" : reason);
    });
  }
  async function command(text) {
    if (!writer || closing) return;
    const target = writer;
    pendingWrite = pendingWrite.catch(() => {}).then(() => {
      if (!closing && writer === target) return target.write(new TextEncoder().encode(text));
    });
    await pendingWrite;
  }
  async function close(messageAfter) {
    if (closing) return;
    closing = true;
    signal.reset(now());
    try {
      try { if (reader) await reader.cancel(); } catch (_) { /* Device removed. */ }
      if (readTask) await readTask;
      try { await pendingWrite; } catch (_) { /* A disconnected device rejects writes. */ }
      if (writer) { writer.releaseLock(); writer = null; }
      try { if (port) await port.close(); } catch (_) { /* Device may already be closed. */ }
    } finally {
      port = null; reader = null; writer = null; readTask = null; closing = false;
      message = messageAfter || "已断开。重新连接后需要重新校准。";
      renderStatus();
    }
  }
  async function readLoop() {
    const decode = new TextDecoder();
    const accept = window.HardwareSignal.decoder(function (sample) {
      signal.suspend(document.hidden || dialog.open || !!keyboardSnapshot().active, now());
      if (signal.ingest(sample, now())) message = "USB 已连接 · 115200 · " + (signal.status(now()).ready ? "动作识别已就绪" : "请完成下方校准");
    });
    try {
      reader = port.readable.getReader();
      while (!closing) {
        const result = await reader.read();
        if (result.done) break;
        accept(decode.decode(result.value, { stream: true }));
      }
      if (!closing) window.setTimeout(() => close("设备连接已结束，请重新连接。"), 0);
    } catch (_) {
      if (!closing) window.setTimeout(() => close("USB 已断开或读取失败，请检查接线后重新连接。"), 0);
    } finally {
      if (reader) reader.releaseLock();
      reader = null;
      signal.suspend(true, now());
    }
  }
  async function connect() {
    if (!supported || port || connecting || closing) return;
    connecting = true; renderStatus();
    let selected = null, opened = false;
    try {
      selected = await navigator.serial.requestPort();
      await selected.open({ baudRate: 115200 }); opened = true;
      // Match the UART firmware configuration; do not intentionally reset the board.
      try { await selected.setSignals({ dataTerminalReady: false, requestToSend: false }); } catch (_) { /* Some USB drivers omit modem signals. */ }
      port = selected;
      window.ActionInput.releaseAll();
      signal.reset(now()); signal.suspend(document.hidden || dialog.open, now());
      writer = port.writable.getWriter();
      openedAt = now(); lastRequest = now();
      readTask = readLoop();
      await command("j");
      message = "已连接，正在等待传感器数据…";
    } catch (error) {
      if (port) await close();
      else if (opened) { try { await selected.close(); } catch (_) { /* Already closed. */ } }
      message = error.name === "NotFoundError" ? "已取消选择设备。" : "连接失败，请关闭串口监视器，检查 USB 后重试。";
    } finally { connecting = false; renderStatus(); }
  }
  function show() {
    if (dialog.open) return;
    const runner = window.LevelRunner;
    if (runner && !runner.probe().paused) { pausedRunner = runner; runner.pause("device"); }
    window.ActionInput.releaseAll();
    signal.suspend(true, now());
    dialog.showModal(); renderStatus();
  }
  function mount() {
    badge = document.createElement("button");
    badge.type = "button"; badge.className = "device-badge";
    badge.setAttribute("aria-label", "打开硬件连接与校准"); badge.addEventListener("click", show);
    dialog = document.createElement("dialog"); dialog.className = "device-dialog";
    dialog.setAttribute("aria-labelledby", "device-title");
    dialog.innerHTML = `<div class="device-heading"><h2 id="device-title">连接训练器</h2><button type="button" data-device-close aria-label="关闭设备面板">关闭</button></div>
      <p>通过 USB 连接 ESP32-C3，关闭其他串口监视器，再选择对应设备。</p>
      <p data-device-status role="status"></p>
      <div class="device-buttons"><button type="button" data-device-connect>连接 USB</button><button type="button" data-device-disconnect>断开连接</button><button type="button" data-device-tare>拉力空载去皮</button></div>
      <div class="device-buttons device-channel-toggle"><button type="button" data-device-select aria-expanded="false" aria-controls="device-channels">选择接入通道（3/3）</button></div>
      <fieldset id="device-channels" class="device-channels" hidden>
        <legend>本次接入哪些传感器</legend>
        <label><input type="checkbox" data-device-channel="mouth" checked> 抿嘴 / FSR</label>
        <label><input type="checkbox" data-device-channel="resist" checked> 抗阻 / 拉力</label>
        <label><input type="checkbox" data-device-channel="blow" checked> 吹气 / 差压</label>
        <p class="device-note">可单选或组合选择。更改后需重新校准；未选动作可用数字键 1 / 2 / 3 补充。仅选拉力时不校验 FSR 接触。</p>
        <button type="button" data-device-apply>应用通道选择</button>
      </fieldset>
      <div class="device-sensors"><p data-device-sensor="mouth"></p><p data-device-sensor="resist"></p><p data-device-sensor="blow"></p></div>
      <p class="device-note">差压使用完整通信帧和实测校准识别动作；原始状态字节尚无公开定义，页面保留显示，不据此判断正常或故障。去皮前请松开拉力传感器。</p>
      <h3>动作校准</h3><p data-device-step></p><progress max="1" value="0" aria-label="当前校准采集进度"></progress>
      <div class="device-buttons"><button type="button" data-device-capture>采集此步（2 秒）</button></div><p data-device-error role="alert"></p>
      <p class="device-note">每次连接均需校准。所选动作由训练器控制，未选动作可长按对应数字键补充。混合使用记录为“设备＋键盘”。正式记录请在设置中新建个人档，演示档的记录始终标为演示。</p>`;
    document.body.append(badge, dialog);
    ["mouth", "resist", "blow"].forEach(id => { dialog.querySelector('[data-device-channel="' + id + '"]').checked = true; });
    dialog.querySelector("[data-device-select]").addEventListener("click", function () {
      const choices = dialog.querySelector("#device-channels");
      choices.hidden = !choices.hidden;
      this.setAttribute("aria-expanded", String(!choices.hidden));
    });
    dialog.querySelector("[data-device-apply]").addEventListener("click", function () {
      const selected = ["mouth", "resist", "blow"].filter(id => dialog.querySelector('[data-device-channel="' + id + '"]').checked);
      if (signal.setEnabled(selected, now())) {
        window.ActionInput.releaseAll();
        dialog.querySelector("#device-channels").hidden = true;
        dialog.querySelector("[data-device-select]").setAttribute("aria-expanded", "false");
      }
      renderStatus();
    });
    dialog.querySelector("[data-device-close]").addEventListener("click", () => dialog.close());
    dialog.querySelector("[data-device-connect]").addEventListener("click", connect);
    dialog.querySelector("[data-device-disconnect]").addEventListener("click", () => close());
    dialog.querySelector("[data-device-capture]").addEventListener("click", () => { signal.beginCapture(now()); renderStatus(); });
    dialog.querySelector("[data-device-tare]").addEventListener("click", async function () {
      signal.reset(now());
      try { await command("t"); message = "已请求去皮，请保持空载，等待拉力显示有效后开始校准。"; }
      catch (_) { await close("发送去皮命令失败，请重新连接。"); }
      renderStatus();
    });
    dialog.addEventListener("close", function () {
      signal.cancelCapture(); signal.suspend(document.hidden, now());
      if (pausedRunner && window.LevelRunner === pausedRunner) pausedRunner.resume();
      pausedRunner = null;
    });
    document.addEventListener("visibilitychange", function () {
      signal.cancelCapture(); signal.suspend(document.hidden || dialog.open, now());
    });
    ["actioninputstart", "actioninputend"].forEach(function (name) {
      document.addEventListener(name, function (event) {
        if (port && event.detail.action.source === "keyboard") {
          signal.suspend(document.hidden || dialog.open || !!keyboardSnapshot().active, now());
        }
      });
    });
    if (navigator.serial) navigator.serial.addEventListener("disconnect", function (event) {
      if (event.target === port || event.port === port) close("USB 已拔出，请重新连接并校准。");
    });
    window.setInterval(function () {
      signal.watchdog(now());
      const status = signal.status(now());
      if (port && !closing && !status.fresh && now() - lastRequest >= 1000) {
        lastRequest = now();
        command("j").catch(() => close("串口通信失败，请重新连接。"));
        if (now() - openedAt > 5000) message = "未收到有效数据，请确认设备运行项目固件，并检查传感器。";
      }
      renderStatus();
    }, 100);
    renderStatus();
  }
  window.HardwareInput = {
    ownsInput: id => !!(dialog && dialog.open) || !!port && (!id || signal.status(now()).enabled.includes(id)),
    show: show, snapshot: () => signal.snapshot(),
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
