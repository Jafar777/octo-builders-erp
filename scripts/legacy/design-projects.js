// Adds the 6 projects from "OCTO Profile Interior and exterior design" (Dec 2026) to the website.
// Run with mongosh against the target DB (see realestate-projects.js for the command).
// Idempotent: matched by English title. Kadakoy / Ruz Ruz / 4 Typical Chalet already came from
// the company-profile seed; their text, area and designers are kept as written there, only the
// images are replaced by the newer set from this PDF.
// Images live in public/profile/de-<slug>-<n>.jpg (n=1 is the cover).

const jeddah = { ar: "جدة، المملكة العربية السعودية", en: "Jeddah, Saudi Arabia" };
const riyadh = { ar: "الرياض، المملكة العربية السعودية", en: "Riyadh, Saudi Arabia" };
const blank = { ar: "", en: "" };

const projects = [
  {
    slug: "waseem", n: 13,
    categories: ["exterior-interior"],
    title: { ar: "فيلا د. وسيم الحربي", en: "Dr. Waseem Al-Harby Villa" },
    location: jeddah, year: "2026", area: "", designers: blank,
    style: { ar: "كلاسيكي فاخر", en: "Classic luxury" },
    description: {
      ar: "تصميم داخلي متكامل لفيلا على ثلاثة مستويات. في الدور الأرضي يربط بهو المدخل بين مجلس الضيوف والديوانية وصالة الطعام الرسمية، بينما تنفتح صالة العائلة والمطبخ المفتوح على المسبح والحديقة. يضم القبو صالة متعددة الأغراض وسينما ومنطقة ألعاب وحمّامًا مغربيًا ونادياً رياضياً، ويحتوي الدوران العلويان على غرف النوم وغرف الملابس وصالات المعيشة. قوالب زخرفية ورخام معرّق وأخشاب الجوز ولمسات نحاسية بإضاءة دافئة في كل فراغ.",
      en: "Complete interior design for a villa on three levels. On the ground floor the entrance hall connects the guest lounge, diwaniya and formal dining room, while the family hall and open kitchen face the pool and garden. The basement holds a multipurpose hall, cinema, games area, Moroccan bath and gym; the upper floors hold the bedrooms, dressing rooms and living areas. Ornate mouldings, veined marble, walnut and brass under warm lighting throughout.",
    },
  },
  {
    slug: "abo-nawaf", n: 7,
    categories: ["exterior-interior"],
    title: { ar: "فيلا أبو نواف", en: "Abo Nawaf Villa" },
    location: jeddah, year: "2026", area: "", designers: blank,
    style: { ar: "معاصر", en: "Contemporary" },
    description: {
      ar: "يوازن تصميم الفيلا بين خطوط أفقية قوية وعنصر رأسي مميز؛ إطارات بارزة تجمع الواجهة، ودور علوي متراجع يفسح المجال لتراس سطح مظلل، في انتقال تدريجي من الخصوصية عند مستوى الشارع إلى انفتاح أكبر في الأعلى. أسطح بيج فاتحة وأخشاب طبيعية وإطارات نوافذ داكنة، مع فتحات عميقة وبرجولات تصنع الظل والعمق، وإضاءة معمارية دافئة تبرز الواجهة ليلًا.",
      en: "The villa balances strong horizontal lines with a distinctive vertical element. Projecting frames tie the façade together, while the recessed upper floor makes room for a shaded rooftop terrace, moving from privacy at street level to openness above. Light beige surfaces, natural wood and dark window frames, with deep openings and pergola slats adding light and shadow, and warm architectural lighting after dark.",
    },
  },
  {
    slug: "nawaf-ghneem", n: 7,
    categories: ["exterior-interior"],
    title: { ar: "فيلا نواف غنيم", en: "Nawaf Ghneem Villa" },
    location: jeddah, year: "2026", area: "", designers: blank,
    style: { ar: "نيوكلاسيكي", en: "Neoclassical" },
    description: {
      ar: "واجهة بلغة كلاسيكية راقية يحددها التماثل والأعمدة الضخمة والأقواس الأنيقة والزخارف الدقيقة. محور مركزي قوي يبرز المدخل الرئيسي، وكرانيش متدرجة وعناصر زخرفية تصنع العمق والإيقاع، مع أعمال حديد مشغول ومدخل محاط بالمساحات الخضراء وإضاءة متوازنة تُظهر التفاصيل الكلاسيكية ليلًا ونهارًا.",
      en: "A refined classical façade defined by symmetry, monumental columns, elegant arches and intricate ornament. A strong central axis marks the grand entrance, while layered cornices and decorative elements create depth, rhythm and hierarchy. Wrought-iron details, a landscaped arrival and a balanced lighting scheme bring out the classical detailing by day and night.",
    },
  },
  { slug: "kadakoy", n: 11, keepText: true, title: { ar: "موتيل كاديكوي", en: "Kadakoy Motel" },
    categories: ["exterior-interior"], location: { ar: "إسطنبول، تركيا", en: "Istanbul, Turkey" }, year: "2024", area: "340 m²",
    style: { ar: "جاباندي وعصري", en: "Japandi & Modern" },
    designers: { ar: "م. محمد زنبركجي، م. ياسر سلوطة", en: "Arch. Muhammad Zenbarakji, Arch. Yaser Salota" },
    description: {
      ar: "واجهة معاصرة مستوحاة من أسلوب الجاباندي الذي يجمع بساطة التصميم الياباني ودفء الطابع الإسكندنافي. خطوط نظيفة وأسطح مائلة بلطف وأحواض نباتية مدمجة في كل طابق تُلطّف الكتلة وتربطها بالطبيعة، بينما تكتمل تجربة الضيوف بصالة علوية بسقف زجاجي وواجهة جانبية زجاجية بكامل الارتفاع وتصاميم داخلية دافئة غنية بالمواد.",
      en: "A contemporary façade inspired by the Japandi approach — Japanese minimalism meets Scandinavian warmth. Clean lines, subtly angled surfaces and integrated planters on every level soften the structure and connect it to nature, while a glass-roofed sky lounge, a full-height glass side façade and warm, material-rich interiors complete the guest experience.",
    } },
  { slug: "ruzruz", n: 7, keepText: true, title: { ar: "مطعم رز رز", en: "Ruz Ruz Restaurant" },
    categories: ["exterior-interior", "furniture"], location: riyadh, year: "2023", area: "846 m²",
    style: { ar: "أوزبكي وصناعي", en: "Uzbek & Industrial" },
    designers: { ar: "م. محمد زنبركجي، م. ليلان الكرمي", en: "Arch. Muhammad Zenbarakji, Arch. Lilan Al-Karmi" },
    description: {
      ar: "يدمج مفهوم «رز رز بخاري» بين الطراز الصناعي والطراز الأوزبكي، مستخدماً الأقواس في الجدران والواجهات لخلق تجربة طعام تمزج الهوية الحضرية بالتراث الأصيل. يضم المطعم منطقة خدمة سريعة بمواد صناعية حديثة وقسم جلوس هادئ بأخشاب وألوان تقليدية، تحت سقف بارتفاع 6.5 متر.",
      en: "The “Ruz Ruz Bukhary” concept merges industrial and Uzbek styles, using arches in the walls and façades to create a dining experience that blends urban identity with authentic heritage. A quick-service area in modern industrial materials sits alongside a tranquil seating section of traditional woods and colors, under a 6.5 m ceiling.",
    } },
  { slug: "chalet", n: 10, keepText: true, title: { ar: "4 شاليهات نموذجية", en: "4 Typical Chalet" },
    categories: ["exterior-interior", "furniture"], location: riyadh, year: "2022", area: "750 m²",
    style: { ar: "بسيط (مينيماليست)", en: "Minimalist" },
    designers: { ar: "م. محمد زنبركجي، م. رزان حسون", en: "Arch. Muhammad Zenbarakji, Arch. Razan Hasson" },
    description: {
      ar: "ملاذ فاخر وسط الطبيعة بتصميم خارجي وداخلي بسيط وأنيق يركّز على الاستدامة والاستفادة من الإضاءة الطبيعية. يستقبل الزوار مدخل فاخر وساحة دائرية تتوسطها نافورة هادئة، ويضم كل شاليه مسبحاً خاصاً وتراساً خارجياً ومساحات معيشة مفتوحة جيدة التهوية بمواد صديقة للبيئة.",
      en: "A luxurious retreat in nature with a simple, elegant exterior and interior focused on sustainability and natural light. Guests are welcomed by an entrance gate and a circular plaza with a tranquil fountain, while each chalet offers a private pool, an outdoor terrace and open, well-ventilated living spaces built with eco-friendly materials.",
    } },
];

const now = new Date();
// Order: after the 8 real-estate projects (orders 0-7) → 8..13. Others are pushed after these.
const base = 8;
const titles = projects.map((p) => p.title.en);
db.projects.updateMany(
  { "title.en": { $nin: titles }, categories: { $ne: "real-estate" }, order: { $lt: base + projects.length } },
  { $inc: { order: projects.length } }
);

projects.forEach((p, i) => {
  const images = Array.from({ length: p.n }, (_, k) => `/profile/de-${p.slug}-${k + 1}.jpg`);
  const doc = {
    title: p.title, description: p.description, categories: p.categories,
    location: p.location, style: p.style, designers: p.designers, year: p.year, area: p.area,
    imageUrl: images[0], gallery: images.slice(1), order: base + i, updatedAt: now,
  };
  const r = db.projects.updateOne(
    { "title.en": p.title.en },
    { $set: doc, $setOnInsert: { client: blank, link: "", createdAt: now, __v: 0 } },
    { upsert: true }
  );
  print(`${p.title.en}: ${r.upsertedCount ? "added" : "updated"}`);
});
print(`projects now: ${db.projects.countDocuments()}`);
