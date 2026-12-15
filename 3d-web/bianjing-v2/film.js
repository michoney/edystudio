(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const video = byId('film');
  const cover = byId('play');
  const loading = byId('wait');
  const error = byId('fault');
  const chapters = [...document.querySelectorAll('#chapters button')];
  const playlist = 'media/film.m3u8';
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

  function failed() {
    loading.hidden = true;
    error.hidden = false;
    started = false;
    if (player) {
      player.destroy();
      player = null;
    }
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
    loading.hidden = false;
    lastPosition = seconds;
    pending = seconds;
    selectChapter(seconds);
    if (started) {
      seek();
      play();
      return;
    }
    started = true;
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = playlist;
      play();
    } else if (window.Hls && Hls.isSupported()) {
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
    if (!video.paused && error.hidden) loading.hidden = false;
  });
  for (const event of ['playing', 'seeked', 'canplay', 'pause', 'ended']) {
    video.addEventListener(event, () => { loading.hidden = true; });
  }
  video.addEventListener('error', () => { if (started && !player) failed(); });
  cover.addEventListener('click', () => start(0));
  byId('retry').addEventListener('click', () => start(lastPosition));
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
