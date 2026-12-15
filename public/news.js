document.querySelectorAll('[data-news-topic]').forEach((select) => {
  select.addEventListener('change', () => select.form.requestSubmit());
});

document.querySelectorAll('.news-video-preview').forEach((preview) => {
  const playButton = preview.querySelector('button');
  playButton.addEventListener('click', () => {
    const player = document.createElement('iframe');
    player.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(preview.dataset.videoId)}?playsinline=1&autoplay=1`;
    player.title = preview.dataset.videoTitle;
    player.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    preview.replaceChildren(player);
  });
});

const selectedTopic = new URLSearchParams(location.search).get('topic');
const topicResults = document.querySelector('.news-topic-result');
if (selectedTopic && topicResults) {
  requestAnimationFrame(() => topicResults.scrollIntoView({ block: 'start' }));
}
