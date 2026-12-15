const arrival = document.querySelector('.login-arrival');
if (arrival) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const removeArrival = () => {
    arrival.classList.add('is-leaving');
    window.setTimeout(() => arrival.remove(), reducedMotion ? 80 : 260);
  };
  arrival.querySelector('[data-dismiss-arrival]')?.addEventListener('click', removeArrival);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') removeArrival();
  }, { once: true });
  window.setTimeout(removeArrival, reducedMotion ? 700 : 2150);
}

function mountMascot(svg) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return;

  const player = document.createElement('div');
  const video = document.createElement('video');
  const maskCanvas = document.createElement('canvas');
  const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!maskContext) return;

  const isArrivalMascot = svg.classList.contains('guardian-flight');
  player.className = isArrivalMascot ? 'guardian-flight mascot-player' : 'dash-guardian-player mascot-player';
  player.setAttribute('aria-hidden', 'true');
  canvas.className = 'mascot-canvas';
  video.className = 'mascot-source';
  video.src = '/cyberwise-mascot.mp4';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  player.append(video, canvas);
  svg.insertAdjacentElement('afterend', player);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scheduleFrame = () => {
    if (reducedMotion || video.paused) return;
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(drawFrame);
    else window.requestAnimationFrame(drawFrame);
  };

  const drawFrame = () => {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

    const sourceHeight = Math.floor(video.videoHeight / 2);
    const scale = Math.min(1, 360 / video.videoWidth, 360 / sourceHeight);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      maskCanvas.width = width;
      maskCanvas.height = height;
    }

    context.drawImage(video, 0, 0, video.videoWidth, sourceHeight, 0, 0, width, height);
    maskContext.drawImage(video, 0, sourceHeight, video.videoWidth, sourceHeight, 0, 0, width, height);

    const color = context.getImageData(0, 0, width, height);
    const mask = maskContext.getImageData(0, 0, width, height).data;
    for (let i = 0; i < color.data.length; i += 4) {
      color.data[i + 3] = Math.round((mask[i] + mask[i + 1] + mask[i + 2]) / 3);
    }
    context.putImageData(color, 0, 0);

    if (!player.classList.contains('is-ready')) {
      player.classList.add('is-ready');
      svg.hidden = true;
    }
    scheduleFrame();
  };

  video.addEventListener('loadeddata', () => {
    video.loop = !reducedMotion;
    drawFrame();
    if (reducedMotion) {
      video.pause();
      return;
    }
    video.play().then(scheduleFrame).catch((error) => {
      console.error('Unable to play the CyberWise mascot video.', error);
    });
  }, { once: true });

  video.addEventListener('error', () => {
    player.remove();
    console.error('Unable to load the CyberWise mascot video.', video.error);
  }, { once: true });
}

document.querySelectorAll('.guardian-flight, .dash-guardian svg').forEach(mountMascot);
