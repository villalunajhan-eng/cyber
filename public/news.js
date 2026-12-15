document.querySelectorAll('[data-news-topic]').forEach((select) => {
  select.addEventListener('change', () => select.form.requestSubmit());
});
