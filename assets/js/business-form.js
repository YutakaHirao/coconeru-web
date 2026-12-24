// 法人ページの資料請求フォーム。ページを移らずに送信し、結果をその場に出す。
// JavaScriptが使えない場合は、フォームが通常どおり送信される（結果は #request-sent / #request-error に戻る）。
(() => {
  const form = document.getElementById("request-form");
  const sent = document.getElementById("request-sent");
  const failed = document.getElementById("request-error");
  if (!form || !sent || !failed) return;
  const button = form.querySelector("button[type=submit]");
  const label = button.textContent;

  const show = (box) => {
    box.classList.add("is-on");
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: "center" });
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    failed.classList.remove("is-on");
    button.disabled = true;
    button.textContent = "送信しています…";
    let ok = false;
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form),
      });
      ok = response.ok && (await response.json()).ok === true;
    } catch (error) {
      ok = false;
    }
    button.disabled = false;
    button.textContent = label;
    if (ok) {
      form.reset();
      form.hidden = true;
      show(sent);
    } else {
      show(failed);
    }
  });
})();
