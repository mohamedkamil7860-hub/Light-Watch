'use strict';

const L = window.LightWatch;
const $ = id => document.getElementById(id);
const key = 'lightwatch-faults-v1';

let records = [];

const message = (text, error = false) => {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
};

try {
  const raw = JSON.parse(localStorage.getItem(key) || '[]');

  if (!Array.isArray(raw)) {
    throw Error('Invalid storage');
  }

  records = raw;
} catch {
  message('Saved reports could not be loaded.', true);
}

function save(next) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
    records = next;
    return true;
  } catch {
    message('Unable to save reports in this browser.', true);
    return false;
  }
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

  if (!value || Number.isNaN(timestamp)) {
    return 'Not assigned';
  }

  const formatted = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC'
  }).format(new Date(timestamp));

  return formatted + ' UTC';
}

function render() {
  const stats = L.totals(records);

  Object.keys(stats).forEach(k => {
    $(k).textContent = stats[k];
  });

  const visible = L.filter(records, $('filter').value)
    .slice()
    .reverse();

  $('records').replaceChildren();
  $('empty').hidden = visible.length !== 0;

  for (const r of visible) {
    const row = document.createElement('tr');

    cell(row, r.asset, r.zone);
    cell(row, r.fault, r.details);
    cell(row, when(r.createdAt));

    const priority = L.priorityLabel(r);
    const priorityCell = document.createElement('td');
    const priorityTag = document.createElement('span');

    priorityTag.className = 'priority-tag';

    if (priority !== 'Not assigned') {
      priorityTag.classList.add(
        'priority-' + priority.toLowerCase()
      );
    }

    priorityTag.textContent = priority;
    priorityCell.append(priorityTag);
    row.append(priorityCell);

    cell(row, utcWhen(L.deadlineLabel(r)));

    const statusCell = cell(row, '');
    const statusTag = document.createElement('span');

    statusTag.className = 'status ' + r.status;
    statusTag.textContent =
      r.status === 'open' ? 'Open' : 'Resolved';

    statusCell.append(statusTag);

    const action = cell(row, '');

    if (r.status === 'open') {
      const button = document.createElement('button');

      button.className = 'resolve';
      button.type = 'button';
      button.textContent = 'Resolve';
      button.setAttribute('aria-label', 'Resolve ' + r.asset);

      button.addEventListener('click', () => {
        try {
          if (save(L.resolve(records, r.id))) {
            message('Fault marked resolved.');
            render();
          }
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

function uniqueId() {
  return globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + '-' +
    Math.random().toString(36).slice(2);
}

$('fault-form').addEventListener('submit', e => {
  e.preventDefault();

  try {
    const next = L.report(
      records,
      {
        asset: $('asset').value,
        zone: $('zone').value,
        fault: $('fault').value,
        priority: $('priority').value,
        details: $('details').value
      },
      uniqueId()
    );

    if (save(next)) {
      e.target.reset();
      message('Fault report created successfully.');
      render();
    }
  } catch (err) {
    message(err.message, true);
  }
});

$('filter').addEventListener('change', render);

fetch('version.json', { cache: 'no-store' })
  .then(r => {
    if (!r.ok) {
      throw Error('Version unavailable');
    }

    return r.json();
  })
  .then(v => {
    $('version').textContent =
      v.version + ' / ' + (v.commit || 'unknown').slice(0, 12);
  })
  .catch(() => {
    $('version').textContent = 'Version unavailable';
  });

render();
