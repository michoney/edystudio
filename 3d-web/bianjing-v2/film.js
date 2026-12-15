(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const video = byId('film');
  const cover = byId('play');
  const loading = byId('wait');
  const error = byId('fault');
  const chapters = [...document.querySelectorAll('#chapters button')];
  const playlist = 'media/film.m3u8';
  const canUseNative = Boolean(video.canPlayType('application/vnd.apple.mpegurl'));
  const canUseHls = Boolean(window.Hls && Hls.isSupported());
  // Prefer the platform's HLS player on Apple devices.
  let useNative = canUseNative && (!canUseHls || !window.MediaSource || /^Apple/.test(navigator.vendor));
  let waitTimer;
  let player = null;
  let pending = null;
  let lastPosition = 0;
  let active = 0;
  let started = false;

  function selectChapter(seconds) {
    let next = 0;
    for (const [index, button] of chapters.entries()) {
      if (seconds >= Number(button.dataset.t)) next = index;
    }
    if (active === next) return;
    chapters[active].removeAttribute('aria-current');
    active = next;
    const chapter = chapters[next];
    chapter.setAttribute('aria-current', 'true');
    byId('number').textContent = String(next + 1).padStart(2, '0');
    byId('title').textContent = chapter.querySelector('b').textContent;
    byId('en').textContent = chapter.dataset.en;
  }

  function clearWait() {
    clearTimeout(waitTimer);
    loading.hidden = true;
    if (started) error.hidden = true;
  }

  function showWait() {
    if (!started) return;
    clearTimeout(waitTimer);
    loading.hidden = false;
    waitTimer = setTimeout(() => {
      if (!started || video.paused || video.readyState >= 3) return;
      loading.hidden = true;
      error.querySelector('p').textContent = '仍在加载，可继续等待或重新加载';
      error.hidden = false;
    }, 14000);
  }

  function stopSource() {
    started = false;
    clearWait();
    if (player) {
      player.destroy();
      player = null;
    }
    video.removeAttribute('src');
    video.load();
  }

  function failed() {
    stopSource();
    error.querySelector('p').textContent = '暂时无法载入影片';
    error.hidden = false;
  }

  function play() {
    video.play().catch(reason => {
      // A new seek may interrupt the previous play request.
      if (reason.name === 'AbortError') return;
      if (reason.name === 'NotAllowedError') loading.hidden = true;
      else failed();
    });
  }

  function seek() {
    if (pending === null || !video.readyState) return;
    const position = pending;
    pending = null;
    if (Math.abs(video.currentTime - position) > 0.04) video.currentTime = position;
  }

  function start(seconds) {
    cover.hidden = true;
    error.hidden = true;
    lastPosition = seconds;
    pending = seconds;
    selectChapter(seconds);
    if (started) {
      showWait();
      seek();
      play();
      return;
    }
    started = true;
    showWait();
    if (useNative) {
      video.src = playlist;
      play();
    } else if (canUseHls) {
      const instance = new Hls({
        startPosition: seconds,
        maxBufferLength: 20,
        maxMaxBufferLength: 32,
        backBufferLength: 12
      });
      player = instance;
      instance.on(Hls.Events.ERROR, (_, detail) => {
        if (detail.fatal && player === instance) failed();
      });
      instance.on(Hls.Events.MEDIA_ATTACHED, () => {
        instance.loadSource(playlist);
        play();
      });
      instance.attachMedia(video);
    } else {
      failed();
    }
  }

  video.addEventListener('loadedmetadata', seek);
  video.addEventListener('timeupdate', () => {
    if (pending !== null || !started) return;
    lastPosition = video.currentTime;
    selectChapter(lastPosition);
  });
  video.addEventListener('waiting', () => {
    if (!video.paused && error.hidden) showWait();
  });
  for (const event of ['playing', 'seeked', 'canplay', 'pause', 'ended']) {
    video.addEventListener(event, clearWait);
  }
  video.addEventListener('error', () => { if (started && !player) failed(); });
  cover.addEventListener('click', () => start(0));
  byId('retry').addEventListener('click', () => {
    const resume = pending ?? lastPosition;
    if (started) stopSource();
    if (canUseHls && canUseNative) useNative = !useNative;
    start(resume);
  });
  chapters.forEach(button => {
    button.addEventListener('click', () => {
      const seconds = Number(button.dataset.t);
      start(seconds ? seconds + 0.08 : 0);
      if (byId('screen').getBoundingClientRect().top < 0) {
        byId('screen').scrollIntoView({ block: 'center' });
      }
    });
  });
})();
