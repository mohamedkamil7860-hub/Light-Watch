'use strict';

const L = window.LightWatch;
const $ = id => document.getElementById(id);
const key = 'lightwatch-faults-v1';
const tokenKey = 'lightwatch-session';

let records = [];
let token = sessionStorage.getItem(tokenKey);

function message(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
}

function authMessage(text, error = false) {
  $('login-message').textContent = text;
  $('login-message').classList.toggle('error', error);
}

async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    logout('Session expired. Please sign in again.');
    throw Error(data.error || 'Session expired.');
  }

  if (!response.ok) throw Error(data.error || 'API request failed.');
  return data;
}

function showDashboard() {
  $('login-panel').hidden = true;
  $('dashboard').hidden = false;
}

function logout(reason = 'Signed out.') {
  token = null;
  sessionStorage.removeItem(tokenKey);
  records = [];
  $('dashboard').hidden = true;
  $('login-panel').hidden = false;
  authMessage(reason);
}

function option(el, value) {
  const o = document.createElement('option');
  o.value = value;
  o.textContent = value;
  el.append(o);
}

L.zones.forEach(x => option($('zone'), x));
L.faults.forEach(x => option($('fault'), x));
L.priorities.forEach(x => option($('priority'), x));

function cell(row, primary, secondary) {
  const td = document.createElement('td');
  td.textContent = primary;
  if (secondary) {
    const small = document.createElement('small');
    small.textContent = secondary;
    td.append(small);
  }
  row.append(td);
  return td;
}

const when = value => {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp)
    ? 'Not available'
    : new Date(timestamp).toLocaleString();
};

function utcWhen(value) {
  const timestamp = Date.parse(value);
  if (!value || Number.isNaN(timestamp)) return 'Not assigned';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'
  }).format(new Date(timestamp)) + ' UTC';
}

function render() {
  const stats = L.totals(records);
  Object.keys(stats).forEach(k => $(k).textContent = stats[k]);

  const visible = L.filter(records, $('filter').value).slice().reverse();
  $('records').replaceChildren();
  $('empty').hidden = visible.length !== 0;

  for (const r of visible) {
    const row = document.createElement('tr');
    cell(row, r.asset, r.zone);
    cell(row, r.fault, r.details);
    cell(row, when(r.createdAt));

    const priority = L.priorityLabel(r);
    const priorityCell = document.createElement('td');
    const tag = document.createElement('span');
    tag.className = 'priority-tag';
    if (priority !== 'Not assigned') {
      tag.classList.add('priority-' + priority.toLowerCase());
    }
    tag.textContent = priority;
    priorityCell.append(tag);
    row.append(priorityCell);

    cell(row, utcWhen(L.deadlineLabel(r)));

    const statusCell = cell(row, '');
    const statusTag = document.createElement('span');
    statusTag.className = 'status ' + r.status;
    statusTag.textContent = r.status === 'open' ? 'Open' : 'Resolved';
    statusCell.append(statusTag);

    const action = cell(row, '');
    if (r.status === 'open') {
      const button = document.createElement('button');
      button.className = 'resolve';
      button.type = 'button';
      button.textContent = 'Resolve';
      button.addEventListener('click', async () => {
        try {
          const result = await api(
            '/reports/' + encodeURIComponent(r.id) + '/resolve',
            { method: 'POST', body: '{}' }
          );
          records = records.map(x => x.id === r.id ? result.report : x);
          message('Fault marked resolved across shared devices.');
          render();
        } catch (e) {
          message(e.message, true);
        }
      });
      action.append(button);
    } else {
      action.textContent = '—';
    }
    $('records').append(row);
  }
}

async function loadReports() {
  const result = await api('/reports');
  records = result.reports;
  render();
  showDashboard();
}

$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const password = $('operator-password').value;

  try {
    const response = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Sign-in failed.');

    token = data.token;
    sessionStorage.setItem(tokenKey, token);
    $('operator-password').value = '';
    await loadReports();
    authMessage('');
  } catch (err) {
    authMessage(err.message, true);
  }
});

$('logout-button').addEventListener('click', () => logout());

$('fault-form').addEventListener('submit', async e => {
  e.preventDefault();

  const input = {
    asset: $('asset').value,
    zone: $('zone').value,
    fault: $('fault').value,
    priority: $('priority').value,
    details: $('details').value
  };

  try {
    L.report(records, input, 'validation-' + Date.now());

    const result = await api('/reports', {
      method: 'POST',
      body: JSON.stringify(input)
    });

    records.push(result.report);
    e.target.reset();
    message('Report created and shared across devices.');
    render();
  } catch (err) {
    message(err.message, true);
  }
});

$('export-local').addEventListener('click', () => {
  try {
    const local = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(local)) throw Error('Invalid local report data.');

    const blob = new Blob([JSON.stringify(local, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lightwatch-local-reports.json';
    link.click();
    URL.revokeObjectURL(url);
    message('Local reports exported. Original browser data is unchanged.');
  } catch (err) {
    message(err.message, true);
  }
});

$('import-local').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported)) throw Error('Import file must contain a report array.');

    const result = await api('/reports/import', {
      method: 'POST',
      body: JSON.stringify(imported)
    });

    await loadReports();
    message(result.imported + ' reports imported successfully.');
  } catch (err) {
    message(err.message, true);
  } finally {
    e.target.value = '';
  }
});

$('filter').addEventListener('change', render);

fetch('version.json', { cache: 'no-store' })
  .then(r => {
    if (!r.ok) throw Error();
    return r.json();
  })
  .then(v => {
    $('version').textContent =
      v.version + ' / ' + (v.commit || 'unknown').slice(0, 12);
  })
  .catch(() => $('version').textContent = 'Version unavailable');

if (token) {
  loadReports().catch(err => {
    if (token) logout(err.message);
  });
}
