import './style.css'
import { supabase } from './supabase.js'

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
        dot.classList.add('bg-forest')
      }
      if (label) label.textContent = 'Сегодня до 21:00'
    } else {
      if (dot) {
        dot.classList.remove('bg-forest')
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

// 4. Booking forms wired to live Supabase PostgreSQL (`public.appointments`)
// Implements ui-ux-pro-max rules: focusable error summary + inline field errors + preserved input on error + disabled submitting state
function initBookingForms() {
  document.querySelectorAll('[data-booking-form]').forEach((form) => {
    const source = form.getAttribute('data-booking-source') || 'website'
    const chips = form.querySelectorAll('[data-pet-chip]')
    const hiddenPet = form.querySelector('input[name="petType"]')
    const errorSummary = form.querySelector('[data-error-summary]')
    const errorList = form.querySelector('[data-error-list]')
    const successEl = form.querySelector('[data-form-success]')
    const fieldsWrap = form.querySelector('[data-form-fields]')
    const resetBtn = form.querySelector('[data-form-reset]')
    const summaryEl = form.querySelector('[data-form-summary]')
    const submitBtn = form.querySelector('button[type="submit"]')
    const defaultBtnText = submitBtn ? submitBtn.textContent.trim() : 'Отправить заявку'

    const nameInput = form.querySelector('input[name="ownerName"]')
    const phoneInput = form.querySelector('input[name="phone"]')
    const doctorSelect = form.querySelector('select[name="preferredDoctor"]')
    const reasonInput = form.querySelector('textarea[name="reason"]')

    const nameError = form.querySelector('[data-field-error="ownerName"]')
    const phoneError = form.querySelector('[data-field-error="phone"]')

    function clearErrors() {
      if (errorSummary) errorSummary.hidden = true
      if (errorList) errorList.innerHTML = ''
      ;[
        [nameInput, nameError],
        [phoneInput, phoneError],
      ].forEach(([inp, err]) => {
        if (inp) {
          inp.classList.remove('field-invalid')
          inp.removeAttribute('aria-invalid')
        }
        if (err) {
          err.textContent = ''
          err.hidden = true
        }
      })
    }

    // Clear individual field error as user corrects it
    nameInput?.addEventListener('input', () => {
      if (nameInput.value.trim().length >= 2) {
        nameInput.classList.remove('field-invalid')
        nameInput.removeAttribute('aria-invalid')
        if (nameError) nameError.hidden = true
      }
    })
    phoneInput?.addEventListener('input', () => {
      if (phoneInput.value.replace(/\D/g, '').length >= 11) {
        phoneInput.classList.remove('field-invalid')
        phoneInput.removeAttribute('aria-invalid')
        if (phoneError) phoneError.hidden = true
      }
    })

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.setAttribute('aria-pressed', 'false'))
        chip.setAttribute('aria-pressed', 'true')
        if (hiddenPet) hiddenPet.value = chip.getAttribute('data-pet-chip') || 'Кошка'
      })
    })

    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      clearErrors()

      const name = (nameInput?.value || '').trim()
      const phone = (phoneInput?.value || '').trim()
      const digits = phone.replace(/\D/g, '')
      const petType = hiddenPet?.value || 'Кошка'
      const preferredDoctor = doctorSelect?.value || 'Любой свободный врач'
      const reason = (reasonInput?.value || '').trim()

      const problems = []
      if (name.length < 2) {
        const msg = 'Укажите ваше имя (минимум 2 буквы)'
        problems.push({ id: nameInput?.id, msg })
        nameInput?.classList.add('field-invalid')
        nameInput?.setAttribute('aria-invalid', 'true')
        if (nameError) {
          nameError.textContent = msg
          nameError.hidden = false
        }
      }
      if (digits.length < 11) {
        const msg = 'Введите корректный номер телефона (+7 и 10 цифр)'
        problems.push({ id: phoneInput?.id, msg })
        phoneInput?.classList.add('field-invalid')
        phoneInput?.setAttribute('aria-invalid', 'true')
        if (phoneError) {
          phoneError.textContent = msg
          phoneError.hidden = false
        }
      }

      if (problems.length > 0) {
        if (errorSummary && errorList) {
          errorList.innerHTML = problems
            .map(
              (p) =>
                `<li><a href="#${p.id}" class="underline underline-offset-2 hover:text-ink">${p.msg}</a></li>`
            )
            .join('')
          errorSummary.hidden = false
          errorSummary.focus()
        }
        return
      }

      // Real Supabase PostgreSQL insert (preserves user input on error)
      if (submitBtn) {
        submitBtn.disabled = true
        submitBtn.classList.add('opacity-70', 'cursor-wait')
        submitBtn.textContent = 'Сохраняем заявку…'
      }

      try {
        const { error } = await supabase.from('appointments').insert({
          owner_name: name,
          phone,
          pet_type: petType,
          preferred_doctor: preferredDoctor,
          reason: reason || null,
          status: 'new',
          admin_note: null,
          source,
        })

        if (error) throw error

        if (summaryEl) {
          const docPart =
            preferredDoctor && preferredDoctor !== 'Любой свободный врач'
              ? ` · ${preferredDoctor}`
              : ''
          const reasonPart = reason ? ` · ${reason}` : ''
          summaryEl.textContent = `${name}, ${phone} · ${petType}${docPart}${reasonPart}`
        }
        if (fieldsWrap) fieldsWrap.hidden = true
        if (successEl) {
          successEl.hidden = false
          successEl.focus?.()
        }
      } catch (err) {
        console.error('Supabase appointment insert error:', err)
        if (errorSummary && errorList) {
          errorList.innerHTML =
            '<li>Не удалось отправить заявку из-за сбоя связи. Ваши данные сохранены в полях — попробуйте ещё раз или позвоните: <a href="tel:+79158519000" class="underline font-medium tabular-nums">+7 (915) 851-90-00</a>.</li>'
          errorSummary.hidden = false
          errorSummary.focus()
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false
          submitBtn.classList.remove('opacity-70', 'cursor-wait')
          submitBtn.textContent = defaultBtnText
        }
      }
    })

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset()
        clearErrors()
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

  function openModal(trigger, preselectPet, preselectDoctor, preselectReason) {
    lastTrigger = trigger || document.activeElement
    modal.hidden = false
    document.body.classList.add('modal-open')

    // Ensure form is visible if previously submitted
    const fieldsWrap = modal.querySelector('[data-form-fields]')
    const successEl = modal.querySelector('[data-form-success]')
    if (fieldsWrap && successEl && !successEl.hidden) {
      modal.querySelector('[data-form-reset]')?.click()
    }

    if (preselectPet) {
      const chip = modal.querySelector(`[data-pet-chip="${preselectPet}"]`)
      if (chip) chip.click()
    }
    const select = modal.querySelector('select[name="preferredDoctor"]')
    if (select) {
      select.value = preselectDoctor || 'Любой свободный врач'
    }
    const reasonField = modal.querySelector('textarea[name="reason"]')
    if (reasonField) {
      reasonField.value = preselectReason || ''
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
      openModal(
        btn,
        btn.getAttribute('data-preselect-pet'),
        btn.getAttribute('data-preselect-doctor'),
        btn.getAttribute('data-preselect-reason')
      )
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
