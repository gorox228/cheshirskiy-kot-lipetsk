import './style.css'

// 1. Live clinic open/closed indicator based on Lipetsk time (UTC+3)
function updateClinicStatus() {
  const indicators = document.querySelectorAll('[data-clinic-status]')
  if (!indicators.length) return

  const now = new Date()
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000
  const lipetsk = new Date(utcMs + 3 * 3600000)
  const minutes = lipetsk.getHours() * 60 + lipetsk.getMinutes()
  const isOpen = minutes >= 9 * 60 && minutes < 21 * 60

  indicators.forEach((el) => {
    const dot = el.querySelector('[data-status-dot]')
    const label = el.querySelector('[data-status-text]')
    if (isOpen) {
      if (dot) {
        dot.classList.remove('bg-[#9A9AA4]')
        dot.classList.add('bg-[#2E7D52]')
      }
      if (label) label.textContent = 'Сегодня до 21:00'
    } else {
      if (dot) {
        dot.classList.remove('bg-[#2E7D52]')
        dot.classList.add('bg-[#9A9AA4]')
      }
      if (label) label.textContent = 'Откроемся в 09:00'
    }
  })
}

// 2. Services interactive directory tabs
function initServiceTabs() {
  const tabButtons = document.querySelectorAll('[data-service-tab]')
  const panels = document.querySelectorAll('[data-service-panel]')
  if (!tabButtons.length) return

  function activate(key) {
    tabButtons.forEach((btn) => {
      const isSelected = btn.getAttribute('data-service-tab') === key
      btn.setAttribute('aria-selected', String(isSelected))
      if (isSelected) {
        btn.classList.add('text-ink', 'border-terracotta')
        btn.classList.remove('text-ink-muted', 'border-transparent')
      } else {
        btn.classList.remove('text-ink', 'border-terracotta')
        btn.classList.add('text-ink-muted', 'border-transparent')
      }
    })
    panels.forEach((panel) => {
      const matches = panel.getAttribute('data-service-panel') === key
      panel.hidden = !matches
    })
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activate(btn.getAttribute('data-service-tab'))
    })
  })

  // Quick-jump links (e.g. exotic animals highlight button)
  document.querySelectorAll('[data-jump-service]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const key = trigger.getAttribute('data-jump-service')
      activate(key)
    })
  })
}

// 3. Phone input mask (+7 (XXX) XXX-XX-XX)
function formatRuPhone(raw) {
  let digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('8')) digits = '7' + digits.slice(1)
  if (!digits.startsWith('7')) digits = '7' + digits
  digits = digits.slice(0, 11)

  let out = '+7'
  if (digits.length > 1) out += ' (' + digits.slice(1, 4)
  if (digits.length >= 4) out += ')'
  if (digits.length > 4) out += ' ' + digits.slice(4, 7)
  if (digits.length > 7) out += '-' + digits.slice(7, 9)
  if (digits.length > 9) out += '-' + digits.slice(9, 11)
  return out
}

function initPhoneMasks() {
  document.querySelectorAll('input[data-phone-mask]').forEach((input) => {
    input.addEventListener('input', () => {
      const digits = input.value.replace(/\D/g, '')
      if (!digits) {
        input.value = ''
        return
      }
      input.value = formatRuPhone(digits)
    })
  })
}

// 4. Booking forms (both inline section and modal)
function initBookingForms() {
  document.querySelectorAll('[data-booking-form]').forEach((form) => {
    const chips = form.querySelectorAll('[data-pet-chip]')
    const hiddenPet = form.querySelector('input[name="petType"]')
    const errorEl = form.querySelector('[data-form-error]')
    const successEl = form.querySelector('[data-form-success]')
    const fieldsWrap = form.querySelector('[data-form-fields]')
    const resetBtn = form.querySelector('[data-form-reset]')
    const summaryEl = form.querySelector('[data-form-summary]')

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.setAttribute('aria-pressed', 'false'))
        chip.setAttribute('aria-pressed', 'true')
        if (hiddenPet) hiddenPet.value = chip.getAttribute('data-pet-chip') || 'Кошка'
      })
    })

    form.addEventListener('submit', (e) => {
      e.preventDefault()
      const nameInput = form.querySelector('input[name="ownerName"]')
      const phoneInput = form.querySelector('input[name="phone"]')
      const reasonInput = form.querySelector('textarea[name="reason"]')

      const name = (nameInput?.value || '').trim()
      const phone = (phoneInput?.value || '').trim()
      const digits = phone.replace(/\D/g, '')
      const petType = hiddenPet?.value || 'Кошка'
      const reason = (reasonInput?.value || '').trim()

      if (name.length < 2) {
        if (errorEl) {
          errorEl.textContent = 'Укажите, пожалуйста, ваше имя.'
          errorEl.hidden = false
        }
        nameInput?.focus()
        return
      }
      if (digits.length < 11) {
        if (errorEl) {
          errorEl.textContent = 'Проверьте номер телефона — нужно 10 цифр после +7.'
          errorEl.hidden = false
        }
        phoneInput?.focus()
        return
      }

      if (errorEl) errorEl.hidden = true
      if (summaryEl) {
        const reasonPart = reason ? ` · ${reason}` : ''
        summaryEl.textContent = `${name}, ${phone} · ${petType}${reasonPart}`
      }
      if (fieldsWrap) fieldsWrap.hidden = true
      if (successEl) successEl.hidden = false
    })

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset()
        chips.forEach((c, idx) => c.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false'))
        if (hiddenPet) hiddenPet.value = 'Кошка'
        if (fieldsWrap) fieldsWrap.hidden = false
        if (successEl) successEl.hidden = true
      })
    }
  })
}

