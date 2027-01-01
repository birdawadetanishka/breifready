from pathlib import Path


def cut(text, start, end, new=""):
    assert text.count(start) == 1, f"Start not found once: {start}"
    i = text.index(start)
    j = text.find(end, i + len(start))
    assert j != -1, f"End not found: {end}"
    return text[:i] + new + text[j:]


def swap(text, old, new=""):
    assert old in text, f"Not found: {old}"
    return text.replace(old, new)


html_path = Path("frontend/index.html")
js_path = Path("frontend/script.js")
html = html_path.read_text(encoding="utf-8")
js = js_path.read_text(encoding="utf-8")

# HTML: search, Actions, status line, draft heart, hold button
html = cut(html, '<div class="header-tools">', "<h1", "</div>\n\n      ")
html = cut(html, '<p id="header-status"', "</div>")
heading = '<h2 id="composer-heading" class="section-heading">Client message</h2>'
html = cut(html, heading, "</div>", heading + "\n        ")
html = cut(html, '<div class="composer-actions">', '<button type="button" id="analyse-btn"',
           '<div class="composer-actions">\n            '
           '<button type="button" id="clear-btn" class="btn btn-secondary">Clear</button>\n            ')
html = swap(html, "Press Ctrl+Enter to analyse.",
            "Press Ctrl+Enter to analyse. Do not paste confidential details.")
html = swap(html, "Heart any question to bookmark it while preparing your reply.",
            "Edit any question before copying it.")

# JavaScript: remove the matching code
js = cut(js, "function populateHeartButton", "function updateCharCount")
js = swap(js, "syncMenuItemStates();")
js = cut(js, "const heartBtn = document.createElement", "const copyBtn = document.createElement")
js = swap(js, "actionWrap.appendChild(heartBtn);")


js = cut(js, 'const text = document.createElement("p");', "body.appendChild(meta);",
         '''const text = document.createElement("textarea");
      text.className = "checklist-input question-text";
      text.rows = 2;
      text.value = item.question;
      text.setAttribute("aria-label", "Edit question");
      text.addEventListener("input", () => {
        item.question = text.value;
        autoSizeTextarea(text);
      });
      requestAnimationFrame(() => autoSizeTextarea(text));

      ''')


js = cut(js, "let holdTimer = null;", "// Findings category toggles",
         '''function clearMessage() {
    if (state.isAnalysing) return;
    els.messageInput.value = "";
    clearError();
    clearResults();
    updateCharCount();
    els.messageInput.focus();
  }

  ''')
js = cut(js, "if (state.draftSaved &&", "if (!els.inputError.hidden")
js = cut(js, "// Hold to clear", "els.clearHighlightBtn.addEventListener",
         'els.clearBtn.addEventListener("click", clearMessage);\n\n  ')
js = cut(js, 'document.addEventListener("click"', 'window.addEventListener("resize"',
         '''document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.activeFindingId) clearActiveHighlight();
  });

  ''')
js = swap(js, "8011", "8000")


html_path.write_text(html, encoding="utf-8")
js_path.write_text(js, encoding="utf-8")
print("Frontend updated.")