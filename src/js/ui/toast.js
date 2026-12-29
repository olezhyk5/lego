// Коротке повідомлення внизу екрана. Одне на екземпляр (data-ref="toast").
/** @param {HTMLElement} el */
export function createToast(el) {
  let timer;

  /**
   * @param {string} msg уже перекладений текст
   * @param {number} [ms] скільки показувати
   */
  function toast(msg, ms = 1800) {
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('is-visible'), ms);
  }

  // Таймер не переживає знищення екземпляра
  toast.dispose = () => clearTimeout(timer);
  return toast;
}