// 5. Booking Modal (manual trigger ONLY — never auto-opens)
function initBookingModal() {
  const modal = document.getElementById('booking-modal')
  if (!modal) return
  let lastTrigger = null

  function openModal(trigger, preselectPet) {
    lastTrigger = trigger || document.activeElement
    modal.hidden = false
    document.body.classList.add('modal-open')

    if (preselectPet) {
      const chip = modal.querySelector(`[data-pet-chip="${preselectPet}"]`)
      if (chip) chip.click()
    }
    const firstInput = modal.querySelector('input[name="ownerName"]')
    requestAnimationFrame(() => firstInput?.focus())
  }

  function closeModal() {
    modal.hidden = true
    document.body.classList.remove('modal-open')
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus()
    }
  }

  document.querySelectorAll('[data-open-booking]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openModal(btn, btn.getAttribute('data-preselect-pet'))
    })
  })

  modal.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal)
  })

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal()
  })

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal()
  })
}

// 6. Editorial Photo Lightbox
function initLightbox() {
  const box = document.getElementById('photo-lightbox')
  const imgEl = document.getElementById('lightbox-img')
  const captionEl = document.getElementById('lightbox-caption')
  const counterEl = document.getElementById('lightbox-counter')
  const triggers = Array.from(document.querySelectorAll('[data-lightbox-src]'))
  if (!box || !triggers.length) return

  let current = 0

  function render(index) {
    current = (index + triggers.length) % triggers.length
    const item = triggers[current]
    imgEl.src = item.getAttribute('data-lightbox-src')
    imgEl.alt = item.getAttribute('data-lightbox-caption') || ''
    captionEl.textContent = item.getAttribute('data-lightbox-caption') || ''
    counterEl.textContent = `${current + 1} / ${triggers.length}`
  }

  function open(index) {
    render(index)
    box.hidden = false
    document.body.classList.add('modal-open')
  }

  function close() {
    box.hidden = true
    document.body.classList.remove('modal-open')
  }

  triggers.forEach((el, idx) => {
    el.addEventListener('click', () => open(idx))
  })

  box.querySelector('[data-lightbox-prev]')?.addEventListener('click', () => render(current - 1))
  box.querySelector('[data-lightbox-next]')?.addEventListener('click', () => render(current + 1))
  box.querySelectorAll('[data-lightbox-close]').forEach((btn) => btn.addEventListener('click', close))
  box.addEventListener('click', (e) => {
    if (e.target === box) close()
  })

  document.addEventListener('keydown', (e) => {
    if (box.hidden) return
    if (e.key === 'Escape') close()
    if (e.key === 'ArrowLeft') render(current - 1)
    if (e.key === 'ArrowRight') render(current + 1)
  })
}

// 7. Mobile Navigation Drawer
function initMobileNav() {
  const toggleBtn = document.getElementById('mobile-menu-toggle')
  const menu = document.getElementById('mobile-menu')
  if (!toggleBtn || !menu) return

  toggleBtn.addEventListener('click', () => {
    const isOpen = !menu.hidden
    menu.hidden = isOpen
    toggleBtn.setAttribute('aria-expanded', String(!isOpen))
  })

  menu.querySelectorAll('a, button').forEach((item) => {
    item.addEventListener('click', () => {
      menu.hidden = true
      toggleBtn.setAttribute('aria-expanded', 'false')
    })
  })
}

// 8. Gentle scroll reveal
function initReveal() {
  const els = document.querySelectorAll('.reveal')
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'))
    return
  }
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          obs.unobserve(entry.target)
        }
      })
    },
    { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
  )
  els.forEach((el) => obs.observe(el))
}

document.addEventListener('DOMContentLoaded', () => {
  updateClinicStatus()
  setInterval(updateClinicStatus, 60000)
  initServiceTabs()
  initPhoneMasks()
  initBookingForms()
  initBookingModal()
  initLightbox()
  initMobileNav()
  initReveal()
})
