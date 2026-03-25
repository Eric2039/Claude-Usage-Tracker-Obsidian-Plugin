var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ClaudeUsagePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var MODELS = [
  { id: "sonnet", label: "Sonnet", inputPer1M: 3, outputPer1M: 15 },
  { id: "opus", label: "Opus", inputPer1M: 15, outputPer1M: 75 },
  { id: "haiku", label: "Haiku", inputPer1M: 0.8, outputPer1M: 4 },
  { id: "quota", label: "Claude.ai (quota)", inputPer1M: 0, outputPer1M: 0 }
];
var SESSION_DURATION_MS = 5 * 60 * 60 * 1e3;
var DEFAULT_SETTINGS = {
  planLabel: "Claude.ai Pro",
  sessionDurationHours: 5,
  defaultModel: "quota",
  projects: [],
  sessions: [],
  conversations: [],
  exportFolder: "Claude Usage",
  aiProvider: "deepseek",
  anthropicKey: "",
  deepseekKey: "",
  tokensPerMessage: 2e3,
  recentlyDeleted: []
};
function fmtTok(n) {
  if (n >= 1e6)
    return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3)
    return (n / 1e3).toFixed(1) + "K";
  return String(n);
}
function fmtCost(n) {
  if (n <= 0)
    return "\u2014";
  if (n < 1e-3)
    return "$" + n.toFixed(5);
  if (n < 0.01)
    return "$" + n.toFixed(4);
  return "$" + n.toFixed(3);
}
function calcCost(model, it, ot) {
  const m = MODELS.find((x) => x.id === model);
  return m ? it / 1e6 * m.inputPer1M + ot / 1e6 * m.outputPer1M : 0;
}
function estTokens(text) {
  return Math.ceil(text.length / 4);
}
function fmtTime(ts) {
  return new Date(ts).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
function fmtDuration(ms) {
  const h = Math.floor(ms / 36e5);
  const m = Math.floor(ms % 36e5 / 6e4);
  if (h > 0)
    return `${h}h ${m}m`;
  return `${m}m`;
}
function matchSession(sessions, ts) {
  var _a;
  const match = sessions.find((s) => ts >= s.startedAt && ts <= s.expiresAt);
  if (match)
    return match;
  const sorted = [...sessions].sort((a, b) => Math.abs(a.startedAt - ts) - Math.abs(b.startedAt - ts));
  return (_a = sorted[0]) != null ? _a : null;
}
function getCurrentSession(sessions) {
  const now = Date.now();
  const active = sessions.filter((s) => now >= s.startedAt && now <= s.expiresAt);
  if (active.length === 0)
    return null;
  return active.reduce((latest, s) => s.recordedAt > latest.recordedAt ? s : latest);
}
function countTurnTokens(turns) {
  let it = 0, ot = 0;
  turns.forEach((t) => {
    if (t.role === "you")
      it += estTokens(t.text);
    else
      ot += estTokens(t.text);
  });
  return { it, ot };
}
function localInputToTs(val) {
  return val ? new Date(val).getTime() : Date.now();
}
function tsToLocalInput(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function estimateMessages(tokens, tokensPerMessage) {
  return Math.max(1, Math.round(tokens / tokensPerMessage));
}
function deductFromSession(sessions, sessionId, messages) {
  const sess = sessions.find((x) => x.id === sessionId);
  if (!sess)
    return;
  sess.sessionRemaining = Math.max(0, sess.sessionRemaining - messages);
  sess.weekRemaining = Math.max(0, sess.weekRemaining - messages);
}
function refundToSession(sessions, sessionId, messages) {
  const sess = sessions.find((x) => x.id === sessionId);
  if (!sess)
    return;
  sess.sessionRemaining = Math.min(sess.sessionTotal, sess.sessionRemaining + messages);
  sess.weekRemaining = Math.min(sess.weekTotal, sess.weekRemaining + messages);
}
var DashboardModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    this.modalEl.addClass("claude-dashboard-modal");
    this.draw();
  }
  draw() {
    var _a;
    const { contentEl } = this;
    contentEl.empty();
    const s = this.plugin.settings;
    const now = Date.now();
    const currentSession = getCurrentSession(s.sessions);
    const durMs = (s.sessionDurationHours || 5) * 36e5;
    const titleRow = contentEl.createDiv({ cls: "cd-title-row" });
    titleRow.createEl("h2", { text: "Claude Usage" });
    titleRow.createSpan({ cls: "cd-badge", text: s.planLabel });
    const sessionBox = contentEl.createDiv({ cls: "cd-session-box" });
    if (currentSession) {
      const timeLeft = currentSession.expiresAt - now;
      const sPct = Math.min(100, currentSession.sessionRemaining / currentSession.sessionTotal * 100);
      const wPct = Math.min(100, currentSession.weekRemaining / currentSession.weekTotal * 100);
      const sRow = sessionBox.createDiv({ cls: "cd-session-header" });
      sRow.createSpan({ cls: "cd-session-active-dot" });
      sRow.createSpan({ cls: "cd-session-title", text: "Active session" });
      const resetTime = new Date(currentSession.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      sRow.createSpan({ cls: "cd-session-expires", text: `resets at ${resetTime} (${fmtDuration(timeLeft)})` });
      this.bar(sessionBox, "Session", currentSession.sessionRemaining, currentSession.sessionTotal, sPct);
      this.bar(sessionBox, "This week", currentSession.weekRemaining, currentSession.weekTotal, wPct);
    } else {
      const noSession = sessionBox.createDiv({ cls: "cd-no-session" });
      noSession.createSpan({ text: "No active session recorded." });
      const startBtn = noSession.createEl("button", { cls: "cd-inline-btn", text: "Record now" });
      startBtn.onclick = () => {
        this.close();
        new QuotaModal(this.app, this.plugin).open();
      };
    }
    if (s.sessions.length > 1) {
      const histBtn = sessionBox.createEl("button", { cls: "cd-link-btn", text: `View session history (${s.sessions.length})` });
      histBtn.onclick = () => {
        this.close();
        new SessionHistoryModal(this.app, this.plugin).open();
      };
    }
    const todayConvs = s.conversations.filter((c) => {
      const sess = s.sessions.find((x) => x.id === c.sessionId);
      return new Date(c.createdAt).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
    });
    const todayTokens = todayConvs.reduce((a, c) => a + c.inputTokens + c.outputTokens, 0);
    const statsRow = contentEl.createDiv({ cls: "cd-stats" });
    this.stat(statsRow, "Today", String(todayConvs.length), "windows");
    this.stat(statsRow, "Tokens", fmtTok(todayTokens), "today");
    this.stat(statsRow, "All time", String(s.conversations.length), "windows");
    if (currentSession) {
      const recWrap = contentEl.createDiv({ cls: "cd-section" });
      recWrap.createEl("p", { cls: "cd-label", text: "Recommendations" });
      this.recs(recWrap, currentSession, now);
    }
    const btnRow = contentEl.createDiv({ cls: "cd-btn-row" });
    const newBtn = btnRow.createEl("button", { cls: "mod-cta cd-btn", text: "+ New conversation" });
    newBtn.onclick = () => {
      this.close();
      new LogModal(this.app, this.plugin, null).open();
    };
    const quotaBtn = btnRow.createEl("button", { cls: "cd-btn", text: "Update quota" });
    quotaBtn.onclick = () => {
      this.close();
      new QuotaModal(this.app, this.plugin).open();
    };
    const trashCount = ((_a = s.recentlyDeleted) != null ? _a : []).length;
    if (trashCount > 0) {
      const trashBtn = btnRow.createEl("button", { cls: "cd-btn cd-trash-btn", text: `Trash (${trashCount})` });
      trashBtn.onclick = () => {
        this.close();
        new TrashModal(this.app, this.plugin).open();
      };
    }
    if (s.conversations.length > 0) {
      const recentWrap = contentEl.createDiv({ cls: "cd-section" });
      recentWrap.createEl("p", { cls: "cd-label", text: "Conversations" });
      [...s.conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8).forEach((conv) => {
        const sess = s.sessions.find((x) => x.id === conv.sessionId);
        const row = recentWrap.createDiv({ cls: "cd-conv-row" });
        const left = row.createDiv({ cls: "cd-conv-left" });
        left.createSpan({ cls: "cd-conv-title", text: conv.title });
        const meta = left.createDiv({ cls: "cd-conv-meta" });
        if (conv.project)
          meta.createSpan({ cls: "cd-tag cd-project", text: conv.project });
        conv.tags.forEach((tag) => meta.createSpan({ cls: "cd-tag", text: "#" + tag }));
        if (sess)
          meta.createSpan({ cls: "cd-tag cd-session-tag", text: `session ${fmtTime(sess.startedAt)}` });
        const right = row.createDiv({ cls: "cd-conv-right" });
        right.createSpan({ cls: "cd-conv-tok", text: fmtTok(conv.inputTokens + conv.outputTokens) });
        right.createSpan({ cls: "cd-conv-turns", text: `${conv.turns.length}t` });
        row.style.cursor = "pointer";
        row.onclick = async () => {
          const baseFolder = this.plugin.settings.exportFolder || "Claude Usage";
          const folder = conv.project ? `${baseFolder}/${conv.project}` : baseFolder;
          const safe = conv.title.replace(/[\/:*?"<>|]/g, "-");
          const filePath = `${folder}/${safe}.md`;
          const file = this.plugin.app.vault.getAbstractFileByPath(filePath);
          if (file instanceof import_obsidian.TFile) {
            this.close();
            await this.plugin.app.workspace.getLeaf(true).openFile(file);
          } else {
            new import_obsidian.Notice("MD file not found. Try saving the conversation again.");
          }
        };
        const addBtn = right.createEl("button", { cls: "cd-add-turns-btn", text: "+ turns" });
        addBtn.onclick = (e) => {
          e.stopPropagation();
          this.close();
          new LogModal(this.app, this.plugin, conv).open();
        };
        const del = right.createSpan({ cls: "cd-entry-del", text: "\xD7" });
        del.onclick = (e) => {
          var _a2;
          e.stopPropagation();
          if (!confirm(`Delete "${conv.title}"? You can restore it from Trash.`))
            return;
          if (conv.sessionId) {
            const msgs = estimateMessages(conv.inputTokens + conv.outputTokens, this.plugin.settings.tokensPerMessage);
            refundToSession(this.plugin.settings.sessions, conv.sessionId, msgs);
          }
          this.plugin.settings.recentlyDeleted = (_a2 = this.plugin.settings.recentlyDeleted) != null ? _a2 : [];
          this.plugin.settings.recentlyDeleted.unshift(conv);
          if (this.plugin.settings.recentlyDeleted.length > 10)
            this.plugin.settings.recentlyDeleted.pop();
          this.plugin.settings.conversations = this.plugin.settings.conversations.filter((x) => x.id !== conv.id);
          this.plugin.saveSettings();
          this.draw();
        };
      });
    }
  }
  bar(parent, label, remaining, total, pct) {
    const used = total - remaining;
    const usedPct = Math.min(100, total > 0 ? used / total * 100 : 0);
    const wrap = parent.createDiv({ cls: "cd-bar-wrap" });
    const top = wrap.createDiv({ cls: "cd-bar-top" });
    top.createSpan({ text: label });
    top.createSpan({ cls: "cd-bar-count", text: `Used ${used} / ${total}` });
    const track = wrap.createDiv({ cls: "cd-bar-track" });
    const fill = track.createDiv({ cls: "cd-bar-fill" });
    fill.style.width = usedPct + "%";
    fill.addClass(usedPct >= 90 ? "danger" : usedPct >= 70 ? "warn" : "ok");
  }
  stat(parent, label, value, sub) {
    const card = parent.createDiv({ cls: "cd-stat" });
    card.createEl("p", { cls: "cd-stat-label", text: label });
    card.createEl("p", { cls: "cd-stat-value", text: value });
    card.createEl("p", { cls: "cd-stat-sub", text: sub });
  }
  recs(parent, sess, now) {
    const sPct = sess.sessionRemaining / sess.sessionTotal;
    const wPct = sess.weekRemaining / sess.weekTotal;
    const timeLeft = sess.expiresAt - now;
    const hour = new Date().getHours();
    const items = [];
    if (sPct <= 0.1)
      items.push({ type: "warn", text: `Only ${sess.sessionRemaining} messages left \u2014 critical tasks only.` });
    else if (sPct <= 0.3)
      items.push({ type: "warn", text: `${sess.sessionRemaining} left \u2014 combine related questions.` });
    else
      items.push({ type: "good", text: `Session healthy \u2014 ${sess.sessionRemaining} / ${sess.sessionTotal} remaining.` });
    if (wPct <= 0.15)
      items.push({ type: "warn", text: `Week almost exhausted (${sess.weekRemaining} left).` });
    else if (wPct <= 0.4)
      items.push({ type: "info", text: `Week running low \u2014 pace yourself.` });
    else
      items.push({ type: "good", text: `Week on track \u2014 ${sess.weekRemaining} remaining.` });
    if (timeLeft < 60 * 60 * 1e3)
      items.push({ type: "info", text: `Session resets in ${fmtDuration(timeLeft)} \u2014 finish what you're doing.` });
    else if (sPct >= 0.5 && wPct <= 0.25)
      items.push({ type: "info", text: `Session fine but week is low \u2014 save some for later.` });
    if (hour >= 22 || hour < 6)
      items.push({ type: "info", text: `Late night \u2014 save complex tasks for morning.` });
    else if (hour >= 9 && hour <= 12)
      items.push({ type: "info", text: `Morning \u2014 ideal for deep, long-context work.` });
    items.forEach((item) => {
      const row = parent.createDiv({ cls: `cd-rec cd-rec-${item.type}` });
      row.createSpan({ cls: "cd-rec-dot" });
      row.createSpan({ text: item.text });
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};
var QuotaModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    var _a, _b;
    const { contentEl } = this;
    const s = this.plugin.settings;
    const durH = s.sessionDurationHours || 5;
    const lastSess = s.sessions.length > 0 ? [...s.sessions].sort((a, b) => b.recordedAt - a.recordedAt)[0] : null;
    contentEl.createEl("h2", { text: "Record session quota" });
    let sessionStartTs = Date.now();
    let sUsedPct = lastSess ? Math.round((lastSess.sessionTotal - lastSess.sessionRemaining) / lastSess.sessionTotal * 100) : 0;
    let wUsedPct = lastSess ? Math.round((lastSess.weekTotal - lastSess.weekRemaining) / lastSess.weekTotal * 100) : 0;
    let sessionTotal = (_a = lastSess == null ? void 0 : lastSess.sessionTotal) != null ? _a : 45;
    let weekTotal = (_b = lastSess == null ? void 0 : lastSess.weekTotal) != null ? _b : 225;
    let note = "";
    contentEl.createEl("p", { cls: "cd-field-label", text: "When did you start this session?" });
    const startInput = contentEl.createEl("input", { cls: "cd-datetime-input" });
    startInput.type = "datetime-local";
    startInput.value = tsToLocalInput(Date.now());
    startInput.oninput = () => {
      sessionStartTs = localInputToTs(startInput.value);
      updatePreviews();
    };
    const expiresPreview = contentEl.createDiv({ cls: "cd-expires-preview" });
    const updatePreviews = () => {
      const expiresAt = sessionStartTs + durH * 36e5;
      expiresPreview.setText(`Resets at ${fmtTime(expiresAt)}`);
      const sUsed = Math.round(sUsedPct / 100 * sessionTotal);
      const wUsed = Math.round(wUsedPct / 100 * weekTotal);
      sPreview.setText(`Used ${sUsed} / ${sessionTotal}  (${sessionTotal - sUsed} remaining)`);
      wPreview.setText(`Used ${wUsed} / ${weekTotal}  (${weekTotal - wUsed} remaining)`);
    };
    const sPreview = contentEl.createDiv({ cls: "cd-quota-preview" });
    new import_obsidian.Setting(contentEl).setName("Session used %").setDesc("How much of this session you have used").addSlider((sl) => {
      sl.setLimits(0, 100, 1).setValue(sUsedPct).setDynamicTooltip();
      sl.onChange((v) => {
        sUsedPct = v;
        updatePreviews();
      });
    }).addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.style.width = "52px";
      t.setValue(String(sUsedPct));
      t.onChange((v) => {
        sUsedPct = Math.min(100, Math.max(0, parseInt(v) || 0));
        updatePreviews();
      });
    });
    contentEl.appendChild(sPreview);
    const wPreview = contentEl.createDiv({ cls: "cd-quota-preview" });
    new import_obsidian.Setting(contentEl).setName("Week used %").setDesc("How much of the weekly quota you have used").addSlider((sl) => {
      sl.setLimits(0, 100, 1).setValue(wUsedPct).setDynamicTooltip();
      sl.onChange((v) => {
        wUsedPct = v;
        updatePreviews();
      });
    }).addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.style.width = "52px";
      t.setValue(String(wUsedPct));
      t.onChange((v) => {
        wUsedPct = Math.min(100, Math.max(0, parseInt(v) || 0));
        updatePreviews();
      });
    });
    contentEl.appendChild(wPreview);
    const advancedToggle = contentEl.createEl("button", { cls: "cd-link-btn", text: "\u25B8 Advanced (change totals)" });
    const advancedWrap = contentEl.createDiv({ cls: "cd-advanced-wrap" });
    advancedWrap.style.display = "none";
    advancedToggle.onclick = () => {
      const open = advancedWrap.style.display !== "none";
      advancedWrap.style.display = open ? "none" : "block";
      advancedToggle.setText((open ? "\u25B8" : "\u25BE") + " Advanced (change totals)");
    };
    new import_obsidian.Setting(advancedWrap).setName("Session total").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(String(sessionTotal));
      t.onChange((v) => {
        sessionTotal = parseInt(v) || 45;
        updatePreviews();
      });
    });
    new import_obsidian.Setting(advancedWrap).setName("Week total").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(String(weekTotal));
      t.onChange((v) => {
        weekTotal = parseInt(v) || 225;
        updatePreviews();
      });
    });
    new import_obsidian.Setting(contentEl).setName("Note (optional)").addText((t) => {
      t.setPlaceholder("e.g. afternoon session").onChange((v) => {
        note = v;
      });
    });
    updatePreviews();
    const btnRow = new import_obsidian.Setting(contentEl);
    btnRow.addButton((btn) => btn.setButtonText("Save session").setCta().onClick(() => {
      const snapshot = {
        id: Date.now().toString(),
        startedAt: sessionStartTs,
        recordedAt: Date.now(),
        expiresAt: sessionStartTs + durH * 36e5,
        sessionRemaining: Math.round((100 - sUsedPct) / 100 * sessionTotal),
        sessionTotal,
        weekRemaining: Math.round((100 - wUsedPct) / 100 * weekTotal),
        weekTotal,
        note
      };
      this.plugin.settings.sessions.push(snapshot);
      this.plugin.saveSettings();
      new import_obsidian.Notice("Session recorded!");
      this.close();
      new DashboardModal(this.app, this.plugin).open();
    }));
    btnRow.addButton((btn) => btn.setButtonText("Cancel").onClick(() => {
      this.close();
      new DashboardModal(this.app, this.plugin).open();
    }));
  }
  onClose() {
    this.contentEl.empty();
  }
};
var SessionHistoryModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "Session history" });
    const sessions = [...this.plugin.settings.sessions].sort((a, b) => b.startedAt - a.startedAt);
    const now = Date.now();
    sessions.forEach((sess) => {
      const row = contentEl.createDiv({ cls: "cd-hist-row" });
      const isActive = now >= sess.startedAt && now <= sess.expiresAt;
      const header = row.createDiv({ cls: "cd-hist-header" });
      if (isActive)
        header.createSpan({ cls: "cd-session-active-dot" });
      header.createSpan({ cls: "cd-hist-time", text: fmtTime(sess.startedAt) });
      header.createSpan({ cls: "cd-hist-arrow", text: ` \u2192 ${fmtTime(sess.expiresAt)}` });
      if (sess.note)
        header.createSpan({ cls: "cd-hist-note", text: sess.note });
      const detail = row.createDiv({ cls: "cd-hist-detail" });
      detail.createSpan({ text: `Session: ${sess.sessionRemaining}/${sess.sessionTotal}` });
      detail.createSpan({ text: `  Week: ${sess.weekRemaining}/${sess.weekTotal}` });
      const convs = this.plugin.settings.conversations.filter((c) => c.sessionId === sess.id);
      if (convs.length > 0)
        detail.createSpan({ cls: "cd-hist-convs", text: `  ${convs.length} conversations` });
      const del = row.createSpan({ cls: "cd-entry-del", text: "\xD7" });
      del.onclick = () => {
        this.plugin.settings.sessions = this.plugin.settings.sessions.filter((x) => x.id !== sess.id);
        this.plugin.saveSettings();
        this.onOpen();
      };
    });
    new import_obsidian.Setting(contentEl).addButton((btn) => btn.setButtonText("Back").onClick(() => {
      this.close();
      new DashboardModal(this.app, this.plugin).open();
    }));
  }
  onClose() {
    this.contentEl.empty();
  }
};
var DRAFT_KEY = "claude-usage-draft";
function readFilesAsText(files) {
  return Promise.all(Array.from(files).map((file) => new Promise((resolve) => {
    var _a;
    const name = file.name;
    const ext = (_a = name.split(".").pop()) == null ? void 0 : _a.toLowerCase();
    if (ext === "txt" || ext === "md") {
      const reader = new FileReader();
      reader.onload = (e) => {
        var _a2;
        return resolve({ name, text: ((_a2 = e.target) == null ? void 0 : _a2.result) || "" });
      };
      reader.readAsText(file);
    } else if (ext === "docx") {
      const reader = new FileReader();
      reader.onload = async (e) => {
        var _a2;
        try {
          const ab = (_a2 = e.target) == null ? void 0 : _a2.result;
          const arr = new Uint8Array(ab);
          const str = String.fromCharCode(...arr);
          const matches = str.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) || [];
          const text = matches.map((m) => m.replace(/<[^>]+>/g, "")).join(" ");
          resolve({ name, text: text.trim() });
        } catch (e2) {
          resolve({ name, text: `[Could not read ${name}]` });
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      resolve({ name, text: "" });
    }
  })));
}
var LogModal = class extends import_obsidian.Modal {
  constructor(app, plugin, existing) {
    super(app);
    this.plugin = plugin;
    this.existing = existing;
  }
  onOpen() {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m;
    const { contentEl } = this;
    const s = this.plugin.settings;
    const isNew = !this.existing;
    const draftKey = DRAFT_KEY + ((_b = (_a = this.existing) == null ? void 0 : _a.id) != null ? _b : "new");
    this.modalEl.addClass("claude-log-modal");
    contentEl.createEl("h2", { text: isNew ? "New conversation" : `Add turns \u2014 ${this.existing.title}` });
    let title = (_d = (_c = this.existing) == null ? void 0 : _c.title) != null ? _d : "";
    let project = (_f = (_e = this.existing) == null ? void 0 : _e.project) != null ? _f : "";
    let tagsStr = (_h = (_g = this.existing) == null ? void 0 : _g.tags.join(", ")) != null ? _h : "";
    let model = (_j = (_i = this.existing) == null ? void 0 : _i.model) != null ? _j : s.defaultModel;
    let convTs = (_l = (_k = this.existing) == null ? void 0 : _k.createdAt) != null ? _l : Date.now();
    contentEl.createEl("p", { cls: "cd-field-label", text: "When did this conversation happen?" });
    const timeInput = contentEl.createEl("input", { cls: "cd-datetime-input" });
    timeInput.type = "datetime-local";
    timeInput.value = tsToLocalInput(convTs);
    const onTimeChange = () => {
      convTs = localInputToTs(timeInput.value);
      updateSessionMatch();
      saveDraft();
    };
    timeInput.oninput = onTimeChange;
    timeInput.onchange = onTimeChange;
    const sessionMatchEl = contentEl.createDiv({ cls: "cd-session-match" });
    const updateSessionMatch = () => {
      const sess = matchSession(s.sessions, convTs);
      sessionMatchEl.setText(sess ? `Session: ${fmtTime(sess.startedAt)}` : "No matching session");
      sessionMatchEl.className = "cd-session-match " + (sess ? "cd-match-ok" : "cd-match-none");
    };
    updateSessionMatch();
    if (isNew) {
      new import_obsidian.Setting(contentEl).setName("Title").addText((t) => {
        t.setPlaceholder("e.g. Graduation project \u2014 inspiration system");
        t.onChange((v) => {
          title = v;
          saveDraft();
        });
      });
    }
    const projectSetting = new import_obsidian.Setting(contentEl).setName("Project");
    projectSetting.addText((t) => {
      t.setPlaceholder("Project name...");
      t.setValue(project);
      t.onChange((v) => {
        project = v;
        saveDraft();
      });
    });
    if (s.projects.length > 0) {
      projectSetting.addDropdown((dd) => {
        dd.addOption("", "\u2014 existing \u2014");
        s.projects.forEach((p) => dd.addOption(p, p));
        dd.onChange((v) => {
          if (v)
            project = v;
          saveDraft();
        });
      });
    }
    projectSetting.addButton((btn) => btn.setButtonText("+").setTooltip("Save to project list").onClick(() => {
      if (project && !s.projects.includes(project)) {
        s.projects.push(project);
        this.plugin.saveSettings();
        new import_obsidian.Notice(`"${project}" saved`);
      }
    }));
    new import_obsidian.Setting(contentEl).setName("Tags").addText((t) => {
      t.setPlaceholder("tag1, tag2");
      t.setValue(tagsStr);
      t.onChange((v) => {
        tagsStr = v;
        saveDraft();
      });
    });
    new import_obsidian.Setting(contentEl).setName("Model").addDropdown((dd) => {
      MODELS.forEach((m) => dd.addOption(m.id, m.label));
      dd.setValue(model);
      dd.onChange((v) => {
        model = v;
        saveDraft();
      });
    });
    const turnsWrap = contentEl.createDiv({ cls: "cd-turns-wrap" });
    const turnBlocks = [];
    const makeFileArea = (label, onFiles) => {
      const wrap = document.createElement("div");
      wrap.className = "cd-file-area";
      const fileList = document.createElement("div");
      fileList.className = "cd-file-list";
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.multiple = true;
      fileInput.accept = ".txt,.md,.docx";
      fileInput.className = "cd-file-input";
      const btn = document.createElement("label");
      btn.className = "cd-file-btn";
      btn.textContent = "\u{1F4CE} " + label;
      btn.appendChild(fileInput);
      fileInput.onchange = async () => {
        var _a2;
        if (!((_a2 = fileInput.files) == null ? void 0 : _a2.length))
          return;
        const results = await readFilesAsText(fileInput.files);
        const names = results.map((r) => r.name);
        const texts = results.map((r) => r.text);
        onFiles(names, texts);
        fileInput.value = "";
      };
      wrap.appendChild(btn);
      wrap.appendChild(fileList);
      return { wrap, fileList };
    };
    const renderFileList = (fileList, files, onRemove) => {
      fileList.empty();
      files.forEach((f, i) => {
        const row = fileList.createDiv({ cls: "cd-attach-row" });
        row.createSpan({ cls: "cd-attach-path", text: f });
        const del = row.createEl("button", { cls: "cd-attach-del", text: "\xD7" });
        del.onclick = () => onRemove(i);
      });
    };
    const addTurnBlock = (userVal = "", claudeVal = "", userFileNames = [], claudeFileNames = []) => {
      const block = turnsWrap.createDiv({ cls: "cd-turn-block" });
      const idx = turnBlocks.length + 1;
      const tb = { userArea: null, claudeArea: null, userFiles: [...userFileNames], claudeFiles: [...claudeFileNames], userFileList: null, claudeFileList: null };
      const uHeader = block.createDiv({ cls: "cd-turn-label cd-turn-user" });
      uHeader.createSpan({ text: `Turn ${idx} \u2014 User` });
      if (turnBlocks.length > 0) {
        const rm = uHeader.createEl("button", { cls: "cd-turn-remove", text: "\xD7" });
        rm.onclick = () => {
          block.remove();
          const i = turnBlocks.indexOf(tb);
          if (i !== -1)
            turnBlocks.splice(i, 1);
          saveDraft();
        };
      }
      const { wrap: uFileWrap, fileList: uFileList } = makeFileArea("Attach file", (names, texts) => {
        names.forEach((n) => {
          if (!tb.userFiles.includes(n))
            tb.userFiles.push(n);
        });
        if (texts.some((t) => t))
          tb.userArea.value += (tb.userArea.value ? "\n" : "") + texts.filter((t) => t).join("\n");
        renderFileList(uFileList, tb.userFiles, (i) => {
          tb.userFiles.splice(i, 1);
          renderFileList(uFileList, tb.userFiles, arguments.callee);
          saveDraft();
        });
        saveDraft();
      });
      tb.userFileList = uFileList;
      block.appendChild(uFileWrap);
      renderFileList(uFileList, tb.userFiles, (i) => {
        tb.userFiles.splice(i, 1);
        renderFileList(uFileList, tb.userFiles, () => {
        });
        saveDraft();
      });
      const uArea = block.createEl("textarea", { cls: "cd-turn-input" });
      uArea.rows = 4;
      uArea.value = userVal;
      uArea.placeholder = "Paste what you said...";
      uArea.oninput = () => saveDraft();
      tb.userArea = uArea;
      block.createDiv({ cls: "cd-turn-label cd-turn-claude" }).createSpan({ text: `Turn ${idx} \u2014 Claude` });
      const { wrap: cFileWrap, fileList: cFileList } = makeFileArea("Attach file", (names, texts) => {
        names.forEach((n) => {
          if (!tb.claudeFiles.includes(n))
            tb.claudeFiles.push(n);
        });
        if (texts.some((t) => t))
          tb.claudeArea.value += (tb.claudeArea.value ? "\n" : "") + texts.filter((t) => t).join("\n");
        renderFileList(cFileList, tb.claudeFiles, (i) => {
          tb.claudeFiles.splice(i, 1);
          renderFileList(cFileList, tb.claudeFiles, () => {
          });
          saveDraft();
        });
        saveDraft();
      });
      tb.claudeFileList = cFileList;
      block.appendChild(cFileWrap);
      renderFileList(cFileList, tb.claudeFiles, (i) => {
        tb.claudeFiles.splice(i, 1);
        renderFileList(cFileList, tb.claudeFiles, () => {
        });
        saveDraft();
      });
      const cArea = block.createEl("textarea", { cls: "cd-turn-input" });
      cArea.rows = 6;
      cArea.value = claudeVal;
      cArea.placeholder = "Paste Claude's response...";
      cArea.oninput = () => saveDraft();
      tb.claudeArea = cArea;
      turnBlocks.push(tb);
    };
    const saveDraft = () => {
      try {
        const draft = {
          title,
          project,
          tagsStr,
          model,
          convTs,
          turns: turnBlocks.map((tb) => {
            var _a2, _b2, _c2, _d2;
            return {
              userVal: (_b2 = (_a2 = tb.userArea) == null ? void 0 : _a2.value) != null ? _b2 : "",
              claudeVal: (_d2 = (_c2 = tb.claudeArea) == null ? void 0 : _c2.value) != null ? _d2 : "",
              userFiles: tb.userFiles,
              claudeFiles: tb.claudeFiles
            };
          })
        };
        localStorage.setItem(draftKey, JSON.stringify(draft));
      } catch (e) {
      }
    };
    let restored = false;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.title && isNew)
          title = draft.title;
        if (draft.project)
          project = draft.project;
        if (draft.tagsStr)
          tagsStr = draft.tagsStr;
        if (draft.model)
          model = draft.model;
        if (draft.convTs) {
          convTs = draft.convTs;
          timeInput.value = tsToLocalInput(convTs);
          updateSessionMatch();
        }
        if ((_m = draft.turns) == null ? void 0 : _m.length) {
          draft.turns.forEach((t) => {
            var _a2, _b2;
            return addTurnBlock(t.userVal, t.claudeVal, (_a2 = t.userFiles) != null ? _a2 : [], (_b2 = t.claudeFiles) != null ? _b2 : []);
          });
          restored = true;
        }
      }
    } catch (e) {
    }
    if (!restored)
      addTurnBlock();
    if (restored) {
      const notice = contentEl.createDiv({ cls: "cd-draft-notice", text: "\u27F3 Draft restored" });
      setTimeout(() => notice.remove(), 3e3);
    }
    const addTurnBtn = contentEl.createEl("button", { cls: "cd-add-turn-btn", text: "+ Add another turn" });
    addTurnBtn.onclick = () => {
      addTurnBlock();
      saveDraft();
    };
    const btnRow = new import_obsidian.Setting(contentEl);
    btnRow.addButton((btn) => btn.setButtonText(isNew ? "Save" : "Append turns").setCta().onClick(async () => {
      var _a2;
      if (isNew && !title.trim()) {
        new import_obsidian.Notice("Please enter a title.");
        return;
      }
      const turns = [];
      for (const tb of turnBlocks) {
        const u = tb.userArea.value.trim();
        const c = tb.claudeArea.value.trim();
        if (u || tb.userFiles.length)
          turns.push({ role: "you", text: u, files: tb.userFiles });
        if (c || tb.claudeFiles.length)
          turns.push({ role: "claude", text: c, files: tb.claudeFiles });
      }
      if (turns.length === 0) {
        new import_obsidian.Notice("Please enter at least one message.");
        return;
      }
      const { it, ot } = countTurnTokens(turns);
      const tags = tagsStr.split(",").map((t) => t.trim()).filter(Boolean);
      const sess = matchSession(s.sessions, convTs);
      if (isNew) {
        const conv = {
          id: Date.now().toString(),
          title,
          project,
          tags,
          model,
          createdAt: convTs,
          updatedAt: Date.now(),
          sessionId: (_a2 = sess == null ? void 0 : sess.id) != null ? _a2 : "",
          turns,
          attachments: [],
          inputTokens: it,
          outputTokens: ot,
          cost: calcCost(model, it, ot)
        };
        this.plugin.settings.conversations.push(conv);
        if (conv.sessionId) {
          const msgs = estimateMessages(conv.inputTokens + conv.outputTokens, this.plugin.settings.tokensPerMessage);
          deductFromSession(this.plugin.settings.sessions, conv.sessionId, msgs);
        }
        await this.plugin.saveSettings();
        await this.plugin.saveConversationMD(conv);
      } else {
        const conv = this.existing;
        conv.turns.push(...turns);
        conv.inputTokens += it;
        conv.outputTokens += ot;
        conv.cost += calcCost(model, it, ot);
        conv.updatedAt = Date.now();
        if (project)
          conv.project = project;
        if (tags.length)
          conv.tags = tags;
        if (conv.sessionId) {
          const msgs = estimateMessages(it + ot, this.plugin.settings.tokensPerMessage);
          deductFromSession(this.plugin.settings.sessions, conv.sessionId, msgs);
        }
        await this.plugin.saveSettings();
        await this.plugin.saveConversationMD(conv);
      }
      try {
        localStorage.removeItem(draftKey);
      } catch (e) {
      }
      new import_obsidian.Notice(isNew ? "Saved!" : "Turns appended!");
      this.close();
      new DashboardModal(this.app, this.plugin).open();
    }));
    btnRow.addButton((btn) => btn.setButtonText("Cancel").onClick(() => {
      this.close();
      new DashboardModal(this.app, this.plugin).open();
    }));
  }
  onClose() {
    this.contentEl.empty();
  }
};
var TrashModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    var _a;
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "Recently deleted" });
    contentEl.createEl("p", { cls: "cd-field-hint", text: "Last 10 deleted conversations. Restoring will add back the estimated quota." });
    const s = this.plugin.settings;
    const deleted = (_a = s.recentlyDeleted) != null ? _a : [];
    if (deleted.length === 0) {
      contentEl.createEl("p", { cls: "cd-field-hint", text: "Nothing here." });
    } else {
      deleted.forEach((conv, i) => {
        const row = contentEl.createDiv({ cls: "cd-trash-row" });
        const left = row.createDiv({ cls: "cd-conv-left" });
        left.createSpan({ cls: "cd-conv-title", text: conv.title });
        const meta = left.createDiv({ cls: "cd-conv-meta" });
        if (conv.project)
          meta.createSpan({ cls: "cd-tag cd-project", text: conv.project });
        meta.createSpan({ cls: "cd-tag", text: new Date(conv.createdAt).toLocaleDateString() });
        meta.createSpan({ cls: "cd-tag", text: fmtTok(conv.inputTokens + conv.outputTokens) + " tok" });
        const right = row.createDiv({ cls: "cd-conv-right" });
        const restoreBtn = right.createEl("button", { cls: "cd-restore-btn", text: "Restore" });
        restoreBtn.onclick = async () => {
          s.conversations.push(conv);
          if (conv.sessionId) {
            const msgs = estimateMessages(conv.inputTokens + conv.outputTokens, s.tokensPerMessage);
            deductFromSession(s.sessions, conv.sessionId, msgs);
          }
          s.recentlyDeleted = s.recentlyDeleted.filter((_, j) => j !== i);
          await this.plugin.saveSettings();
          new import_obsidian.Notice(`"${conv.title}" restored`);
          this.close();
          new DashboardModal(this.app, this.plugin).open();
        };
        const permDelBtn = right.createEl("button", { cls: "cd-permdel-btn", text: "\xD7 Remove" });
        permDelBtn.onclick = async () => {
          if (!confirm("Permanently remove from trash?"))
            return;
          s.recentlyDeleted = s.recentlyDeleted.filter((_, j) => j !== i);
          await this.plugin.saveSettings();
          this.onOpen();
        };
      });
    }
    new import_obsidian.Setting(contentEl).addButton((btn) => btn.setButtonText("Back").onClick(() => {
      this.close();
      new DashboardModal(this.app, this.plugin).open();
    }));
  }
  onClose() {
    this.contentEl.empty();
  }
};
var ClaudeUsagePlugin = class extends import_obsidian.Plugin {
  async onload() {
    await this.loadSettings();
    this.addRibbonIcon("activity", "Claude Usage", () => new DashboardModal(this.app, this).open());
    this.addCommand({ id: "open-claude-usage", name: "Open Claude Usage", callback: () => new DashboardModal(this.app, this).open() });
    this.addCommand({ id: "new-conversation", name: "New conversation", callback: () => new LogModal(this.app, this, null).open() });
    this.addSettingTab(new SettingsTab(this.app, this));
  }
  async loadSettings() {
    var _a;
    const loaded = await this.loadData();
    if (loaded == null ? void 0 : loaded.conversations) {
      loaded.conversations = loaded.conversations.map((c) => ({ attachments: [], ...c }));
      loaded.recentlyDeleted = (_a = loaded.recentlyDeleted) != null ? _a : [];
    }
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  async saveConversationMD(conv) {
    var _a, _b;
    const baseFolder = this.settings.exportFolder || "Claude Usage";
    const folder = conv.project ? `${baseFolder}/${conv.project}` : baseFolder;
    const safe = conv.title.replace(/[\/:*?"<>|]/g, "-");
    const modelLabel = (_b = (_a = MODELS.find((m) => m.id === conv.model)) == null ? void 0 : _a.label) != null ? _b : conv.model;
    const dateStr = new Date(conv.createdAt).toLocaleString();
    const tagsLine = conv.tags.length ? conv.tags.join(" ") : "";
    let md = tagsLine ? `${tagsLine}
` : "";
    md += `**Time**: ${dateStr}
`;
    md += `**AI model**: ${modelLabel}
`;
    if (conv.cost > 0)
      md += `**Cost**: ${fmtCost(conv.cost)}
`;
    md += `
`;
    conv.turns.forEach((turn) => {
      if (turn.role === "you") {
        md += `## User:`;
        if (turn.files && turn.files.length > 0) {
          md += `
` + turn.files.map((f) => `![[${f}]]`).join(" ");
        }
        md += `
${turn.text}
`;
      } else {
        md += `## Claude:`;
        if (turn.files && turn.files.length > 0) {
          md += `
` + turn.files.map((f) => `![[${f}]]`).join(" ");
        }
        md += `
${turn.text}
`;
      }
    });
    try {
      const parts = folder.split("/");
      let path = "";
      for (const part of parts) {
        path = path ? `${path}/${part}` : part;
        if (!this.app.vault.getAbstractFileByPath(path)) {
          await this.app.vault.createFolder(path);
        }
      }
      const filePath = `${folder}/${safe}.md`;
      const existing = this.app.vault.getAbstractFileByPath(filePath);
      if (existing instanceof import_obsidian.TFile) {
        await this.app.vault.modify(existing, md);
      } else {
        await this.app.vault.create(filePath, md);
      }
    } catch (err) {
      new import_obsidian.Notice("Save failed: " + err.message);
    }
  }
};
var SettingsTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Claude Usage" });
    new import_obsidian.Setting(containerEl).setName("Plan label").addText((t) => {
      t.setValue(this.plugin.settings.planLabel);
      t.onChange(async (v) => {
        this.plugin.settings.planLabel = v;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("Session duration (hours)").setDesc("How long before session resets").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(String(this.plugin.settings.sessionDurationHours));
      t.onChange(async (v) => {
        this.plugin.settings.sessionDurationHours = parseFloat(v) || 5;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("Default model").addDropdown((dd) => {
      MODELS.forEach((m) => dd.addOption(m.id, m.label));
      dd.setValue(this.plugin.settings.defaultModel);
      dd.onChange(async (v) => {
        this.plugin.settings.defaultModel = v;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("Conversations folder").addText((t) => {
      t.setValue(this.plugin.settings.exportFolder);
      t.onChange(async (v) => {
        this.plugin.settings.exportFolder = v;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("Projects").setDesc(
      this.plugin.settings.projects.length ? this.plugin.settings.projects.join(", ") : "None yet"
    ).addButton((btn) => btn.setButtonText("Clear all").setWarning().onClick(async () => {
      this.plugin.settings.projects = [];
      await this.plugin.saveSettings();
      this.display();
    }));
    containerEl.createEl("h3", { text: "Quota estimation" });
    new import_obsidian.Setting(containerEl).setName("Tokens per message (Claude.ai)").setDesc("Used to estimate how many messages a conversation consumes. Adjust based on your usage pattern. Default: 2000.").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(String(this.plugin.settings.tokensPerMessage));
      t.onChange(async (v) => {
        const n = parseInt(v);
        if (n > 0) {
          this.plugin.settings.tokensPerMessage = n;
          await this.plugin.saveSettings();
        }
      });
    });
    containerEl.createEl("h3", { text: "AI Parse" });
    new import_obsidian.Setting(containerEl).setName("Provider").addDropdown((dd) => {
      dd.addOption("deepseek", "DeepSeek (recommended)");
      dd.addOption("anthropic", "Anthropic (Haiku)");
      dd.setValue(this.plugin.settings.aiProvider);
      dd.onChange(async (v) => {
        this.plugin.settings.aiProvider = v;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("DeepSeek API key").addText((t) => {
      t.inputEl.type = "password";
      t.inputEl.style.width = "300px";
      t.setValue(this.plugin.settings.deepseekKey);
      t.setPlaceholder("sk-...");
      t.onChange(async (v) => {
        this.plugin.settings.deepseekKey = v;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("Anthropic API key").addText((t) => {
      t.inputEl.type = "password";
      t.inputEl.style.width = "300px";
      t.setValue(this.plugin.settings.anthropicKey);
      t.setPlaceholder("sk-ant-...");
      t.onChange(async (v) => {
        this.plugin.settings.anthropicKey = v;
        await this.plugin.saveSettings();
      });
    });
    containerEl.createEl("h3", { text: "Data" });
    new import_obsidian.Setting(containerEl).setName("Clear all data").addButton((btn) => btn.setButtonText("Clear").setWarning().onClick(async () => {
      this.plugin.settings.conversations = [];
      this.plugin.settings.sessions = [];
      await this.plugin.saveSettings();
      new import_obsidian.Notice("Cleared.");
    }));
  }
};
