// Adds the starter "Shop by condition" list. Safe to run more than once: a condition that already
// exists (same slug) is left exactly as staff edited it. Categories are matched by slug; any that
// don't exist on this database are skipped with a note.
//   node scripts/seed-conditions.mjs
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** [name, slug, summary, description, category slugs, faq lines] — general wording; have a pharmacist review. */
const CONDITIONS = [
  ["Pain & Fever", "pain-and-fever", "Relief for headaches, body aches, period pain and fever.",
    "Everyday pain such as headaches, toothache, back pain, period pain and fever can usually be eased with over-the-counter pain relievers taken as directed on the pack.\nSee a doctor if pain is severe or keeps coming back, if a fever lasts more than three days, or for any fever in a baby under three months.",
    ["oral-pain-relievers", "topical-pain-relievers"],
    "Can I take two different pain relievers together? | Some can be combined and some cannot. Ask our pharmacist before mixing medicines.\nHow long can I use pain relievers without seeing a doctor? | Usually no more than a few days for pain or three days for fever. If it lasts longer, see a doctor."],
  ["Cough, Cold & Flu", "cough-cold-and-flu", "Ease coughs, sore throats, runny noses and flu symptoms.",
    "Colds and flu are viral infections that usually get better on their own in about a week. Rest, fluids and the right remedies can ease symptoms such as cough, sore throat, blocked nose and aches.\nSee a doctor if you have difficulty breathing, chest pain, a high fever that won't come down, or symptoms lasting more than ten days.",
    ["adult-cold-remedies-cough-and-cold", "rubs", "lozegens", "cold-and-flu"],
    "Do I need antibiotics for a cold or flu? | No. Colds and flu are caused by viruses, and antibiotics do not work against viruses.\nWhich cough medicine should I choose? | It depends on whether the cough is dry or chesty. Our pharmacist can help you pick the right one."],
  ["Blocked Nose & Sinus", "blocked-nose-and-sinus", "Sprays, drops and inhalers to help you breathe easier.",
    "A blocked or stuffy nose is common with colds, allergies and sinus problems. Saline sprays, decongestants and inhaler sticks can help clear the airways.\nDecongestant nasal sprays should usually not be used for more than a few days in a row. See a doctor if symptoms last more than ten days or come with severe facial pain.",
    ["nasal-drops-and-sprays", "inhaler-sticks"], ""],
  ["Acid Reflux, Heartburn & Ulcers", "acid-reflux-heartburn-and-ulcers", "Antacids and remedies for heartburn, indigestion and stomach acid.",
    "Heartburn is a burning feeling in the chest caused by stomach acid rising into the food pipe. Antacids work quickly to neutralise acid, and smaller meals, less spicy or fatty food and not lying down right after eating can help.\nSee a doctor if you have trouble swallowing, vomit blood, have black stools, lose weight without trying, or need antacids most days.",
    ["antacid", "alkalizing-agent"],
    "How quickly do antacids work? | Most work within minutes and give short-term relief.\nWhen should I worry about heartburn? | If it happens more than twice a week, or comes with the warning signs above, see a doctor."],
  ["Constipation", "constipation", "Gentle laxatives and fibre to get things moving.",
    "Constipation means passing stools less often than usual or finding them hard to pass. More water, fibre and activity often help, and laxatives can give relief when needed.\nSee a doctor if constipation lasts more than two weeks, or comes with blood, severe pain or weight loss.",
    ["laxatives"], ""],
  ["Diarrhoea & Dehydration", "diarrhoea-and-dehydration", "Oral rehydration salts and remedies to recover faster.",
    "Diarrhoea is often caused by a stomach infection or something you ate. The most important thing is to replace lost fluids, and oral rehydration salts (ORS) do this best.\nSeek medical help quickly for babies and young children, if there is blood in the stool, a high fever, signs of dehydration, or if it lasts more than two days.",
    ["oral-rehydration-salts-and-agents", "antidiarrheal-agent"],
    "Why are oral rehydration salts better than plain water? | ORS replace the salts and sugar your body loses, so you absorb water faster."],
  ["Bloating, Gas & Indigestion", "bloating-gas-and-indigestion", "Digestive enzymes and remedies for bloating and wind.",
    "Bloating, trapped wind and indigestion are common after large or rich meals. Digestive enzymes and anti-flatulence remedies can help, along with eating slowly and avoiding fizzy drinks.\nSee a doctor if bloating is persistent, painful or comes with weight loss.",
    ["digestive-enzymes-168", "anti-flatulence"], ""],
  ["Stomach Cramps & Colic", "stomach-cramps-and-colic", "Relief for tummy cramps in adults and colic in babies.",
    "Stomach cramps can come from trapped wind, period pain or an upset stomach, and antispasmodics can ease them. Babies with colic cry for long periods, often in the evening, and anti-colic drops may help.\nSee a doctor for severe or constant abdominal pain, or if a baby is feeding poorly, vomiting or has a fever.",
    ["antispasmodic", "anti-colic-agents"], ""],
  ["Nausea & Motion Sickness", "nausea-and-motion-sickness", "Prevent and ease travel sickness and nausea.",
    "Motion sickness happens when your eyes and inner ear send mixed signals during travel. Travel sickness remedies work best taken before the journey.\nSee a doctor if vomiting is persistent or you cannot keep fluids down.",
    ["antiemetic", "travel-sickness"], ""],
  ["Deworming", "deworming", "Dewormers for the whole family.",
    "Intestinal worms are common, especially in children. Regular deworming, handwashing and clean drinking water help prevent them.\nAsk our pharmacist about the right dose for children and whether the whole household should be treated.",
    ["dewormer"], ""],
  ["Gut Health", "gut-health", "Probiotics and prebiotics for a healthy digestive system.",
    "Probiotics are friendly bacteria that support a healthy gut, and prebiotics feed them. They are often taken during or after a course of antibiotics, or to support regular digestion.",
    ["probiotic", "prebiotic-and-probiotic", "probiotics"], ""],
  ["Acne & Oily Skin", "acne-and-oily-skin", "Cleansers and treatments to clear breakouts.",
    "Acne happens when pores become blocked with oil and dead skin. Gentle cleansing and products with ingredients such as salicylic acid or benzoyl peroxide can help clear spots over a few weeks.\nSee a doctor or dermatologist for painful, deep or scarring acne.",
    ["acne-care", "acne"],
    "How long do acne products take to work? | Usually six to eight weeks of regular use before you see a clear difference."],
  ["Eczema & Dry Skin", "eczema-and-dry-skin", "Soothing moisturisers and cleansers for dry, itchy skin.",
    "Eczema makes skin dry, itchy and inflamed. Moisturising often with fragrance-free emollients and using gentle, soap-free washes are the basis of care.\nSee a doctor if the skin is weeping, crusted, very painful or not improving.",
    ["eczema-care", "eczema", "moisturisers"], ""],
  ["Dark Spots & Hyperpigmentation", "dark-spots-and-hyperpigmentation", "Products to even out skin tone.",
    "Dark patches can follow acne, sun exposure or hormonal changes. Daily sunscreen is essential, alongside products made for uneven skin tone.\nAvoid unregulated bleaching creams, which can damage the skin.",
    ["anti-pigmentation"], ""],
  ["Sun Protection & Sunburn", "sun-protection-and-sunburn", "Sunscreens and after-sun care.",
    "Sun exposure can cause sunburn, dark spots and early ageing, even on dark skin. Use a broad-spectrum sunscreen daily and reapply after swimming or sweating.",
    ["sun-care", "sunscreen"], ""],
  ["Cuts, Wounds & Burns", "cuts-wounds-and-burns", "Plasters, dressings and antiseptics for minor injuries.",
    "Clean minor cuts and grazes with clean water, apply an antiseptic and cover with a plaster or dressing. Cool minor burns under running water for 20 minutes.\nGet medical help for deep wounds, large or severe burns, or signs of infection such as spreading redness, swelling or pus.",
    ["band-aids-and-bandages", "bandage-and-dressings", "antiseptic"], ""],
  ["Insect Bites & Stings", "insect-bites-and-stings", "Repellents and soothing creams for bites and stings.",
    "Insect repellents help prevent bites, including from mosquitoes. Soothing creams can ease itching and swelling.\nSeek urgent help for swelling of the face or throat or difficulty breathing after a sting.",
    ["stings-and-bites"], ""],
  ["Nappy Rash", "nappy-rash", "Barrier creams to protect and soothe baby's skin.",
    "Nappy rash is common and usually clears with frequent nappy changes, gentle cleaning and a barrier cream at each change.\nSee a doctor if the rash is severe, blistered or does not improve within a few days.",
    ["nappy-rash"], ""],
  ["Joint & Bone Health", "joint-and-bone-health", "Supplements and supports for joints, bones and mobility.",
    "Supplements such as glucosamine, calcium and vitamin D are used to support joints and bones, and braces or supports can help during recovery from strains.\nSee a doctor for joint swelling, redness, or pain after an injury.",
    ["joints-and-bones", "orthopaedic-support"], ""],
  ["Sleep & Stress", "sleep-and-stress", "Natural sleep aids and calming supplements.",
    "A regular bedtime, less screen time and less caffeine in the evening help sleep. Natural supplements such as melatonin or magnesium may help some people.\nSpeak to a doctor if poor sleep or stress affects your daily life.",
    ["sleep"], ""],
  ["Low Energy & Fatigue", "low-energy-and-fatigue", "Vitamins and supplements to support energy and focus.",
    "Feeling tired can be linked to poor sleep, stress or low levels of nutrients such as iron or B vitamins. A balanced diet comes first, and supplements can help fill gaps.\nSee a doctor if tiredness is ongoing or unexplained.",
    ["energy-brain-and-nervous-system"], ""],
  ["Anaemia & Low Iron", "anaemia-and-low-iron", "Iron and blood-building supplements.",
    "Low iron can cause tiredness, pale skin and shortness of breath. Iron supplements (haematinics) help rebuild iron levels, especially during pregnancy.\nA blood test is the best way to confirm anaemia, so check with a doctor.",
    ["hematinics"], ""],
  ["Diabetes Care", "diabetes-care", "Glucometers and supplies to monitor blood sugar at home.",
    "Checking blood sugar at home helps people with diabetes manage their condition with their doctor. We stock glucometers, test strips and related supplies.\nDiabetes medicines need a prescription. Upload yours and our pharmacist will help.",
    ["glucometer"], ""],
  ["High Blood Pressure", "high-blood-pressure", "Blood pressure monitors for checking at home.",
    "High blood pressure often has no symptoms, so regular checks matter. A home monitor helps you and your doctor track your readings.\nBlood pressure medicines need a prescription. Upload yours and our pharmacist will help.",
    ["blood-pressure-monitoring-machine"], ""],
  ["Eye Care", "eye-care", "Drops and supplements for dry, tired or irritated eyes.",
    "Lubricating eye drops can soothe dry or tired eyes, especially after long screen time. Eye health supplements support everyday vision.\nSee a doctor for painful red eyes, sudden changes in vision, or an eye injury.",
    ["eyecare", "eyes"], ""],
  ["Ear Care", "ear-care", "Ear drops and cleaning products.",
    "Ear wax normally clears on its own. Ear drops can soften stubborn wax. Avoid pushing cotton buds into the ear canal.\nSee a doctor for ear pain, discharge or hearing loss.",
    ["earcare"], ""],
  ["Mouth Ulcers & Oral Care", "mouth-ulcers-and-oral-care", "Gels and mouthwashes for a healthy mouth.",
    "Mouth ulcers usually heal within one to two weeks, and soothing gels and mouthwashes can ease pain. Good brushing and flossing keep teeth and gums healthy.\nSee a dentist or doctor for an ulcer lasting more than three weeks.",
    ["adult-mouth-gel", "mouth-wash"], ""],
  ["Teething", "teething", "Soothing gels and powders for teething babies.",
    "Teething can make babies irritable and drool more. Teething gels and chilled (not frozen) teething rings can help.\nSee a doctor if your baby has a high fever, as teething does not usually cause one.",
    ["teething-powder-and-gel"], ""],
  ["Quit Smoking", "quit-smoking", "Nicotine replacement to help you stop smoking.",
    "Nicotine replacement products such as gum, lozenges and patches ease cravings and withdrawal, and roughly double your chances of quitting.\nAsk our pharmacist which product and strength suits how much you smoke.",
    ["smoking-cessation-117", "smoking-cessation"], ""],
  ["Pregnancy & Breastfeeding", "pregnancy-and-breastfeeding", "Supplements and care for mums-to-be and new mums.",
    "Folic acid before and in early pregnancy, plus pregnancy multivitamins, support a healthy pregnancy. Nipple creams help with breastfeeding comfort.\nAlways check with a doctor or pharmacist before taking any medicine while pregnant or breastfeeding.",
    ["maternal-supplements", "nipple-cream"], ""],
  ["Pregnancy & Ovulation Tests", "pregnancy-and-ovulation-tests", "Home tests for pregnancy and fertility.",
    "Home pregnancy tests are most reliable from the first day of a missed period. Ovulation tests help find your most fertile days.",
    ["pregnancy", "ovulation"], ""],
  ["Sexual Health", "sexual-health", "Condoms, lubricants and intimate wellness.",
    "Condoms protect against both pregnancy and sexually transmitted infections. We deliver discreetly.\nFor sexual health concerns, our pharmacists can advise in confidence.",
    ["condoms", "lubricant", "enhancers"], ""],
  ["Weight Management", "weight-management", "Supplements to support healthy weight loss or gain.",
    "A balanced diet and regular activity are the foundation of a healthy weight. Supplements may support your goals alongside these.\nSpeak to a doctor before starting weight-loss products if you have a health condition or take other medicines.",
    ["weight-loss", "weight-gain"], ""],
  ["Men's Health", "mens-health", "Vitamins and supplements made for men.",
    "Men's multivitamins and supplements support energy, prostate and overall health.",
    ["male-health"], ""],
  ["Women's Health", "womens-health", "Vitamins and supplements made for women.",
    "Women's supplements support energy, hormonal balance, bones and overall wellbeing at every life stage.",
    ["female-health"], ""],
];

const main = async () => {
  const cats = await prisma.category.findMany({ select: { id: true, slug: true } });
  const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
  let added = 0;
  for (const [i, [name, slug, summary, description, catSlugs, faq]] of CONDITIONS.entries()) {
    if (await prisma.condition.findFirst({ where: { OR: [{ slug }, { name }] } })) continue;
    const ids = catSlugs.map((s) => bySlug.get(s)).filter(Boolean);
    const missing = catSlugs.filter((s) => !bySlug.has(s));
    if (missing.length) console.log(`  ${name}: no category ${missing.join(", ")} (skipped)`);
    await prisma.condition.create({
      data: { name, slug, summary, description, faq, position: (i + 1) * 10, categories: { create: [...new Set(ids)].map((categoryId) => ({ categoryId })) } },
    });
    added++;
  }
  console.log(`Added ${added} condition(s); ${CONDITIONS.length - added} already existed.`);
};

main().finally(() => prisma.$disconnect());
