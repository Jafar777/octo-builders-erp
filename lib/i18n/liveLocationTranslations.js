// Live locations (CEO change request #61). Deep-merged in translations.js.
const live = {
  ar: {
    erp: {
      nav: { liveLocations: "المواقع المباشرة" },
      live: {
        subtitle: "أين يوجد كل موظف الآن: من يستخدم النظام في هذه اللحظة وموقعه على الخريطة، ويتحرك مباشرة.",
        enabled: "تتبع المواقع مفعّل",
        onlyLive: "المتصلون الآن فقط",
        counts: "{live} على الخريطة الآن · {online} متصل · {total} موظف",
        disabledHint: "التتبع متوقف: لا ترسل أجهزة الموظفين مواقعها، وحُذفت المواقع المحفوظة.",
        accuracyHint: "الموقع من جهاز الموظف أثناء فتحه للنظام. على الهاتف يكون دقيقاً (GPS)؛ على الكمبيوتر يُقدَّر من شبكة الإنترنت وقد يبعد مئات الأمتار أو أكثر (الدائرة الزرقاء تبيّن مدى الدقة). عند إغلاق النظام يبقى آخر موقع معروف.",
        status: {
          live: "متصل الآن · موقع مباشر",
          last: "آخر موقع {when}",
          denied: "رفض مشاركة الموقع في المتصفح",
          unavailable: "الجهاز لم يحدد موقعاً",
          waiting: "متصل · بانتظار الموقع",
          never: "لم يُرسل موقعاً بعد",
        },
        notice: {
          title: "مشاركة موقعك مع الإدارة",
          text: "أثناء استخدامك للنظام يُرسل موقعك الحالي إلى الإدارة لتراه على الخريطة. سيطلب منك المتصفح الإذن الآن.",
          ok: "حسناً",
        },
      },
    },
  },
  en: {
    erp: {
      nav: { liveLocations: "Live locations" },
      live: {
        subtitle: "Where every employee is right now: who is using the system at this moment and where they are on the map, live.",
        enabled: "Location tracking on",
        onlyLive: "Online now only",
        counts: "{live} on the map now · {online} online · {total} employees",
        disabledHint: "Tracking is off: employees' devices don't send their location, and the saved locations were removed.",
        accuracyHint: "The location comes from the employee's device while they have the system open. Phones are precise (GPS); computers are estimated from the internet connection and can be hundreds of metres off or more (the blue circle shows how precise it is). After they close the system, the last known location stays.",
        status: {
          live: "Online now · live location",
          last: "Last location {when}",
          denied: "Blocked location sharing in the browser",
          unavailable: "The device couldn't find a location",
          waiting: "Online · waiting for a location",
          never: "Hasn't sent a location yet",
        },
        notice: {
          title: "Sharing your location with management",
          text: "While you use the system, your current location is sent to management, who see it on a map. Your browser will ask for permission now.",
          ok: "OK",
        },
      },
    },
  },
};

export default live;
