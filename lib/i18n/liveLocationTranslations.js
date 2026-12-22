// Live locations (CEO change request #61). Deep-merged in translations.js.
const live = {
  ar: {
    erp: {
      nav: { liveLocations: "المواقع المباشرة" },
      live: {
        subtitle: "أين يوجد كل موظف الآن: من يستخدم النظام في هذه اللحظة وموقعه على الخريطة، ويتحرك مباشرة.",
        enabled: "تتبع المواقع مفعّل",
        onlyLive: "المتصلون الآن فقط",
        enforce: "فرض مشاركة الموقع",
        enforceOnHint: "مفعّل: الموظف الذي يمنع الموقع في متصفحه تظهر له شاشة تمنعه من استخدام النظام مع خطوات السماح بالموقع على جهازه، وتختفي فور السماح.",
        enforceOffHint: "غير مفعّل: الموظف الذي يمنع الموقع يستخدم النظام عادياً، ويظهر هنا أنه رفض مشاركة الموقع.",
        wall: {
          title: "يجب السماح بالموقع لاستخدام النظام",
          text: "متصفحك يمنع مشاركة موقعك، والإدارة تشترط مشاركة الموقع أثناء استخدام النظام. اتبع الخطوات التالية ثم اضغط «حاول مرة أخرى».",
          noticeTitle: "يجب مشاركة موقعك لاستخدام النظام",
          noticeText: "أثناء استخدامك للنظام يُرسل موقعك الحالي إلى الإدارة لتراه على الخريطة. اضغط «متابعة» ثم اختر «سماح» عندما يسألك المتصفح.",
          noticeOk: "متابعة",
          phone: "على هاتفك",
          computer: "على جهازك",
          retry: "حاول مرة أخرى",
          checking: "جارٍ التحقق…",
          still: "ما زال الموقع ممنوعاً. تأكد من الخطوات ثم حاول مرة أخرى (أو أعد تحميل الصفحة).",
          reload: "إعادة تحميل الصفحة",
          logout: "تسجيل الخروج",
          steps: {
            ios_safari: [
              "افتح «الإعدادات» ← «الخصوصية والأمان» ← «خدمات الموقع» وتأكد أنها مفعّلة.",
              "في نفس الصفحة انزل إلى «مواقع Safari» واختر «أثناء استخدام التطبيق»، وفعّل «الموقع الدقيق».",
              "ارجع إلى Safari واضغط على «aA» (أو رمز الإعدادات) بجانب عنوان الموقع ← «إعدادات موقع الويب» ← «الموقع» ← «سماح».",
              "اضغط «حاول مرة أخرى» بالأسفل.",
            ],
            ios_chrome: [
              "افتح «الإعدادات» ← «الخصوصية والأمان» ← «خدمات الموقع» وتأكد أنها مفعّلة.",
              "في نفس الصفحة انزل إلى «Chrome» واختر «أثناء استخدام التطبيق»، وفعّل «الموقع الدقيق».",
              "ارجع إلى Chrome واضغط «حاول مرة أخرى»، ثم اختر «سماح» عندما يسألك.",
            ],
            android: [
              "اسحب من أعلى الشاشة وتأكد أن «الموقع» مفعّل.",
              "في المتصفح اضغط على الرمز بجانب عنوان الموقع (القفل أو الإعدادات) ← «الأذونات» ← «الموقع» ← «سماح».",
              "إن لم تجده: «الإعدادات» ← «التطبيقات» ← المتصفح (Chrome) ← «الأذونات» ← «الموقع» ← «السماح أثناء الاستخدام فقط».",
              "اضغط «حاول مرة أخرى» بالأسفل.",
            ],
            chrome: [
              "اضغط على الرمز بجانب عنوان الموقع octo-builders.com في أعلى المتصفح (القفل أو رمز الإعدادات).",
              "عند «الموقع» اختر «سماح» (أو «إعدادات الموقع» ← «الموقع» ← «سماح»).",
              "اضغط «حاول مرة أخرى» بالأسفل، أو أعد تحميل الصفحة.",
            ],
            edge: [
              "اضغط على رمز القفل بجانب عنوان الموقع octo-builders.com في أعلى المتصفح.",
              "اختر «أذونات هذا الموقع» ← «الموقع» ← «سماح».",
              "اضغط «حاول مرة أخرى» بالأسفل، أو أعد تحميل الصفحة.",
            ],
            firefox: [
              "اضغط على رمز الموقع (الدبوس المشطوب) بجانب عنوان الموقع في أعلى المتصفح.",
              "احذف المنع بجانب «الوصول إلى موقعك»، ثم أعد تحميل الصفحة واختر «سماح» عندما يسألك.",
            ],
            safari_mac: [
              "من القائمة العلوية افتح «Safari» ← «الإعدادات» ← «مواقع الويب» ← «الموقع».",
              "بجانب octo-builders.com اختر «سماح».",
              "اضغط «حاول مرة أخرى» بالأسفل، أو أعد تحميل الصفحة.",
            ],
          },
          os: {
            windows: "إن بقي ممنوعاً: افتح «الإعدادات» في Windows ← «الخصوصية والأمان» ← «الموقع»، وفعّل «خدمات الموقع» و«السماح للتطبيقات بالوصول إلى موقعك» و«السماح لتطبيقات سطح المكتب».",
            mac: "إن بقي ممنوعاً: افتح «إعدادات النظام» في Mac ← «الخصوصية والأمان» ← «خدمات الموقع»، وفعّلها للمتصفح الذي تستخدمه.",
          },
        },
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
        enforce: "Enforce locations",
        enforceOnHint: "On: an employee whose browser blocks location sees a screen that stops them using the system, with the steps to allow it on their device; it goes away as soon as they allow it.",
        enforceOffHint: "Off: an employee who blocks location uses the system as usual, and shows here as having blocked it.",
        wall: {
          title: "Allow location to use the system",
          text: "Your browser is blocking your location, and management requires it while you use the system. Follow these steps, then press “Try again”.",
          noticeTitle: "Your location is needed to use the system",
          noticeText: "While you use the system, your current location is sent to management, who see it on a map. Press “Continue”, then choose “Allow” when your browser asks.",
          noticeOk: "Continue",
          phone: "On your phone",
          computer: "On your computer",
          retry: "Try again",
          checking: "Checking…",
          still: "Location is still blocked. Check the steps and try again (or reload the page).",
          reload: "Reload the page",
          logout: "Sign out",
          steps: {
            ios_safari: [
              "Open Settings → Privacy & Security → Location Services and make sure it's on.",
              "On the same page, scroll to Safari Websites, choose “While Using the App” and turn on Precise Location.",
              "Back in Safari, tap “aA” (or the settings icon) next to the address → Website Settings → Location → Allow.",
              "Tap “Try again” below.",
            ],
            ios_chrome: [
              "Open Settings → Privacy & Security → Location Services and make sure it's on.",
              "On the same page, scroll to Chrome, choose “While Using the App” and turn on Precise Location.",
              "Back in Chrome, tap “Try again”, then choose “Allow” when it asks.",
            ],
            android: [
              "Swipe down from the top of the screen and make sure Location is on.",
              "In the browser, tap the icon next to the address (lock or settings) → Permissions → Location → Allow.",
              "If it isn't there: Settings → Apps → your browser (Chrome) → Permissions → Location → Allow only while using the app.",
              "Tap “Try again” below.",
            ],
            chrome: [
              "Click the icon next to octo-builders.com at the top of the browser (the lock or the settings icon).",
              "Next to Location choose “Allow” (or Site settings → Location → Allow).",
              "Press “Try again” below, or reload the page.",
            ],
            edge: [
              "Click the lock next to octo-builders.com at the top of the browser.",
              "Choose Permissions for this site → Location → Allow.",
              "Press “Try again” below, or reload the page.",
            ],
            firefox: [
              "Click the crossed-out location icon next to the address at the top of the browser.",
              "Remove the block next to “Access your location”, then reload the page and choose “Allow” when it asks.",
            ],
            safari_mac: [
              "In the top menu open Safari → Settings → Websites → Location.",
              "Next to octo-builders.com choose “Allow”.",
              "Press “Try again” below, or reload the page.",
            ],
          },
          os: {
            windows: "Still blocked? Open Windows Settings → Privacy & security → Location and turn on Location services, “Let apps access your location” and “Let desktop apps access your location”.",
            mac: "Still blocked? Open System Settings on the Mac → Privacy & Security → Location Services and turn it on for the browser you use.",
          },
        },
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
