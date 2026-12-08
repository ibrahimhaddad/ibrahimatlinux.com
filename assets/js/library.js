/*
 * Library filtering.
 *
 * Everything is already in the page as real HTML, which is what search engines
 * and anyone with JavaScript disabled will see. This script only hides and
 * shows what is already there, so the page works fine without it.
 *
 * It reads ?type=, ?topic= and ?year= from the address bar on load, and writes
 * the active filters back, so a filtered view can be bookmarked or shared.
 *
 * Format and Topic are chips. Year is a menu, because there are twenty of them
 * and a chip each was a wall with dead ends in it. The menu is built by
 * build.py from the data, so a new year appears there on its own.
 */
(function () {
  'use strict';

  var grid = document.getElementById('lib-grid');
  var rows = document.getElementById('lib-rows');
  if (!grid && !rows) return;

  var items   = document.querySelectorAll('#lib-grid .pub, #lib-rows .row');
  var count   = document.getElementById('count');
  var heading = document.getElementById('rows-heading');
  var empty   = document.getElementById('lib-empty');
  var search  = document.querySelector('.search');
  var yearSel = document.getElementById('lib-year');
  // from and to mirror the bounds of whichever year is chosen. Either can stay
  // null, which is how the open-ended periods at each end work.
  var state   = { type: 'all', topic: 'all', year: 'all', from: null, to: null, q: '' };

  // Each option's label without its count, kept once so the count can be
  // rewritten as the other filters change without the text accumulating.
  var yearOpts = yearSel ? Array.prototype.slice.call(yearSel.options) : [];
  yearOpts.forEach(function (o) {
    o.dataset.label = o.textContent.replace(/\s*\(\d+\)\s*$/, '');
  });

  function bounds(el) {
    return {
      from: el.dataset.from ? parseInt(el.dataset.from, 10) : null,
      to:   el.dataset.to   ? parseInt(el.dataset.to,   10) : null
    };
  }

  function okType(el)  { return state.type  === 'all' || el.dataset.type === state.type; }
  // data-topic holds one or more topics, space separated, so an item can sit
  // under several filters at once.
  function okTopic(el) {
    return state.topic === 'all' ||
           (el.dataset.topic || '').split(' ').indexOf(state.topic) > -1;
  }
  function okQuery(el) {
    return !state.q || el.textContent.toLowerCase().indexOf(state.q) > -1;
  }
  function okYear(el) {
    if (state.year === 'all') return true;
    var y = parseInt(el.dataset.year, 10);
    return (state.from === null || y >= state.from) &&
           (state.to   === null || y <= state.to);
  }

  /* Re-count the menu against whatever Format, Topic and the search box are
     currently allowing. Static counts would be a lie the moment a second filter
     was on: "2025 (22)" next to Books, when only one of those is a book. An
     option that can return nothing is disabled, unless it is the one selected,
     because a disabled option the browser still shows as chosen reads as a bug. */
  function recount() {
    if (!yearSel) return;
    var byYear = {};
    items.forEach(function (el) {
      if (okType(el) && okTopic(el) && okQuery(el)) {
        var y = el.dataset.year;
        byYear[y] = (byYear[y] || 0) + 1;
      }
    });
    yearOpts.forEach(function (o) {
      if (o.value === 'all') return;
      var b = bounds(o), n = 0;
      for (var y in byYear) {
        var yi = parseInt(y, 10);
        if ((b.from === null || yi >= b.from) && (b.to === null || yi <= b.to)) {
          n += byYear[y];
        }
      }
      o.textContent = o.dataset.label + ' (' + n + ')';
      o.disabled = n === 0 && !o.selected;
    });
  }

  function apply() {
    var shown = 0, gridShown = 0, rowsShown = 0;

    items.forEach(function (el) {
      var ok = okType(el) && okTopic(el) && okYear(el) && okQuery(el);
      el.classList.toggle('is-hidden', !ok);
      if (ok) {
        shown++;
        if (el.classList.contains('pub')) { gridShown++; } else { rowsShown++; }
      }
    });

    if (count) {
      count.textContent = shown;
      count.parentNode.setAttribute('aria-live', 'polite');
    }

    // Never leave a heading sitting above nothing.
    if (grid)    grid.classList.toggle('is-hidden', gridShown === 0);
    if (heading) heading.classList.toggle('is-hidden', rowsShown === 0);
    if (rows)    rows.classList.toggle('is-hidden', rowsShown === 0);
    if (empty)   empty.classList.toggle('is-on', shown === 0);

    recount();
  }

  function setChip(group, value) {
    var chip = document.querySelector(
      '.chip[data-filter="' + group + '"][data-value="' + value + '"]');
    if (!chip) return false;
    document.querySelectorAll('.chip[data-filter="' + group + '"]').forEach(function (c) {
      c.classList.remove('is-on');
      c.setAttribute('aria-pressed', 'false');
    });
    chip.classList.add('is-on');
    chip.setAttribute('aria-pressed', 'true');
    state[group] = value;
    return true;
  }

  /* Accepts a period value such as 2019-2022 and a bare year alike, so links
     shared before the menu existed still land on the right view. */
  function setYear(value) {
    if (!yearSel) return false;
    var opt = null;
    yearOpts.forEach(function (o) { if (o.value === value) opt = o; });
    if (!opt) return false;
    yearSel.value = value;
    state.year = value;
    var b = bounds(opt);
    state.from = b.from;
    state.to   = b.to;
    return true;
  }

  function updateUrl() {
    if (!window.history || !window.history.replaceState) return;
    var p = new URLSearchParams();
    if (state.type  !== 'all') p.set('type',  state.type);
    if (state.topic !== 'all') p.set('topic', state.topic);
    if (state.year  !== 'all') p.set('year',  state.year);
    var qs = p.toString();
    window.history.replaceState({}, '', window.location.pathname + (qs ? '?' + qs : ''));
  }

  document.querySelectorAll('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      setChip(chip.dataset.filter, chip.dataset.value);
      apply();
      updateUrl();
    });
  });

  if (yearSel) {
    yearSel.addEventListener('change', function () {
      setYear(yearSel.value);
      apply();
      updateUrl();
    });
  }

  if (search) {
    search.addEventListener('input', function () {
      state.q = search.value.toLowerCase().trim();
      apply();
    });
  }

  var params = new URLSearchParams(window.location.search);
  ['type', 'topic'].forEach(function (group) {
    var val = params.get(group);
    if (val) setChip(group, val);
  });
  if (params.get('year')) setYear(params.get('year'));

  apply();
})();
