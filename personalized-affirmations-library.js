/* Browser-only personalized affirmations. No tracking, network requests or accounts. */
(function () {
  "use strict";
  const STORAGE_KEY = "innerdivine.personalizedAffirmations.v1";
  const roots = document.querySelectorAll("[data-personalized-library]");
  if (!roots.length) return;

  const newId = () => window.crypto && typeof window.crypto.randomUUID === "function"
    ? window.crypto.randomUUID()
    : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  function normalized(value) {
    if (!value || typeof value !== "object" || typeof value.text !== "string") return null;
    const text = value.text.trim();
    if (!text) return null;
    const entry = {
      id: typeof value.id === "string" && value.id ? value.id : newId(),
      title: typeof value.title === "string" ? value.title.trim() : "",
      text,
      createdAt: typeof value.createdAt === "string" ? value.createdAt : new Date().toISOString()
    };
    ["situation", "intention", "action"].forEach(function (field) {
      if (typeof value[field] === "string" && value[field].trim()) entry[field] = value[field].trim().slice(0, 3000);
    });
    return entry;
  }
  function readEntries() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) return null;
      return data.map(normalized).filter(Boolean);
    } catch (err) {
      return null;
    }
  }
  function saveEntries(entries) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      return true;
    } catch (err) {
      return false;
    }
  }

  roots.forEach(function (root) {
    const form = root.querySelector("[data-pa-form]");
    const titleInput = root.querySelector("[data-pa-title]");
    const textInput = root.querySelector("[data-pa-text]");
    const situationInput = root.querySelector("[data-pa-situation]");
    const intentionInput = root.querySelector("[data-pa-intention]");
    const actionInput = root.querySelector("[data-pa-action]");
    const contextDetails = root.querySelector("[data-pa-context]");
    const saveButton = root.querySelector("[data-pa-save]");
    const cancelButton = root.querySelector("[data-pa-cancel]");
    const list = root.querySelector("[data-pa-items]");
    const count = root.querySelector("[data-pa-count]");
    const feedback = root.querySelector("[data-pa-feedback]");
    const downloadButton = root.querySelector("[data-pa-download]");
    const jsonDownloadButton = root.querySelector("[data-pa-download-json]");
    const restoreInput = root.querySelector("[data-pa-restore]");
    if (![form, titleInput, textInput, situationInput, intentionInput, actionInput, saveButton, cancelButton, list, count, feedback, downloadButton, restoreInput].every(Boolean)) return;

    let editingId = null;
    const optionalContext = function () {
      const fields = { situation: situationInput, intention: intentionInput, action: actionInput };
      const notes = {};
      Object.keys(fields).forEach(function (name) {
        const value = fields[name].value.trim();
        if (value) notes[name] = value.slice(0, 3000);
      });
      return notes;
    };
    function status(message, error) {
      feedback.textContent = message || "";
      feedback.dataset.error = error ? "true" : "false";
    }
    function clearEditor() {
      editingId = null;
      form.reset();
      if (contextDetails) contextDetails.open = false;
      saveButton.textContent = "Add affirmation";
      cancelButton.hidden = true;
    }
    function render() {
      const entries = readEntries();
      list.replaceChildren();
      if (entries === null) {
        count.textContent = "—";
        downloadButton.disabled = true;
        if (jsonDownloadButton) jsonDownloadButton.disabled = true;
        status("Saved affirmations could not be read. Please check this browser's site-data settings.", true);
        return;
      }
      count.textContent = String(entries.length);
      downloadButton.disabled = entries.length === 0;
      if (jsonDownloadButton) jsonDownloadButton.disabled = entries.length === 0;
      if (!entries.length) {
        const empty = document.createElement("p");
        empty.className = "personalized-empty";
        empty.textContent = "Your saved affirmations will appear here.";
        list.appendChild(empty);
      }
      entries.slice().reverse().forEach(function (entry, index) {
        const article = document.createElement("article");
        article.className = "personalized-item";
        const heading = document.createElement("h4");
        heading.textContent = entry.title || "Affirmation " + (entries.length - index);
        const text = document.createElement("p");
        text.textContent = entry.text;
        const optionalFields = [
          ["My situation", entry.situation],
          ["My intention", entry.intention],
          ["Meaningful action", entry.action]
        ].filter(function (pair) { return !!pair[1]; });
        const notes = document.createElement("details");
        notes.className = "pa-saved-context";
        if (optionalFields.length) {
          const summary = document.createElement("summary");
          summary.textContent = "View my situation, intention & action";
          notes.appendChild(summary);
          optionalFields.forEach(function (pair) {
            const row = document.createElement("div");
            row.className = "pa-saved-context-row";
            const key = document.createElement("strong");
            key.textContent = pair[0];
            const value = document.createElement("p");
            value.textContent = pair[1];
            row.append(key, value);
            notes.appendChild(row);
          });
        }
        const actions = document.createElement("div");
        actions.className = "personalized-item-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.textContent = "Edit";
        edit.setAttribute("aria-label", "Edit " + heading.textContent);
        edit.addEventListener("click", function () {
          editingId = entry.id;
          titleInput.value = entry.title;
          textInput.value = entry.text;
          situationInput.value = entry.situation || "";
          intentionInput.value = entry.intention || "";
          actionInput.value = entry.action || "";
          if (contextDetails) contextDetails.open = !!(entry.situation || entry.intention || entry.action);
          saveButton.textContent = "Save changes";
          cancelButton.hidden = false;
          form.scrollIntoView({ behavior: "smooth", block: "center" });
          textInput.focus();
          status("Editing this affirmation. Save changes when ready.", false);
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Delete";
        remove.setAttribute("aria-label", "Delete " + heading.textContent);
        remove.addEventListener("click", function () {
          if (!window.confirm("Delete this affirmation from this browser?")) return;
          const current = readEntries();
          if (current === null || !saveEntries(current.filter(function (x) { return x.id !== entry.id; }))) {
            status("Could not delete the affirmation. Browser storage may be unavailable.", true);
            return;
          }
          if (editingId === entry.id) clearEditor();
          render();
          status("Affirmation deleted from this browser.", false);
        });
        actions.append(edit, remove);
        article.append(heading, text);
        if (optionalFields.length) article.appendChild(notes);
        article.appendChild(actions);
        list.appendChild(article);
      });
    }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const text = textInput.value.trim();
      if (!text) {
        textInput.focus();
        status("Please write an affirmation before saving.", true);
        return;
      }
      const current = readEntries();
      if (current === null) {
        status("Browser storage is unavailable. Your entry was not saved.", true);
        return;
      }
      const context = optionalContext();
      if (editingId) {
        const index = current.findIndex(function (x) { return x.id === editingId; });
        if (index === -1) {
          status("This entry no longer exists. Cancel editing and try again.", true);
          return;
        }
        const next = { ...current[index], title: titleInput.value.trim(), text };
        ["situation", "intention", "action"].forEach(function (field) {
          if (context[field]) next[field] = context[field];
          else delete next[field];
        });
        current[index] = next;
      } else {
        current.push({ id: newId(), title: titleInput.value.trim(), text, createdAt: new Date().toISOString(), ...context });
      }
      if (!saveEntries(current)) {
        status("Could not save. Browser storage may be blocked or full. Try downloading a backup.", true);
        return;
      }
      clearEditor();
      render();
      status("Saved in this browser on this device.", false);
    });
    cancelButton.addEventListener("click", function () {
      clearEditor();
      status("Editing canceled.", false);
    });
    downloadButton.addEventListener("click", async function () {
      const entries = readEntries();
      if (entries === null || !entries.length) return;
      try {
        if (!window.InnerDivinePdfBackup) throw new Error("PDF export script unavailable");
        await window.InnerDivinePdfBackup.download(entries);
        status("PDF downloaded. Keep the original PDF for restoring later.", false);
      } catch (err) {
        status("Could not prepare the PDF backup in this browser. You can use the advanced JSON backup instead.", true);
      }
    });
    if (jsonDownloadButton) jsonDownloadButton.addEventListener("click", function () {
      const entries = readEntries();
      if (entries === null || !entries.length) return;
      const payload = JSON.stringify({ format: "innerdivine-personal-affirmations", version: 1, affirmations: entries }, null, 2);
      const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "innerdivine-personal-affirmations.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      status("JSON backup downloaded. Keep it in a safe place.", false);
    });
    restoreInput.addEventListener("change", async function () {
      const file = restoreInput.files && restoreInput.files[0];
      restoreInput.value = "";
      if (!file) return;
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      if (file.size > (isPdf ? 35 : 8) * 1024 * 1024) {
        status("This backup is too large to import into browser storage.", true);
        return;
      }
      try {
        const data = isPdf
          ? await window.InnerDivinePdfBackup.read(file)
          : JSON.parse(await file.text());
        const array = Array.isArray(data) ? data : data && data.affirmations;
        if (!Array.isArray(array)) throw new Error("Invalid format");
        const incoming = array.map(normalized).filter(Boolean);
        if (!incoming.length) {
          status("This file does not contain any valid affirmations.", true);
          return;
        }
        const current = readEntries();
        if (current === null) throw new Error("Storage unavailable");
        if (!window.confirm("Import " + incoming.length + " affirmations into this browser? Existing entries will be kept.")) return;
        const existingIds = new Set(current.map(function (x) { return x.id; }));
        incoming.forEach(function (entry) {
          if (existingIds.has(entry.id)) entry.id = newId();
          existingIds.add(entry.id);
        });
        if (!saveEntries(current.concat(incoming))) throw new Error("Storage full");
        clearEditor();
        render();
        status("Imported " + incoming.length + " affirmations into this browser.", false);
      } catch (err) {
        status(isPdf
          ? "Could not restore this PDF. Please select the original PDF backup downloaded from InnerDivine, not an ordinary or scanned PDF."
          : "Could not import that backup. Please select a valid InnerDivine JSON backup file.", true);
      }
    });
    window.addEventListener("storage", function (event) {
      if (event.key === STORAGE_KEY) render();
    });
    render();
  });
})();
