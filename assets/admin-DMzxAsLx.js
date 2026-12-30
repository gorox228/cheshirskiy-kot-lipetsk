import{s as u}from"./supabase-CWpRC2FS.js";const w={new:"Новая",called:"Перезвонили",scheduled:"Записан",completed:"Завершена",cancelled:"Отменена"},C={new:"bg-[#FDF1EC] text-terracotta border-terracotta/30",called:"bg-linen text-ink border-ink/20",scheduled:"bg-[#EAF5EE] text-forest border-forest/30",completed:"bg-paper text-ink-muted border-ink/15",cancelled:"bg-paper text-ink-muted/70 border-ink/10"};let l=[],v="all",A="";const S=document.getElementById("auth-view"),_=document.getElementById("dashboard-view"),b=document.getElementById("btn-logout"),x=document.getElementById("auth-error"),E=document.getElementById("login-form"),g=document.getElementById("btn-login"),m=document.getElementById("appointments-list"),h=document.getElementById("dash-notice"),y=document.getElementById("search-input"),r=document.getElementById("btn-refresh");function o(t){return String(t||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function T(t){try{return new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(t))}catch{return t}}function $(){document.getElementById("stat-new").textContent=l.filter(t=>t.status==="new").length,document.getElementById("stat-called").textContent=l.filter(t=>t.status==="called").length,document.getElementById("stat-scheduled").textContent=l.filter(t=>t.status==="scheduled").length,document.getElementById("stat-total").textContent=l.length}function f(){const t=A.trim().toLowerCase(),s=l.filter(e=>v!=="all"&&e.status!==v?!1:t?(e.owner_name||"").toLowerCase().includes(t)||(e.phone||"").toLowerCase().includes(t)||(e.reason||"").toLowerCase().includes(t)||(e.pet_type||"").toLowerCase().includes(t):!0);if(!s.length){m.innerHTML='<div class="rounded-[6px] bg-surface p-8 text-center text-[14.5px] text-ink-muted rule-all">Заявок по выбранному фильтру пока нет.</div>';return}m.innerHTML=s.map(e=>{const n=(e.phone||"").replace(/[^\d+]/g,""),a=C[e.status]||C.new,i=Object.entries(w).map(([d,p])=>`<option value="${d}" ${e.status===d?"selected":""}>${p}</option>`).join("");return`
        <article data-row-id="${e.id}" class="rounded-[6px] bg-surface p-5 rule-all">
          <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div class="space-y-1.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2.5">
                <span class="inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[12px] font-medium ${a}">
                  ${w[e.status]||e.status}
                </span>
                <span class="text-[12.5px] text-ink-muted tabular-nums">${T(e.created_at)}</span>
                <span class="text-[12.5px] text-ink-muted">· ${o(e.pet_type)}</span>
                ${e.preferred_doctor?`<span class="text-[12.5px] text-ink-muted">· ${o(e.preferred_doctor)}</span>`:""}
              </div>

              <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-1">
                <h2 class="font-editorial text-[20px] font-medium text-ink">${o(e.owner_name)}</h2>
                <a href="tel:${o(n)}" class="text-[16px] font-medium text-terracotta hover:underline tabular-nums">
                  ${o(e.phone)}
                </a>
              </div>

              ${e.reason?`<p class="text-[14.5px] leading-relaxed text-ink max-w-[68ch] pt-1">${o(e.reason)}</p>`:'<p class="text-[13.5px] text-ink-muted/70 pt-1">Причина визита не указана</p>'}
            </div>

            <div class="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
              <label class="sr-only" for="status-${e.id}">Статус заявки</label>
              <select
                id="status-${e.id}"
                data-status-select="${e.id}"
                class="min-h-[38px] rounded-[5px] rule-all bg-paper px-3 py-1.5 text-[13.5px] font-medium text-ink cursor-pointer"
              >
                ${i}
              </select>
              <button
                type="button"
                data-delete-row="${e.id}"
                class="text-[12.5px] text-ink-muted hover:text-terracotta underline underline-offset-4 cursor-pointer self-end"
              >
                Удалить
              </button>
            </div>
          </div>

          <div class="mt-4 pt-3 rule-t flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              data-note-input="${e.id}"
              value="${o(e.admin_note||"")}"
              placeholder="Комментарий администратора (время записи, к кому записан…)"
              class="flex-1 min-h-[38px] rounded-[5px] rule-all bg-paper/50 px-3 py-1.5 text-[13.5px] text-ink placeholder:text-ink-muted/60 focus:bg-surface focus:border-ink"
            />
            <button
              type="button"
              data-save-note="${e.id}"
              class="min-h-[38px] rounded-[5px] rule-all bg-paper px-3.5 py-1.5 text-[13px] font-medium text-ink hover:bg-linen transition-colors duration-200 cursor-pointer shrink-0"
            >
              Сохранить заметку
            </button>
          </div>
        </article>
      `}).join(""),m.querySelectorAll("[data-status-select]").forEach(e=>{e.addEventListener("change",async()=>{const n=e.getAttribute("data-status-select"),a=e.value,{error:i}=await u.from("appointments").update({status:a}).eq("id",n);if(i){c(`Ошибка обновления статуса: ${i.message}`);return}const d=l.find(p=>p.id===n);d&&(d.status=a),$(),f(),c("Статус заявки обновлён.")})}),m.querySelectorAll("[data-save-note]").forEach(e=>{e.addEventListener("click",async()=>{const n=e.getAttribute("data-save-note"),a=m.querySelector(`[data-note-input="${n}"]`),i=((a==null?void 0:a.value)||"").trim();e.disabled=!0,e.textContent="Сохраняем…";const{error:d}=await u.from("appointments").update({admin_note:i||null}).eq("id",n);if(e.disabled=!1,e.textContent="Сохранить заметку",d){c(`Ошибка сохранения заметки: ${d.message}`);return}const p=l.find(I=>I.id===n);p&&(p.admin_note=i||null),c("Комментарий сохранён.")})}),m.querySelectorAll("[data-delete-row]").forEach(e=>{e.addEventListener("click",async()=>{const n=e.getAttribute("data-delete-row");if(!window.confirm("Удалить эту заявку из журнала?"))return;const{error:a}=await u.from("appointments").delete().eq("id",n);if(a){c(`Ошибка удаления: ${a.message}`);return}l=l.filter(i=>i.id!==n),$(),f(),c("Заявка удалена.")})})}let L=null;function c(t){h&&(h.textContent=t,h.hidden=!1,clearTimeout(L),L=setTimeout(()=>{h.hidden=!0},3500))}async function B(){r&&(r.disabled=!0,r.textContent="Загрузка…");const{data:t,error:s}=await u.from("appointments").select("*").order("created_at",{ascending:!1}).limit(200);if(r&&(r.disabled=!1,r.textContent="Обновить"),s){c(`Не удалось загрузить заявки: ${s.message}`);return}l=t||[],$(),f()}function k(t){S.hidden=t,_.hidden=!t,b.hidden=!t,t&&B()}E==null||E.addEventListener("submit",async t=>{t.preventDefault(),x.hidden=!0;const s=document.getElementById("login-email").value.trim(),e=document.getElementById("login-password").value;g.disabled=!0,g.textContent="Проверяем…";const{error:n}=await u.auth.signInWithPassword({email:s,password:e});if(g.disabled=!1,g.textContent="Войти",n){x.textContent="Неверный email или пароль. Проверьте данные учётной записи в Supabase Auth.",x.hidden=!1,x.focus();return}k(!0)});b==null||b.addEventListener("click",async()=>{await u.auth.signOut(),k(!1)});document.querySelectorAll("[data-filter]").forEach(t=>{t.addEventListener("click",()=>{v=t.getAttribute("data-filter")||"all",document.querySelectorAll("[data-filter]").forEach(s=>{s.setAttribute("aria-pressed",String(s===t))}),f()})});y==null||y.addEventListener("input",()=>{A=y.value,f()});r==null||r.addEventListener("click",B);u.auth.getSession().then(({data:t})=>{k(!!(t!=null&&t.session))});
