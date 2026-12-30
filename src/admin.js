import './style.css'
import { supabase } from './supabase.js'

const STATUS_LABELS = {
  new: 'Новая',
  called: 'Перезвонили',
  scheduled: 'Записан',
  completed: 'Завершена',
  cancelled: 'Отменена',
}

const STATUS_BADGE_CLASS = {
  new: 'bg-[#FDF1EC] text-terracotta border-terracotta/30',
  called: 'bg-linen text-ink border-ink/20',
  scheduled: 'bg-[#EAF5EE] text-forest border-forest/30',
  completed: 'bg-paper text-ink-muted border-ink/15',
  cancelled: 'bg-paper text-ink-muted/70 border-ink/10',
}

let allRows = []
let activeFilter = 'all'
let searchTerm = ''

const authView = document.getElementById('auth-view')
const dashView = document.getElementById('dashboard-view')
const logoutBtn = document.getElementById('btn-logout')
const authError = document.getElementById('auth-error')
const loginForm = document.getElementById('login-form')
const loginBtn = document.getElementById('btn-login')
const listEl = document.getElementById('appointments-list')
const noticeEl = document.getElementById('dash-notice')
const searchInput = document.getElementById('search-input')
const refreshBtn = document.getElementById('btn-refresh')

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatDate(iso) {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function updateStats() {
  document.getElementById('stat-new').textContent = allRows.filter((r) => r.status === 'new').length
  document.getElementById('stat-called').textContent = allRows.filter((r) => r.status === 'called').length
  document.getElementById('stat-scheduled').textContent = allRows.filter((r) => r.status === 'scheduled').length
  document.getElementById('stat-total').textContent = allRows.length
}

function renderList() {
  const q = searchTerm.trim().toLowerCase()
  const filtered = allRows.filter((row) => {
    if (activeFilter !== 'all' && row.status !== activeFilter) return false
    if (!q) return true
    return (
      (row.owner_name || '').toLowerCase().includes(q) ||
      (row.phone || '').toLowerCase().includes(q) ||
      (row.reason || '').toLowerCase().includes(q) ||
      (row.pet_type || '').toLowerCase().includes(q)
    )
  })

  if (!filtered.length) {
    listEl.innerHTML =
      '<div class="rounded-[6px] bg-surface p-8 text-center text-[14.5px] text-ink-muted rule-all">Заявок по выбранному фильтру пока нет.</div>'
    return
  }

  listEl.innerHTML = filtered
    .map((row) => {
      const cleanTel = (row.phone || '').replace(/[^\d+]/g, '')
      const badgeCls = STATUS_BADGE_CLASS[row.status] || STATUS_BADGE_CLASS.new
      const optionsHtml = Object.entries(STATUS_LABELS)
        .map(
          ([val, label]) =>
            `<option value="${val}" ${row.status === val ? 'selected' : ''}>${label}</option>`
        )
        .join('')

      return `
        <article data-row-id="${row.id}" class="rounded-[6px] bg-surface p-5 rule-all">
          <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div class="space-y-1.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2.5">
                <span class="inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[12px] font-medium ${badgeCls}">
                  ${STATUS_LABELS[row.status] || row.status}
                </span>
                <span class="text-[12.5px] text-ink-muted tabular-nums">${formatDate(row.created_at)}</span>
                <span class="text-[12.5px] text-ink-muted">· ${escapeHtml(row.pet_type)}</span>
                ${
                  row.preferred_doctor
                    ? `<span class="text-[12.5px] text-ink-muted">· ${escapeHtml(row.preferred_doctor)}</span>`
                    : ''
                }
              </div>

              <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-1">
                <h2 class="font-editorial text-[20px] font-medium text-ink">${escapeHtml(row.owner_name)}</h2>
                <a href="tel:${escapeHtml(cleanTel)}" class="text-[16px] font-medium text-terracotta hover:underline tabular-nums">
                  ${escapeHtml(row.phone)}
                </a>
              </div>

              ${
                row.reason
                  ? `<p class="text-[14.5px] leading-relaxed text-ink max-w-[68ch] pt-1">${escapeHtml(row.reason)}</p>`
                  : '<p class="text-[13.5px] text-ink-muted/70 pt-1">Причина визита не указана</p>'
              }
            </div>

            <div class="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
              <label class="sr-only" for="status-${row.id}">Статус заявки</label>
              <select
                id="status-${row.id}"
                data-status-select="${row.id}"
                class="min-h-[38px] rounded-[5px] rule-all bg-paper px-3 py-1.5 text-[13.5px] font-medium text-ink cursor-pointer"
              >
                ${optionsHtml}
              </select>
              <button
                type="button"
                data-delete-row="${row.id}"
                class="text-[12.5px] text-ink-muted hover:text-terracotta underline underline-offset-4 cursor-pointer self-end"
              >
                Удалить
              </button>
            </div>
          </div>

          <div class="mt-4 pt-3 rule-t flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              data-note-input="${row.id}"
              value="${escapeHtml(row.admin_note || '')}"
              placeholder="Комментарий администратора (время записи, к кому записан…)"
              class="flex-1 min-h-[38px] rounded-[5px] rule-all bg-paper/50 px-3 py-1.5 text-[13.5px] text-ink placeholder:text-ink-muted/60 focus:bg-surface focus:border-ink"
            />
            <button
              type="button"
              data-save-note="${row.id}"
              class="min-h-[38px] rounded-[5px] rule-all bg-paper px-3.5 py-1.5 text-[13px] font-medium text-ink hover:bg-linen transition-colors duration-200 cursor-pointer shrink-0"
            >
              Сохранить заметку
            </button>
          </div>
        </article>
      `
    })
    .join('')

  // Bind status changes
  listEl.querySelectorAll('[data-status-select]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = sel.getAttribute('data-status-select')
      const status = sel.value
      const { error } = await supabase.from('appointments').update({ status }).eq('id', id)
      if (error) {
        showNotice(`Ошибка обновления статуса: ${error.message}`)
        return
      }
      const row = allRows.find((r) => r.id === id)
      if (row) row.status = status
      updateStats()
      renderList()
      showNotice('Статус заявки обновлён.')
    })
  })

  // Bind notes
  listEl.querySelectorAll('[data-save-note]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-save-note')
      const input = listEl.querySelector(`[data-note-input="${id}"]`)
      const note = (input?.value || '').trim()
      btn.disabled = true
      btn.textContent = 'Сохраняем…'
      const { error } = await supabase
        .from('appointments')
        .update({ admin_note: note || null })
        .eq('id', id)
      btn.disabled = false
      btn.textContent = 'Сохранить заметку'
      if (error) {
        showNotice(`Ошибка сохранения заметки: ${error.message}`)
        return
      }
      const row = allRows.find((r) => r.id === id)
      if (row) row.admin_note = note || null
      showNotice('Комментарий сохранён.')
    })
  })

  // Bind delete
  listEl.querySelectorAll('[data-delete-row]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-row')
      if (!window.confirm('Удалить эту заявку из журнала?')) return
      const { error } = await supabase.from('appointments').delete().eq('id', id)
      if (error) {
        showNotice(`Ошибка удаления: ${error.message}`)
        return
      }
      allRows = allRows.filter((r) => r.id !== id)
      updateStats()
      renderList()
      showNotice('Заявка удалена.')
    })
  })
}

