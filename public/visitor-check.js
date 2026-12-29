// Downloaded only in response to a server-side traffic check.
const messages = {
  en:["Are you human?", "We noticed unusually fast requests. Solve this sum to continue.", "Verify", "Try the new sum.", "Try again later.", "Close"],
  tr:["İnsan mısın?", "Kısa sürede çok fazla istek geldi. Devam etmek için bu işlemi çöz.", "Doğrula", "Yeni işlemi dene.", "Biraz sonra tekrar dene.", "Kapat"],
  es:["¿Eres una persona?", "Hemos recibido muchas solicitudes en poco tiempo. Resuelve la suma para continuar.", "Verificar", "Prueba la nueva suma.", "Inténtalo más tarde.", "Cerrar"],
  pt:["Você é humano?", "Recebemos muitas solicitações em pouco tempo. Resolva a soma para continuar.", "Verificar", "Tente a nova soma.", "Tente novamente mais tarde.", "Fechar"],
  fr:["Êtes-vous un humain ?", "Nous avons reçu beaucoup de requêtes en peu de temps. Faites cette addition pour continuer.", "Valider", "Essayez la nouvelle addition.", "Réessayez plus tard.", "Fermer"],
  de:["Bist du ein Mensch?", "Wir haben viele Anfragen in kurzer Zeit erhalten. Löse diese Aufgabe, um fortzufahren.", "Bestätigen", "Versuche die neue Aufgabe.", "Versuche es später erneut.", "Schließen"],
  it:["Sei una persona?", "Abbiamo ricevuto molte richieste in poco tempo. Risolvi la somma per continuare.", "Verifica", "Prova la nuova somma.", "Riprova più tardi.", "Chiudi"],
  nl:["Ben je een mens?", "We kregen veel verzoeken in korte tijd. Los de som op om door te gaan.", "Bevestigen", "Probeer de nieuwe som.", "Probeer het later opnieuw.", "Sluiten"],
  pl:["Czy jesteś człowiekiem?", "Otrzymaliśmy wiele żądań w krótkim czasie. Oblicz sumę, aby kontynuować.", "Potwierdź", "Spróbuj nowego działania.", "Spróbuj później.", "Zamknij"],
  ro:["Ești o persoană?", "Am primit multe solicitări într-un timp scurt. Calculează suma pentru a continua.", "Verifică", "Încearcă noua adunare.", "Încearcă mai târziu.", "Închide"],
  ru:["Вы человек?", "За короткое время поступило много запросов. Решите пример, чтобы продолжить.", "Проверить", "Попробуйте новый пример.", "Повторите попытку позже.", "Закрыть"],
  uk:["Ви людина?", "За короткий час надійшло багато запитів. Розв’яжіть приклад, щоб продовжити.", "Перевірити", "Спробуйте новий приклад.", "Спробуйте пізніше.", "Закрити"],
  ar:["هل أنت إنسان؟", "تلقينا طلبات كثيرة خلال وقت قصير. احسب المجموع للمتابعة.", "تحقق", "جرب المسألة الجديدة.", "حاول مرة أخرى لاحقًا.", "إغلاق"],
  fa:["آیا انسان هستید؟", "در زمان کوتاهی درخواست‌های زیادی دریافت کردیم. برای ادامه حاصل جمع را وارد کنید.", "تأیید", "جمع جدید را امتحان کنید.", "بعداً دوباره امتحان کنید.", "بستن"],
  hi:["क्या आप इंसान हैं?", "कम समय में कई अनुरोध मिले हैं। जारी रखने के लिए इन संख्याओं को जोड़ें।", "पुष्टि करें", "नया सवाल हल करें।", "बाद में फिर कोशिश करें।", "बंद करें"],
  id:["Apakah Anda manusia?", "Banyak permintaan masuk dalam waktu singkat. Hitung jumlah ini untuk melanjutkan.", "Verifikasi", "Coba soal baru.", "Coba lagi nanti.", "Tutup"],
  vi:["Bạn có phải là người thật?", "Có quá nhiều yêu cầu trong thời gian ngắn. Hãy tính tổng để tiếp tục.", "Xác nhận", "Thử phép tính mới.", "Vui lòng thử lại sau.", "Đóng"],
  zh:["请确认是真人操作", "短时间内收到了大量请求。请完成加法计算后继续。", "验证", "请尝试新的算式。", "请稍后再试。", "关闭"],
  ja:["本人確認", "短時間に多数のリクエストを受信しました。続けるには足し算の答えを入力してください。", "確認する", "新しい問題を解いてください。", "後でもう一度お試しください。", "閉じる"],
  ko:["사람이신가요?", "짧은 시간에 많은 요청이 들어왔습니다. 계속하려면 덧셈을 풀어 주세요.", "확인", "새 문제를 풀어 주세요.", "나중에 다시 시도해 주세요.", "닫기"],
};

