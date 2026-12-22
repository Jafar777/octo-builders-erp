// A paused task isn't late for the time spent on other tasks (lib/pauseCredit.js).
const pause = {
  ar: {
    erp: {
      tasks: {
        event: { pause_credit: "مُدّد موعد التسليم لأن الموظف كان يعمل على مهمة أخرى أثناء الإيقاف" },
        pauseCreditText: "أُضيفت {h} ساعة عمل · الموعد الجديد {to}",
      },
    },
  },
  en: {
    erp: {
      tasks: {
        event: { pause_credit: "due time extended: the employee was working on another task during the pause" },
        pauseCreditText: "{h} working hours added · new due {to}",
      },
    },
  },
};

export default pause;