let noticeTimer = null
function showNotice(text) {
  if (!noticeEl) return
  noticeEl.textContent = text
  noticeEl.hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    noticeEl.hidden = true
  }, 3500)
}

async function loadAppointments() {
  if (refreshBtn) {
    refreshBtn.disabled = true
    refreshBtn.textContent = 'Загрузка…'
  }
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (refreshBtn) {
    refreshBtn.disabled = false
    refreshBtn.textContent = 'Обновить'
  }

  if (error) {
    showNotice(`Не удалось загрузить заявки: ${error.message}`)
    return
  }
  allRows = data || []
  updateStats()
  renderList()
}

function setSignedInUI(isSignedIn) {
  authView.hidden = isSignedIn
  dashView.hidden = !isSignedIn
  logoutBtn.hidden = !isSignedIn
  if (isSignedIn) {
    loadAppointments()
  }
}

loginForm?.addEventListener('submit', async (e) => {
  e.preventDefault()
  authError.hidden = true
  const email = document.getElementById('login-email').value.trim()
  const password = document.getElementById('login-password').value

  loginBtn.disabled = true
  loginBtn.textContent = 'Проверяем…'
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  loginBtn.disabled = false
  loginBtn.textContent = 'Войти'

  if (error) {
    authError.textContent = 'Неверный email или пароль. Проверьте данные учётной записи в Supabase Auth.'
    authError.hidden = false
    authError.focus()
    return
  }
  setSignedInUI(true)
})

logoutBtn?.addEventListener('click', async () => {
  await supabase.auth.signOut()
  setSignedInUI(false)
})

document.querySelectorAll('[data-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeFilter = btn.getAttribute('data-filter') || 'all'
    document.querySelectorAll('[data-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn))
    })
    renderList()
  })
})

searchInput?.addEventListener('input', () => {
  searchTerm = searchInput.value
  renderList()
})

refreshBtn?.addEventListener('click', loadAppointments)

// Check existing session on load
supabase.auth.getSession().then(({ data }) => {
  setSignedInUI(Boolean(data?.session))
})