async function ask(data) {
  const response = await fetch("/api/measure", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify(data), signal:AbortSignal.timeout(10000),
  });
  if (response.status === 204) return {ok:true};
  if (response.status === 403) return {wrong:true};
  if (!response.ok) throw Error("Unavailable");
  return response.json();
}

function ascii(digit) {
  const n = digit.charCodeAt(0);
  return String(n - (n >= 0xff10 ? 0xff10 : n >= 0x966 ? 0x966 : n >= 0x6f0 ? 0x6f0 : 0x660));
}

export async function checkVisitor() {
  if (document.querySelector('dialog[open]')) return false;
  const lang = document.documentElement.lang.split("-")[0];
  const [title, explanation, action, retry, later, close] = messages[lang] || messages.en;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/visitor-check.css?v=1";
  document.head.append(link);
  let task = await ask({op:"question"});
  if (task.ok) return true;
  if (!task.id || document.querySelector('dialog[open]')) return false;
  return new Promise(resolve => {
    const box = document.createElement("dialog");
    box.id = "obm-check";
    box.setAttribute("aria-labelledby","obm-check-title");
    box.setAttribute("aria-describedby","obm-check-desc");
    box.innerHTML = `<form>
      <div><img src="/brand.webp" alt="" width="38" height="38"><button type="button">×</button></div>
      <h2 id="obm-check-title"></h2><p id="obm-check-desc"></p>
      <label dir="ltr"><b></b><input type="text" inputmode="numeric" maxlength="2" autocomplete="off" required></label>
      <output aria-live="polite"></output><button type="submit"></button>
    </form>`;
    const find = sel => box.querySelector(sel);
    const input = find("input"), submit = find('[type="submit"]'), status = find("output");
    const update = () => {
      find("b").textContent = task.a + " + " + task.b + " =";
      input.value = "";
    };
    find("h2").textContent = title;
    find("p").textContent = explanation;
    find('[type="button"]').setAttribute("aria-label",close);
    find('[type="button"]').onclick = () => box.close();
    submit.textContent = action;
    box.onclose = () => {box.remove();resolve(box.returnValue === "ok");};
    find("form").onsubmit = async e => {
      e.preventDefault();
      const digits = input.value.trim().replace(/[٠-٩۰-۹०-९０-９]/g,ascii);
      if (submit.disabled || !/^\d{1,2}$/.test(digits)) return input.select();
      submit.disabled = true;
      try {
        const result = await ask({op:"answer",id:task.id,answer:Number(digits)});
        if (!box.open) return;
        if (result.ok) return box.close("ok");
        task = await ask({op:"question"});
        if (task.ok) return box.close("ok");
        if (!task.id) throw Error("Unavailable");
        status.textContent = retry;
        update();
        input.focus();
        submit.disabled = false;
      } catch {
        status.textContent = later;
        find('[type="button"]').focus();
      }
    };
    update();
    document.body.append(box);
    box.showModal();
    input.focus();
  });
}
