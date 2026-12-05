/* WebDrop — turns reminder rules into concrete times.
   The same list is handed to the OS (iOS/Android local notifications, the desktop
   background service), so reminders fire even when the app is closed and offline. */
(function (root) {
  const MIN = 60000;
  const hm = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };

  function inQuiet(ts, quiet) {
    if (!quiet || !quiet.on) return false;
    const d = new Date(ts), m = d.getHours() * 60 + d.getMinutes();
    const a = hm(quiet.from), b = hm(quiet.to);
    return a <= b ? (m >= a && m < b) : (m >= a || m < b);
  }

  /** All occurrences of one reminder in (from, to]. */
  function occurrences(r, from, to) {
    const out = [];
    if (!r.enabled) return out;
    const push = (ts) => {
      if (ts > from && ts <= to) out.push({ key: r.id + '@' + ts, at: ts, reminderId: r.id, title: r.title, body: r.message || r.title });
    };
    if (r.type === 'once') { push(r.at); return out; }

    const day = new Date(from); day.setHours(0, 0, 0, 0);
    for (let guard = 0; day.getTime() <= to && guard < 400; guard++, day.setDate(day.getDate() + 1)) {
      if (r.days && r.days.length && !r.days.includes(day.getDay())) continue;
      const y = day.getFullYear(), mo = day.getMonth(), dd = day.getDate();
      const at = (mins) => new Date(y, mo, dd, Math.floor(mins / 60), mins % 60).getTime();
      if (r.type === 'interval') {
        const step = Math.max(5, Number(r.every) || 60);
        for (let m = hm(r.from || '08:00'); m <= hm(r.to || '22:00'); m += step) push(at(m));
      } else {
        (r.times || []).forEach(t => push(at(hm(t))));
      }
    }
    return out;
  }

  function between(reminders, from, to, settings) {
    const quiet = settings && settings.quiet;
    return reminders.flatMap(r => occurrences(r, from, to))
      .filter(o => !inQuiet(o.at, quiet))
      .sort((a, b) => a.at - b.at);
  }

  function upcoming(reminders, from, days, limit, settings) {
    return between(reminders, from, from + days * 1440 * MIN, settings).slice(0, limit);
  }

  function describe(r) {
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const d = r.days || [];
    const days = !d.length || d.length === 7 ? 'Every day'
      : d.length === 5 && [1, 2, 3, 4, 5].every(x => d.includes(x)) ? 'Weekdays'
      : d.length === 2 && d.includes(0) && d.includes(6) ? 'Weekends'
      : d.slice().sort().map(x => names[x]).join(', ');
    if (r.type === 'once') return 'Once · ' + new Date(r.at).toLocaleString([], { hour: '2-digit', minute: '2-digit' });
    if (r.type === 'interval') {
      const e = Number(r.every);
      const ev = e % 60 === 0 ? (e === 60 ? 'hour' : e / 60 + ' h') : e + ' min';
      return `Every ${ev} · ${fmt(r.from)}–${fmt(r.to)} · ${days}`;
    }
    return (r.times || []).map(fmt).join(', ') + ' · ' + days;
  }

  function fmt(t) {
    const m = hm(t);
    return new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  root.WD = root.WD || {};
  root.WD.schedule = { occurrences, between, upcoming, describe, fmt, hm, inQuiet };
})(window);
