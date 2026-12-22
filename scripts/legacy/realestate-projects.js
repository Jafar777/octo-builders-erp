// Adds the 8 projects from "OCTO Profile For Real Estate Development" (Dec 2026) to the website.
// Run with mongosh against the target DB, e.g.:
//   docker cp scripts/legacy/realestate-projects.js mongo:/tmp/ && \
//   docker exec mongo mongosh -u … -p … --authenticationDatabase admin octabuilders --file /tmp/realestate-projects.js
// Idempotent: projects are matched by their English title and updated in place.
// Images live in public/profile/re-<slug>-<n>.jpg (n=1 is the cover).

const jeddah = { ar: "جدة، المملكة العربية السعودية", en: "Jeddah, Saudi Arabia" };

const projects = [
  {
    slug: "m9", n: 8,
    title: { ar: "عمارة M9 – أوراتيل", en: "AURATEL – Building M9" },
    style: { ar: "معاصر عضوي", en: "Contemporary organic" },
    description: {
      ar: "استُلهمت الفكرة من انحناءات الكثبان الرملية وخطوطها الانسيابية، فبُسّطت إلى خطوط منحنية تحوّلت إلى أشرطة أفقية تلتف حول طوابق المبنى. شكّلت هذه الأشرطة الشرفات والواجهة المتدفقة، بينما عززت الألوان الرملية والمواد الدافئة والمساحات الخضراء الصلة بالطبيعة، لتمنح المبنى إحساسًا بالحركة والهدوء. يشمل المشروع التصميم الخارجي والداخلي والمخططات.",
      en: "The concept was inspired by the soft curves and flowing patterns of sand dunes. We simplified these forms into curved lines, then developed them into horizontal ribbons across the building's levels. The ribbons shape the balconies and flowing façade, while sandy tones, warm materials and greenery strengthen the connection to nature, creating a sense of movement and calm. Exterior, interiors and floor plans.",
    },
  },
  {
    slug: "rahib", n: 9,
    title: { ar: "مجمّع رحيب", en: "Rahib Complex" },
    style: { ar: "سكني معاصر", en: "Contemporary residential" },
    description: {
      ar: "رؤية معمارية معاصرة قوامها التوازن والإيقاع والترابط. يتطور التصميم من كتل هندسية بسيطة إلى تكوين سكني متكامل؛ تمنحه الشرفات الأفقية المتتابعة إيقاعًا واضحًا، وتضيف العناصر الرأسية والمشربيات الزخرفية عمقًا وهوية. جناحان مترابطان يحيطان بفناء مركزي مزروع، في توازن متناغم بين الكتلة المبنية والطبيعة.",
      en: "A contemporary architectural vision defined by balance, rhythm and connection. The design evolves from simple geometric volumes into a refined residential composition: layered horizontal balconies set a strong rhythm, while vertical elements and decorative screens add depth, texture and identity. Two interconnected wings frame a central landscaped courtyard, balancing built space and nature.",
    },
  },
  {
    slug: "mafakher", n: 6,
    title: { ar: "مفاخر العقارية", en: "Mafakher Real Estate" },
    style: { ar: "معاصر متماثل", en: "Contemporary, symmetrical" },
    description: {
      ar: "تتطور الواجهة من كتل هندسية بسيطة إلى تكوين معماري راقٍ يؤكد التماثل والنسب الرأسية والتوازن البصري. خطوط أفقية نظيفة وعناصر رأسية قوية وإطارات حجرية أنيقة تحدد شخصية المبنى، بينما تعزز الواجهات الزجاجية الواسعة الشفافية وضوء النهار، وتضيف النوافذ الغائرة والتراسات المظللة عمقًا وإيقاعًا.",
      en: "The façade evolves from simple geometric volumes into a refined composition that emphasises symmetry, vertical proportions and visual balance. Clean horizontal lines, strong vertical accents and elegant stone frames define the building's character, while expansive glazing brings in daylight and recessed windows and shaded terraces add depth and rhythm.",
    },
  },
  {
    slug: "elora-m07-m08", n: 7,
    title: { ar: "إلورا – عمارة M07-M08", en: "ELORA – Building M07-M08" },
    style: { ar: "معاصر فاخر", en: "Contemporary luxury" },
    description: {
      ar: "هوية معمارية معاصرة تحددها المنحنيات والإيقاع والأناقة. يتطور المفهوم من إطار إنشائي بسيط إلى واجهة سكنية راقية؛ عناصر رأسية منحنية تصنع هوية مميزة، وشرفات متتابعة وأشرطة أفقية تمنح العمق والإيقاع، ولوفرات داكنة تضيف التباين والملمس. تشطيبات عاجية دافئة مع لمسات برونزية، ودرابزين زجاجي، ومساحات خضراء تلطّف التكوين.",
      en: "A contemporary identity defined by curves, rhythm and elegance. The concept evolves from a simple structural frame into a refined residential façade: curved vertical elements create a distinctive identity, layered balconies and horizontal bands add rhythm and depth, and dark vertical louvres bring contrast and texture. Warm ivory finishes meet dark bronze accents, glass railings and integrated greenery.",
    },
  },
  {
    slug: "etmam-e19", n: 6,
    title: { ar: "إتمام – عمارة E19", en: "ETMAM – Building E19" },
    style: { ar: "سكني معاصر", en: "Contemporary residential" },
    description: {
      ar: "واجهة معاصرة يشكّلها الإيقاع والهندسة. يبدأ التصميم من كتلة بسيطة مرفوعة فوق دور مواقف غائر، وتصنع النوافذ المتكررة والشرفات البارزة إيقاع الواجهة، بينما يرسّخ شريط رأسي من الشبك المعيّني البارز الواجهة الرئيسية، ويتكرر النقش نفسه في الدرابزين المعدني الداكن وبرجولات السطح. تشطيبات عاجية دافئة وزاوية مستديرة بلطف تمنح المبنى طابعه.",
      en: "A contemporary façade shaped by rhythm and geometry. The design starts from a simple volume raised above a recessed parking level; repeated windows and projecting balconies set the rhythm, while a vertical band of raised diamond lattice anchors the main elevation. The pattern returns in the dark metal balustrades and rooftop pergolas, and warm ivory finishes and a gently rounded corner soften the whole.",
    },
  },
  {
    slug: "etmam-e18", n: 7,
    title: { ar: "إتمام – عمارة E18", en: "ETMAM – Building E18" },
    style: { ar: "معاصر بحواف منحنية", en: "Contemporary, soft curves" },
    description: {
      ar: "تتطور الواجهة عبر توازن بين الإيقاع الأفقي والحواف المنحنية الناعمة. تحدد الكتلة الأولى مناسيب الطوابق والفتحات، ثم تضيف أشرطة الشرفات البارزة العمق، ويجمع محور رأسي مركزي التكوين. الحواف المستديرة والدرابزين الزجاجي والزراعة المدمجة تمنح الواجهة إحساسًا بالحركة وطابعًا سكنيًا هادئًا.",
      en: "The façade develops through a balance of horizontal rhythm and soft, curved edges. The initial mass sets the floor levels and openings, projecting balcony bands add depth, and a central vertical axis ties the composition together. Rounded profiles, glass balustrades and integrated planting give a sense of movement and a calm residential character.",
    },
  },
  {
    slug: "rouh-al-muayyad", n: 7,
    title: { ar: "روح المؤيّد", en: "Rouh Al Muayyad" },
    style: { ar: "معاصر انسيابي", en: "Contemporary, fluid" },
    description: {
      ar: "يستلهم المفهوم المعماري لمشروع روح المؤيّد الانسجام بين البساطة الهندسية والأشكال الانسيابية. يبدأ التصميم بكتل نظيفة منتظمة تتطور تدريجيًا بالحواف المنحنية والشرفات الأفقية المستمرة وعناصر الواجهة المدروسة، ويتشكّل طابعه من تفاعل الضوء الطبيعي مع الأشكال النحتية وملمس المواد، فيصنع لعبًا متغيرًا للضوء والظل طوال اليوم.",
      en: "The concept is inspired by the harmony between geometric simplicity and fluid forms. Clean, structured volumes gradually evolve through curved edges, continuous horizontal balconies and carefully articulated façade elements. Its identity comes from the interplay of natural light, sculptural forms and refined textures, creating shifting light and shadow throughout the day.",
    },
  },
  {
    slug: "etmam-e17", n: 7,
    title: { ar: "إتمام – عمارة E17", en: "ETMAM – Building E17" },
    style: { ar: "نيوكلاسيكي معاصر", en: "Contemporary neoclassical" },
    description: {
      ar: "هوية معمارية خالدة يحددها الإيقاع والتماثل والأناقة. يتطور التصميم من كتلة بسيطة متوازنة إلى واجهة نيوكلاسيكية معاصرة؛ أقواس متكررة تصنع إيقاعًا رأسيًا قويًا، وكرانيش أنيقة وشرفات منحنية تضيف العمق والطابع، مع تشطيبات محايدة دافئة ودرابزين زجاجي وإضاءة مدروسة تجمع بين الأناقة الكلاسيكية والرقي الحديث.",
      en: "A timeless identity defined by rhythm, symmetry and elegance. The design evolves from a simple, balanced mass into a contemporary neoclassical façade: repeated arches set a strong vertical rhythm, while elegant cornices and curved balconies add depth and character. Warm neutral finishes, glass balustrades and carefully integrated lighting combine classical elegance with modern sophistication.",
    },
  },
];

const titles = projects.map((p) => p.title.en);
const existing = db.projects.countDocuments({ "title.en": { $in: titles } });
if (existing === 0) {
  // First run: make room at the top so these come first.
  db.projects.updateMany({}, { $inc: { order: projects.length } });
}

const now = new Date();
projects.forEach((p, i) => {
  const images = Array.from({ length: p.n }, (_, k) => `/profile/re-${p.slug}-${k + 1}.jpg`);
  const doc = {
    title: p.title,
    description: p.description,
    categories: ["real-estate"],
    location: jeddah,
    style: p.style,
    designers: { ar: "", en: "" },
    client: { ar: "", en: "" },
    year: "2026",
    area: "",
    imageUrl: images[0],
    gallery: images.slice(1),
    link: "",
    order: i,
    updatedAt: now,
  };
  const r = db.projects.updateOne(
    { "title.en": p.title.en },
    { $set: doc, $setOnInsert: { createdAt: now, __v: 0 } },
    { upsert: true }
  );
  print(`${p.title.en}: ${r.upsertedCount ? "added" : "updated"}`);
});
print(`projects now: ${db.projects.countDocuments()}`);
