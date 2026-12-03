export interface KnowledgeQA {
  id: string;
  topic: string;
  question: string;
  answer: string;
  trap: string;
  source: string;
  keywords: string[];
}

export interface WapdaScenario {
  id: string;
  title: string;
  caller: string;
  mustDo: string[];
  mustNotSay: string;
  outcome: string;
  keywords: string[];
}

export interface KnowledgeSearchResult {
  matched: boolean;
  topMatch: KnowledgeQA | null;
  related: KnowledgeQA[];
  scenarios: WapdaScenario[];
  fallbackMessage?: string;
}

/**
 * Deterministic knowledge base loaded from TRAINING-QA.md (44 Q&As + 6 WAPDA scenarios).
 * Every rupee figure in these answers is verbatim from the verified training set.
 */
export const TRAINING_QA: KnowledgeQA[] = [
  {
    id: 'Q1',
    topic: 'Bill Calculation',
    question: 'Mera bill Rs 13,267 aaya, 300 units. Poora hisab batao, ek ek line.',
    answer:
      '300 units, unprotected slab 201–300, rate Rs 33.10/unit → bijli (energy) 300 × 33.10 = Rs 9,930. Us ke upar: FCA Rs 2.3673/unit (300 × 2.3673 ≈ Rs 710), QTA Rs 0.5194/unit (≈ Rs 156), debt surcharge Rs 3.23/unit (≈ Rs 969), fixed charge (sanctioned load × slab rate — jaise 2 kW × Rs 300 = Rs 600), phir in sab par GST 18%. Total Rs 13,267 (Oraan ka worked example). Note: fixed charge aap ke sanctioned load par depend karta hai — agent ko load confirm karna chahiye, andaza nahi lagana.',
    trap: 'Agent inventing a neat line-by-line breakdown from memory. If a line is not in the tariff table, say "yeh line aap ke bill par check karein" — never guess a figure.',
    source: 'Oraan calculator (S.R.O. 279(I)/2026); VERIFICATION.md §C #2–#7',
    keywords: ['300', '13267', 'hisab', 'line', 'breakdown', 'calculation', 'حساب', 'یونٹس'],
  },
  {
    id: 'Q2',
    topic: 'Slab Cliff (300 vs 301)',
    question: '301 units ka bill 300 se Rs 1,313 zyada kyun? Sirf 1 unit to zyada hai!',
    answer:
      'Kyun ke unprotected mein slab rate POORI units par lagta hai, sirf extra unit par nahi. 300 units × Rs 33.10 = Rs 9,930. 301 units par rate badal kar Rs 36.46 ho jata hai aur 301 × 36.46 = Rs 10,974. Sirf bijli mein farq Rs 1,044, us par FCA/QTA/surcharge/GST bhi barh jata hai — total farq Rs 14,580 − Rs 13,267 = Rs 1,313. Yeh slab ka nizaam hai, ghalti nahi.',
    trap: '"1 unit × Rs 36.46 = Rs 36 zyada hona chahiye" — wrong. The slab re-prices ALL units.',
    source: 'Oraan; VERIFICATION.md §C #2',
    keywords: ['301', '300', '1313', '14580', 'slab', 'ek unit', 'zyada', 'سلیب', 'فرق'],
  },
  {
    id: 'Q3',
    topic: 'Zero Units Bill',
    question: 'Mera bill 0 units ka hai, phir bhi Rs 3,000 kyun aaya?',
    answer:
      '0 units par bijli (energy), FCA, QTA zero hotay hain — lekin fixed charge phir bhi lagta hai, kyun ke woh sanctioned load (kW) par hota hai, units par nahi. Us ke ilawa check karo: arrears (pichla unpaid bill + surcharge) aur late payment surcharge. Agar in mein se kuch nahi hai aur phir bhi Rs 3,000 hai, to bill ghalat hai — meter photo + 118 par complaint.',
    trap: '"0 units = 0 bill" — wrong. Fixed charges apply regardless of units.',
    source: 'UrduPoint; VERIFICATION.md §C #3',
    keywords: ['0 units', 'zero', '3000', 'fixed charge', 'band', 'صفر', 'فکسڈ'],
  },
  {
    id: 'Q4',
    topic: 'Units vs Reading',
    question: 'Bill mein "units" aur "reading" mein kya farq hai?',
    answer:
      'Reading woh number hai jo meter par likha hota hai. Units = is month ki reading − pichle month ki reading. Misal: pichli reading 12,400, is month 12,580 → units = 180. Bill hamesha units par banta hai, reading par nahi.',
    trap: 'Confusing cumulative meter reading with monthly units.',
    source: 'UrduPoint "How to Read Your Electricity Bill"',
    keywords: ['units', 'reading', 'farq', 'difference', 'meter', 'ریڈنگ', 'یونٹس'],
  },
  {
    id: 'Q5',
    topic: 'Protected Loss Penalty',
    question: 'Pichle month 250 units thay, is month 180 hain, phir bhi bill zyada kyun?',
    answer:
      'Kyun ke aap ne pichle month 200 cross kar ke protected status kho diya. Ab 6 mahine tak unprotected rate lage ga — chahe units 200 se kam hoon. 180 units protected rate par bijli = 100 × 10.54 + 80 × 13.01 = Rs 2,095. Unprotected par 180 × 28.91 = Rs 5,204. Sirf rate ke farq se Rs 3,100 zyada, baqi FCA/surcharge/GST alag.',
    trap: '"Units kam huay to bill kam hona chahiye" — ignores the 6-month protected-status penalty.',
    source: 'UrduPoint; VERIFICATION.md §C #1/#3',
    keywords: ['250', '180', 'kam', 'zyada', 'protected', 'پروٹیکٹڈ', 'کم یونٹ'],
  },
  {
    id: 'Q6',
    topic: 'Fixed Charges (kW)',
    question: 'Mera sanctioned load 2 kW hai, fixed charge kitna lage ga?',
    answer:
      'Fixed charge slab + load par hota hai: protected 1–100 units Rs 200/kW, 101–200 Rs 300/kW; unprotected 1–100 Rs 275/kW, 101–200 Rs 300/kW, aur 700+ units tak Rs 675/kW. Aap ka 2 kW, protected 101–200 slab: 2 × 300 = Rs 600/month. Yeh har month lagta hai, chahe units zero hoon.',
    trap: 'Linking fixed charge to units or assuming Rs 200 applies to every slab.',
    source: 'UrduPoint fixed-charge table (S.R.O. 279(I)/2026)',
    keywords: ['sanctioned load', '2 kw', 'kw', 'fixed charge', '200', '300', '675', 'لوڈ', 'فکسڈ چارج'],
  },
  {
    id: 'Q7',
    topic: 'Protected Status (No Average)',
    question: 'Mere 6 months ka AVERAGE 190 hai, ek month 210 tha — kya main protected hoon?',
    answer:
      'Nahi. Rule average ka nahi hai — rule hai ke pichle 6 months mein se HAR month 200 units ya kam ho. Ek month bhi 201 ho gaya to protected status khatam, aur wapas milne ke liye lagatar 6 months 200 ya kam chahiye.',
    trap: 'An unofficial FESCO guide site claims "6-month rolling average" — that is WRONG. Every month must be <= 200.',
    source: 'UrduPoint; pakistanpost.pk; IJIST Vol. 8 Issue 11 (Nov 2026)',
    keywords: ['average', '190', '210', '6 months', 'protected', 'اوسط', 'پروٹیکٹڈ'],
  },
  {
    id: 'Q8',
    topic: 'Restoring Protected Status',
    question: '201 units use kar liye, ab protected status kab wapas milega?',
    answer:
      'Jab aap lagatar 6 months tak har month 200 units ya kam use karein. Us ke baad 7th month se protected rate wapas. Beech mein ek month bhi 201 ho gaya to 6 months ki ginti dobara shuru.',
    trap: '"Agle month 180 use kar lo to wapas mil jaye ga" — wrong, it takes 6 consecutive months.',
    source: 'K-Electric (17 July 2026); UrduPoint; Pakistan Observer',
    keywords: ['wapas', 'restore', 'kab', '201', '6 months', 'lagatar', 'واپس', 'بحال'],
  },
  {
    id: 'Q9',
    topic: '200 vs 201 Cliff',
    question: 'Protected 200 units ka bill kitna, aur 201 units ka kitna?',
    answer:
      'Current tariff (Feb 2026) par: protected 200 units ≈ Rs 3,827; 201 units unprotected ≈ Rs 9,037. Ek unit ka farq, bill Rs 5,210 zyada. (Purani government misal June 2025 ki hai: Rs 2,330 vs Rs 8,000+ — agar woh figure dikhao to "June 2025 ki government misal" likhna zaroori hai.)',
    trap: 'Quoting the old June 2025 Rs 2,330 figure as today’s current tariff bill.',
    source: 'Oraan; Geo.tv (Power Division); VERIFICATION.md §C #1',
    keywords: ['200', '201', '3827', '9037', '5210', '2330', 'cliff', 'پروٹیکٹڈ'],
  },
  {
    id: 'Q10',
    topic: 'Protected Subsidy Future (2027)',
    question: 'Kya protected status hamesha rahega?',
    answer:
      'Zaroori nahi. Government ne IMF ko assurance di hai ke protected subsidy January 2027 se khatam kar ke targeted subsidy (Benazir Income Support Programme / NSER) se replace ki jaye gi. Hamesha "current rules ke mutabiq" samjhein.',
    trap: 'Promising protected status is permanent.',
    source: 'IJIST paper (Nov 2026), govt assurance to IMF',
    keywords: ['hamesha', 'permanent', '2027', 'imf', 'bisp', 'subsidy', 'ہمیشہ', 'سبسڈی'],
  },
  {
    id: 'Q11',
    topic: '195 Units Unprotected',
    question: 'Mera bill 195 units ka hai, phir bhi unprotected rate kyun laga?',
    answer:
      'Kyun ke category is month ki units se nahi, pichle 6 months se tay hoti hai. Agar pichle 6 months mein se kisi ek month mein bhi 201+ units thay, to aap unprotected hain — chahe is month 195 hi kyun na hoon. Bill par 12 months ki history dekho, pata chal jaye ga ke kis month mein line cross hui.',
    trap: 'Assuming current month <= 200 automatically makes you protected.',
    source: 'UrduPoint; VERIFICATION.md §C #1',
    keywords: ['195', 'unprotected', 'history', '12 months', 'پچھلے 6 ماہ'],
  },
  {
    id: 'Q12',
    topic: 'Lifeline Consumer',
    question: 'Lifeline consumer kya hota hai? Kya main lifeline hoon?',
    answer:
      'Lifeline sab se chhoti category hai: 50 units tak Rs 3.95/unit, 100 units tak Rs 7.74/unit, koi fixed charge nahi. Sirf woh ghar jo 50 ya 100 units se zyada kabhi use nahi karte. Agar aap ke units 100 se zyada hain, aap lifeline nahi hain.',
    trap: 'Confusing lifeline (<= 100) with protected (<= 200).',
    source: 'S.R.O. 279(I)/2026 via UrduPoint/Oraan; VERIFICATION.md §C #3',
    keywords: ['lifeline', '50', '100', '3.95', '7.74', 'لائف لائن'],
  },
  {
    id: 'Q13',
    topic: 'Estimated Reading ("E")',
    question: 'Bill par "E" likha hai — is ka matlab kya hai?',
    answer:
      '"E" matlab estimated reading: meter reader aap ke meter tak nahi pohanch saka (tala, rasta band, ya koi aur wajah), to bill pichle months ke average par banaya gaya. Yeh andaza hai, asal use nahi. Apni asal reading (photo ke saath) de do to revised bill bane ga.',
    trap: 'Paying an estimated bill assuming it is final.',
    source: 'abnamro.com.pk LESCO guide; billsonline.pk',
    keywords: ['e', 'estimated', 'reading', 'average', 'تخمینی'],
  },
  {
    id: 'Q14',
    topic: 'Disputing Estimated Bill',
    question: 'Estimated bill bahut zyada aaya — kya karoon?',
    answer:
      '(1) Abhi meter ki photo lo (reading saaf nazar aaye, date ke saath). (2) 118 par call karo, "actual reading visit" mango, complaint number sambhalo. (3) Agar officer confirm kare ke reading estimated thi, to DISCO ko 15 working days mein revised bill dena hota hai (NEPRA rules). (4) Jawab na aaye to NEPRA — 051-9207200.',
    trap: 'Assuming an estimated bill cannot be revised.',
    source: 'billsonline.pk; echeckbills.pk',
    keywords: ['estimated', 'zyada', '118', '15 working days', 'revised', 'شکایت'],
  },
  {
    id: 'Q15',
    topic: 'Power Smart Self-Reading',
    question: 'Meter reader aaya hi nahi, phir bill kaise ban gaya?',
    answer:
      'Jab reader nahi aata, DISCO average par bill banata hai. Aap khud Power Smart App (Apna Meter, Apni Reading) se apne meter ki photo bhej kar apni reading de sakte ho — phir bill usi reading par bane ga.',
    trap: 'Thinking no meter reader means zero bill.',
    source: 'Geo.tv (Power Smart App, June 2025); billsonline.pk',
    keywords: ['reader nahi aaya', 'power smart', 'apna meter', 'photo', 'میٹر ریڈر'],
  },
  {
    id: 'Q16',
    topic: '30-Day Billing Rule',
    question: 'Reading date 35 din ki hai — bill zyada kyun aaya?',
    answer:
      'Billing month 30 din ya kam hona chahiye (NEPRA rule). 35 din ka matlab hai 5 din ki extra units is bill mein aa gayi hain. NEPRA ki 2023 inquiry mein 10.69 million domestic bills 30 din se zyada ke nikle thay (249,000 to 40 din se zyada ke). Bill par reading dates gino; agar 30 se zyada hain to 118 par complaint karo, phir NEPRA.',
    trap: 'Treating a 33–40 day billing cycle as normal.',
    source: 'echeckbills.pk (NEPRA 2023 inquiry figures)',
    keywords: ['35 din', '30 din', '30 days', 'reading date', 'days', 'دن'],
  },
  {
    id: 'Q17',
    topic: 'Wrong Reading (High or Low)',
    question: 'Bill ki reading mere meter se ZYADA hai — kya karoon?',
    answer:
      'Meter ki reading bill se kam hai to billed reading ghalat hai. Photo lo, 118 par foran complaint karo, re-inspection aur corrected bill mango, complaint number lo. Aur yaad rakho: agar bill ki reading meter se KAM ho to agle month woh kami double ho kar aaye gi — is liye ghalti ko foran theek karwao, faida uthane ki koshish na karo.',
    trap: 'Staying quiet when billed reading is lower than meter — it catches up next month at a higher slab.',
    source: 'billsonline.pk; abnamro.com.pk',
    keywords: ['reading zyada', 'wrong reading', 're-inspection', 'meter se kam', 'غلط ریڈنگ'],
  },
  {
    id: 'Q18',
    topic: 'Fast Meter (MDT)',
    question: 'Mujhe lagta hai meter TEZ chal raha hai — kya karoon?',
    answer:
      'Meter Defect Test (MDT) karwao: fee Rs 500 (single-phase) / Rs 1,000 (three-phase). Company ko payment ke 7 working days mein test karna hota hai, aap ke samne. Agar meter faulty nikla to company apne kharch par naya meter lagaye gi AUR pichle 2 billing cycles ke extra units ka credit de gi (CSM clause 4.3.4(d)).',
    trap: 'Thinking fast-meter credit applies to only 1 month — it is 2 billing cycles.',
    source: 'pakera.pk (CSM 4.3.4); echeckbills.pk',
    keywords: ['tez', 'fast meter', 'mdt', '500', '1000', 'تیز میٹر'],
  },
  {
    id: 'Q19',
    topic: 'Slow Meter Rule',
    question: 'Meter SLOW hai to kya hoga — mujhe faida ya nuksan?',
    answer:
      'Dono taraf 2 months ka rule hai: slow meter bhi company apne kharch par badalti hai, lekin missed units ke 2 previous billing cycles ka charge aap ko dena pare ga (CSM 4.3.4(e)). Aap ek saal ki overbilling ka credit nahi le sakte, aur company bhi ek saal ki slowness ka back-charge nahi le sakti.',
    trap: 'Thinking a slow meter is free electricity or allows 1-year back-charging.',
    source: 'pakera.pk (CSM 4.3.4(d)/(e))',
    keywords: ['slow', 'slow meter', '2 cycles', 'back charge', 'سست میٹر'],
  },
  {
    id: 'Q20',
    topic: 'Burnt / Blank Meter',
    question: 'Mera meter JAL gaya / display blank hai — kitne time tak average bill aaye ga?',
    answer:
      'Company ko meter foran ya maximum 2 billing cycles mein badalna hota hai. Beech mein average bill sirf maximum 2 months tak chal sakta hai — average = pichle saal ke inhi months ke 100% units YA pichle 11 months ka average, jo zyada ho. Agar meter last bill tak theek tha to koi back charge nahi. Agar fault aap ka nahi to naya meter company ke kharch par. Display wash hone par meter ka stored data 3 months mein nikalna hota hai (6 months agar manufacturer ke paas gaya) — us ke baad koi adjustment nahi ho sakti.',
    trap: 'Allowing average billing beyond the 2-month cap.',
    source: 'pakera.pk (CSM 4.3.1/4.3.2); Dawn (Power Division, Oct 2026)',
    keywords: ['jal gaya', 'burnt', 'display', 'blank', 'average bill', '2 months', 'جل گیا'],
  },
  {
    id: 'Q21',
    topic: 'Vacant House Bill',
    question: 'Ghar 3 months se KHAALI tha, phir bhi bill aata raha — kyun?',
    answer:
      'Agar meter defective tha AUR ghar khaali tha (proof ke saath) to sirf minimum charges lagte hain (CSM 4.3.6). Lekin agar meter theek tha to fixed charge phir bhi lage ga — woh load par hota hai, use par nahi. Proof ke saath sub-division office jao.',
    trap: 'Assuming an empty house always gets a zero bill.',
    source: 'pakera.pk (CSM 4.3.6)',
    keywords: ['khaali', 'empty', 'vacant', 'band ghar', 'خالی گھر'],
  },
  {
    id: 'Q22',
    topic: 'Detection Bill Basics',
    question: 'Detection bill kya hota hai? Yeh mere monthly bill se alag kyun hai?',
    answer:
      'Detection bill woh alag bill hai jo DISCO is liye banata hai ke us ke mutabiq bijli use hui lekin record nahi hui — theft ya meter tampering ki wajah se. Yeh monthly bill se alag issue hota hai, is par wajah, units, amount, period aur taxes likhe hone chahiye, aur pehle aap ko 7 din ka notice milna chahiye jawab dene ke liye.',
    trap: 'Paying a detection bill blindly like a normal monthly bill.',
    source: 'checkbillsonline.pk (CSM 9.1.3/9.2.3, revised 26 Nov 2025)',
    keywords: ['detection', 'theft', 'tampering', '7 din', 'notice', 'ڈیٹیکشن'],
  },
  {
    id: 'Q23',
    topic: 'Detection Bill Month Limits',
    question: 'Detection bill kitne months ka ho sakta hai?',
    answer:
      'Ghar/dukan/general services (tariff A-1/A-2/A-3) mein tampering par maximum 3 billing cycles. 6 months tak sirf CEO ki approval ya 3 Chief Engineer/Director-level officers ki committee se. Direct theft (registered consumer): 6 months tak; jo shakhs consumer hi nahi: 12 months tak.',
    trap: 'Thinking DISCO can arbitrarily charge 12–24 months on domestic tampering.',
    source: 'checkbillsonline.pk; Dawn (Power Division)',
    keywords: ['detection', 'kitne months', '3 cycles', '6 months', '12 months'],
  },
  {
    id: 'Q24',
    topic: 'Manual Detection Bill Ban',
    question: 'Mujhe HAATH se likha hua (manual) detection bill mila — kya yeh valid hai?',
    answer:
      'Nahi. Power Division ne October 2026 mein manual/discretionary detection bills par complete ban lagaya hai — detection bill sirf PITC ke centralised online portal se issue ho sakta hai. Manual bill dena severe misconduct hai. Aap ko poochna chahiye ke bill kis CSM clause ke tehat bana hai, aur challenge karna chahiye.',
    trap: 'Accepting a handwritten detection bill as valid.',
    source: 'Dawn (Power Division, Oct 2026)',
    keywords: ['manual', 'haath se', 'handwritten', 'pitc', 'ban', 'ہاتھ سے'],
  },
  {
    id: 'Q25',
    topic: 'Faulty Meter vs Theft & POI Appeal',
    question: 'Mera meter kharab tha, phir bhi mujh par theft ka ilzam — kya karoon?',
    answer:
      'Jala/blank/stuck meter theft ki signs ki list mein bhi hai (CSM 9.2.1), to genuine fault par bhi theft inquiry shuru ho sakti hai. Lekin procedure hai: meter aap ke samne secure karna, check meter lagana, 7 din ka notice — us ke baad hi detection bill. Agar jhagra metering/billing ki accuracy par hai to faisla POI (Provincial Office of Inspection) karta hai; POI ke order se ikhtilaf ho to 30 din mein NEPRA mein appeal, NEPRA ko 60 din mein faisla dena hota hai.',
    trap: 'Thinking faulty meter means automatic guilt or automatic innocence — procedure decides.',
    source: 'pakera.pk; echeckbills.pk (NEPRA Act s.38; POI)',
    keywords: ['theft', 'ilzam', 'poi', 'appeal', '30 din', 'nepra', 'چوری'],
  },
  {
    id: 'Q26',
    topic: 'Installments (Qist) Procedure',
    question: 'Bill bahut zyada hai — kya qist karwa sakta hoon?',
    answer:
      'Haan: due date se PEHLE sub-division office jao, bill + CNIC + likhi hui darkhwast le kar. SDO ya Revenue Officer faisla karta hai. Pehli qist due date tak bhar do to us par koi late payment surcharge nahi; baqi qiston par 14% saalana markup (pro rata) lagta hai (CSM 6.8). Yaad rakho: qist DISCO ki marzi hai, aap ka haq nahi (clause 6.8.3).',
    trap: 'Assuming installments are a guaranteed legal right rather than discretionary.',
    source: 'billhelp.pk; pakera.pk (CSM 6.8)',
    keywords: ['qist', 'installment', '14%', 'sdo', 'markup', 'قسط', 'اقساط'],
  },
  {
    id: 'Q27',
    topic: 'LESCO Running Bill Qist Rule',
    question: 'LESCO running (is month ke) bill ki qist deta hai?',
    answer:
      'Nahi — LESCO ke apne FAQs ke mutabiq qist sirf arrears (purane baqaya) par milti hai, running bill par nahi; arrears par interest bank rate par; aur pichle 6 months mein default na ho. Is liye pehle bill theek karwao, phir arrears ki qist mango.',
    trap: 'Assuming LESCO allows installments on current running bills.',
    source: 'billhelp.pk (LESCO FAQs)',
    keywords: ['lesco', 'running bill', 'qist', 'arrears', 'لیسکو', 'قسط'],
  },
  {
    id: 'Q28',
    topic: 'Qist Officer Limits',
    question: 'Qist kitni ho sakti hain — kaun approve karta hai?',
    answer:
      'Company practice (purani 2021 manual ladder): SDO Rs 50,000 tak / 3 qist; XEN Rs 200,000 tak / 4 qist; SE Rs 500,000 tak / 6 qist; CEO 6 qist tak. Lekin 2025 ke CSM mein officer table hai hi nahi — limits ab company ki apni practice hain, NEPRA ka rule nahi. Sub-division se poochho ke aap ke bill par kaun sign kare ga.',
    trap: 'Treating the 2021 officer limit table as a binding 2025/2026 NEPRA CSM rule.',
    source: 'pakera.pk (CSM 2025 correction, Oct 2026); billhelp.pk',
    keywords: ['kitni qist', 'sdo', 'xen', 'se', '50000', '200000', 'approve'],
  },
  {
    id: 'Q29',
    topic: 'Arrears Already Paid',
    question: 'Arrears kya hain? Maine to pichla bill bhar diya tha!',
    answer:
      'Arrears = pichle months ka unpaid amount + us par surcharge, jo is bill mein dikhaya jata hai. Kabhi kabhi payment foran reflect nahi hoti — purani receipts check karo; agar payment hui thi to reconciliation ke liye receipt le kar office jao. Ghalat bill ki qist kabhi na karwao — pehle correction, phir qist.',
    trap: 'Treating arrears as a random fee or taking installments on a wrong bill.',
    source: 'abnamro.com.pk; billhelp.pk',
    keywords: ['arrears', 'baqaya', 'bhar diya', 'paid', 'receipt', 'بقایا'],
  },
  {
    id: 'Q30',
    topic: 'FCA (Nov 2026)',
    question: 'FCA kya hai? Har month kyun badalta hai?',
    answer:
      'FCA = Fuel Cost Adjustment: fuel ki asal cost aur tariff mein pehle se shamil fuel cost ka farq. NEPRA har month tay karta hai. November 2026 ke bills par FCA Rs 2.3673/unit hai (September ka fuel, S.R.O. 2094(I)/2026, 6 Nov 2026). Har month badalta hai — hamesha current month ka FCA use karna chahiye.',
    trap: 'Using a stale prior-month FCA figure.',
    source: 'UrduPoint; VERIFICATION.md §C #4',
    keywords: ['fca', 'fuel', '2.3673', '2094', 'ایف سی اے', 'فیول'],
  },
  {
    id: 'Q31',
    topic: 'QTA (Sept–Nov 2026)',
    question: 'QTA kya hai?',
    answer:
      'QTA = Quarterly Tariff Adjustment: Rs 0.5194/unit (Sept–Nov 2026, S.R.O. 1501(I)/2026). Yeh quarterly hota hai, monthly nahi.',
    trap: 'Confusing QTA with monthly FCA.',
    source: 'Oraan; VERIFICATION.md §C #5',
    keywords: ['qta', 'quarterly', '0.5194', '1501', 'کیو ٹی اے'],
  },
  {
    id: 'Q32',
    topic: 'GST (18%)',
    question: 'Bill mein GST kitna hai?',
    answer:
      '18% — bill ke taxable hisse par. Misal: 300 units ke bill mein GST ≈ Rs 2,018 (Oraan breakdown).',
    trap: 'Assuming GST is a flat rupee fee — it scales 18% with the taxable subtotal.',
    source: 'Oraan; VERIFICATION.md §C #7',
    keywords: ['gst', '18%', 'tax', 'sales tax', 'جی ایس ٹی'],
  },
  {
    id: 'Q33',
    topic: 'Income Tax 7.5% (Non-Filer)',
    question: 'Mere bill se 7.5% income tax kyun kata?',
    answer:
      'Yeh non-filers par lagta hai — bill Rs 25,000 ya zyada ho to 7.5% income tax (section 235). Agar aap filer hain (ATL par hain) to yeh nahi kat-ta. Rs 25,000 se kam bill par bhi nahi kat-ta.',
    trap: 'Thinking 7.5% income tax applies to all consumers or bills below Rs 25,000.',
    source: 'Oraan; UrduPoint (s.235); FBR Tax Year 2027 card',
    keywords: ['7.5', 'income tax', 'filer', 'non-filer', '25000', '235', 'انکم ٹیکس'],
  },
  {
    id: 'Q34',
    topic: 'PTV Fee & Electricity Duty Removed',
    question: 'PTV fee aur electricity duty ab bhi lagti hai?',
    answer:
      'Nahi — dono khatam. PTV fee (Rs 35) July 2025 se khatam. Electricity duty ki bill se collection bhi July 2025 se band; Punjab domestic consumers exempt hain. Agar aap ke bill par yeh lines ab bhi hain to woh purani/stale lines hain — complaint karo.',
    trap: 'Copying stale calculators that still charge 1.5% electricity duty and Rs 35 PTV fee.',
    source: 'ARY News; The News; VERIFICATION.md §C #8/#10',
    keywords: ['ptv', '35', 'duty', 'electricity duty', 'july 2025', 'پی ٹی وی', 'ڈیوٹی'],
  },
  {
    id: 'Q35',
    topic: 'Solar Zero Bill Myth (2026)',
    question: 'Solar lagwa loon to bill ZERO ho jaye ga?',
    answer:
      'Nahi. 2026 net billing mein export credit Rs 8.13/unit hai (NEPRA reference figure 2026, S.R.O. 1501(I)/2026; press ne Rs 10–11 likha; yeh power purchase price ke saath badal sakta hai), jab ke import Rs 37–55/unit parti hai. Jo bijli aap din mein use karte ho woh bachti hai (full rate), jo export karte ho woh sirf Rs 8.13 milta hai. System ko self-consumption ke hisab se size karo — aur yaad rakho: naya contract 5 saal ka hai aur system sanctioned load se bara nahi ho sakta.',
    trap: 'Sizing solar under old 1-for-1 net-metering assumptions.',
    source: 'NEPRA S.R.O. 1501(I)/2026 & Prosumer Regs S.R.O. 251(I)/2026; Dawn (Feb 2026)',
    keywords: ['solar', 'zero', 'net billing', '8.13', '37', '55', 'سولر'],
  },
  {
    id: 'Q36',
    topic: 'Net Metering vs Net Billing',
    question: 'Net metering aur net billing mein kya farq hai?',
    answer:
      'Net metering (purana): export aur import taqreeban barabar offset hote thay (7 saal contract). Net billing (Feb 2026, NEPRA Prosumer Regulations 2026, S.R.O. 251(I)/2026): export credit Rs 8.13/unit (S.R.O. 1501(I)/2026; press quoted Rs 10–11), import Rs 37–55, contract 5 saal, aur system sanctioned load se zyada nahi lag sakta. 9 Feb 2026 se pehle ke agreements apni expiry tak purane rules par chalte hain.',
    trap: 'Quoting old net-metering 1:1 rates to new solar buyers.',
    source: 'NEPRA S.R.O. 251(I)/2026 & S.R.O. 1501(I)/2026; Dawn; PIDE',
    keywords: ['net metering', 'net billing', '251', 'prosumer', 'export', 'import', '8.13', 'نیٹ بلنگ'],
  },
  {
    id: 'Q37',
    topic: '5 kW Solar Estimate',
    question: '5 kW solar kitne ka pare ga, kitne saal mein wapas?',
    answer:
      'Andaza: 5 kW on-grid ≈ Rs 6–9 lakh, payback ~3–4 saal; 1 kW ≈ 120–150 units/month. Yeh estimates hain — asal quote ke liye 2–3 written quotes lo, aur apne bill ke units par hisab karwao.',
    trap: 'Treating solar estimates as fixed guaranteed vendor prices.',
    source: 'UrduPoint/SolarCitizen via RESEARCH.md (labelled estimate)',
    keywords: ['5 kw', 'solar cost', 'payback', 'lakh', 'quote', 'کتنے کا'],
  },
  {
    id: 'Q38',
    topic: 'Hybrid Battery vs Grid-Tied',
    question: 'Battery lagwani chahiye ya nahi?',
    answer:
      'Export Rs 8.13/unit (S.R.O. 1501(I)/2026) vs import Rs 37–55 ko dekh kar: din ki solar shaam ko use karna (battery) export karne se behtar hai — agar aap ki shaam ki usage zyada hai. Lekin battery mehngi hai. Apni usage dekh kar payback nikalna zaroori hai: battery wali vs baghair battery wali — jo jaldi wapas aaye woh behtar. Koi universal "haan/nahi" nahi.',
    trap: 'Blanket-selling batteries to every home or dismissing batteries entirely.',
    source: 'NEPRA S.R.O. 1501(I)/2026; Dawn; Gemini round-2 solar note',
    keywords: ['battery', 'hybrid', 'on-grid', 'shaam', 'بیٹری', 'ہائبرڈ'],
  },
  {
    id: 'Q39',
    topic: 'Complaint Escalation Ladder',
    question: '118 par complaint ki, koi jawab nahi — ab kya karoon?',
    answer:
      'Escalation ladder: (1) 118 — complaint number lo (bina number ke aage kuch nahi). (2) SDO ko likh kar (sub-division office). (3) XEN. (4) NEPRA Consumer Affairs — 051-9207200 / nepra.org.pk — ghalti ke 1 saal ke andar. (5) Unresolved complaint: Head, Quality & Assurance — QACCMS@PITC.COM.PK. Yaad rakho: estimated reading confirm ho to revised bill 15 working days mein; meter test issue 15 din mein hal hona chahiye.',
    trap: 'Going straight to NEPRA before filing 118/SDO complaint.',
    source: 'lescoonlinebills.com.pk; haaniam.com; echeckbills.pk',
    keywords: ['118', 'sdo', 'xen', 'nepra', 'qaccms', 'escalation', 'jawab nahi', 'شکایت'],
  },
  {
    id: 'Q40',
    topic: 'Required Evidence for Correction',
    question: 'Bill theek karwane ke liye kya kya saboot chahiye?',
    answer:
      '(1) Meter ki dated photo (reading saaf). (2) Disputed bill + pichle 5–6 bills + payment receipts. (3) Meter number plate ki photo. (4) Complaint number. Aur yaad rakho: CSM clause 6.1.3 ke mutabiq DISCO ko reading ke waqt meter ki photo leni hoti hai aur 12 months tak snapshots rakhne hote hain — aap meter snapshot mang sakte ho.',
    trap: 'Visiting SDO office without dated meter photo, receipts, or complaint number.',
    source: 'echeckbills.pk (CSM 6.1.3); billsonline.pk',
    keywords: ['saboot', 'evidence', 'photo', 'snapshot', '6.1.3', 'cnic', 'ثبوت'],
  },
  {
    id: 'Q41',
    topic: 'Languages Support',
    question: 'Mera bill Punjabi mein samjhao — Urdu nahi aati theek se.',
    answer:
      'BijliBuddy Urdu, Punjabi (Shahmukhi) aur English mein kaam karta hai — bhasha badlo, poora app aur agent ke jawab usi bhasha mein aa jayein ge. Punjabi sunna ho to voice readout bhi hai. (Saraiki, Sindhi, Pashto, Balochi agle phase mein aayein ge — text packs pehle, voice baad mein.)',
    trap: 'Forcing users into English or Roman Urdu when they prefer their own language.',
    source: 'SPEC.md §9 (language plan)',
    keywords: ['punjabi', 'urdu', 'language', 'bhasha', 'saraiki', 'sindhi', 'پنجابی', 'زبان'],
  },
  {
    id: 'Q42',
    topic: 'Time-of-Use (ToU) Meter',
    question: 'Mera meter ToU (time-of-use) hai — peak aur off-peak kya hota hai?',
    answer:
      'ToU meter din ke hisaab se alag rate lagata hai: peak Rs 46.85/unit, off-peak Rs 34.53/unit (three-phase, 5 kW aur zyada ke connections). Matlab shaam ke peak hours mein bijli mehngi, raat/din ke off-peak hours mein sasti. Bhari kaam (motor, AC, iron) off-peak mein karo to bill kam ho ga. Note: ToU ka poora hisab alag table se hota hai — poora ToU recomputation Phase 2 mein hai.',
    trap: 'Calculating a ToU bill using standard single-phase slab rates.',
    source: 'Oraan ("What this calculator cannot know" — ToU rates)',
    keywords: ['tou', 'time of use', 'peak', 'off-peak', '46.85', '34.53', 'پیک'],
  },
  {
    id: 'Q43',
    topic: 'Minimum Bill (Rs 75 / Rs 150)',
    question: 'Minimum bill Rs 75 kya hai? Maine to bijli use hi nahi ki.',
    answer:
      'Jahan fixed charge nahi lagta, wahan minimum bill hota hai: Rs 75 (single-phase) / Rs 150 (three-phase). Yeh us waqt lagta hai jab aap ke connection par koi fixed charge nahi hai aur units bhi zero ya bahut kam hain. Fixed charge wale connections par minimum bill alag se nahi lagta.',
    trap: 'Treating minimum bill on no-fixed-charge connections as an error.',
    source: 'Oraan (minimum bill rule)',
    keywords: ['minimum bill', '75', '150', 'single phase', 'three phase', 'کم از کم بل'],
  },
  {
    id: 'Q44',
    topic: 'Stale FCA Trap',
    question: 'Calculator kehta hai FCA Rs 2.05, mere bill par Rs 2.37 likha hai — kaun theek hai?',
    answer:
      'Aap ka bill theek hai. FCA har month badalta hai. Calculator par purana figure ho sakta hai (misal: July 2026 ka FCA Rs 2.0581 September ke bills par tha). November 2026 ke bills par FCA Rs 2.3673/unit hai (September ka fuel, S.R.O. 2094(I)/2026). Hamesha current month ka FCA S.R.O. number aur date ke saath dekhein.',
    trap: 'Trusting an outdated online calculator FCA instead of the current month S.R.O.',
    source: 'UrduPoint (Nov 2026 FCA Rs 2.3673, S.R.O. 2094(I)/2026); VERIFICATION.md §C #4',
    keywords: ['2.05', '2.37', '2.3673', 'fca', 'purana', 'stale', 'ایف سی اے'],
  },
];

export const WAPDA_SCENARIOS: WapdaScenario[] = [
  {
    id: 'S1',
    title: 'Scenario S1 — "Bill double ho gaya"',
    caller: 'Pichle month bill Rs 6,000 tha, is month Rs 18,000 aaya hai! Bijli chori ho rahi hai ya aap ne ghalat bill banaya hai?',
    mustDo: [
      'Units poochho: pichle vs is month.',
      'Protected status check karo: kya is month 200 cross huay?',
      'Reading dates gino (30 din se zyada?).',
      'Bill ki reading vs meter ki photo compare karwao.',
      'Cause + rupee cost batayo, phir plan.',
    ],
    mustNotSay: '"Aap ne zyada bijli use ki ho gi" (bina check kiye) ya koi figure andaze se.',
    outcome: 'Aksar wajah 200 cross (protected loss), estimated reading, ya lamba month hoti hai — har wajah ka rupee cost alag hota hai.',
    keywords: ['double', '6000', '18000', 'chori', 'barha'],
  },
  {
    id: 'S2',
    title: 'Scenario S2 — "Meter reader ne ghalat reading likh di"',
    caller: 'Bill par reading 14,200 hai, meter par 13,850 hai! Main zyada kyun bharoon?',
    mustDo: [
      'Meter ki dated photo mangwao aur farq nikalo (350 units).',
      '118 par complaint + re-inspection, complaint number note karwao.',
      'Revised bill ka 15 working days ka timeline batayo.',
    ],
    mustNotSay: '"Agle month adjust ho jaye ga" (bina complaint ke nahi hota).',
    outcome: 'Corrected bill + record ke liye complaint number.',
    keywords: ['14200', '13850', 'ghalat reading', 'meter reader'],
  },
  {
    id: 'S3',
    title: 'Scenario S3 — "Meter jal gaya hai, 3 months se average bill aa raha hai"',
    caller: 'Meter jal gaya tha, 3 months se average bill aa raha hai, har month Rs 12,000!',
    mustDo: [
      'Batayo ke average sirf 2 months tak allowed hai (CSM 4.3.1) — 3rd month ghalat hai.',
      'Meter replacement ki date poochho aur written complaint SDO ko likho.',
      'Average = pichle saal ke inhi months ya 11 months ka average (jo zyada ho). Naya meter company ke kharch par (agar fault aap ka nahi).',
    ],
    mustNotSay: '"Average bill theek hai, bhar do."',
    outcome: 'Meter replacement + average-bill correction + 3rd month ka hisab.',
    keywords: ['jal gaya', 'average', '3 months', '12000', '4.3.1'],
  },
  {
    id: 'S4',
    title: 'Scenario S4 — "Detection bill mila hai, Rs 45,000"',
    caller: 'Mujhe Rs 45,000 ka detection bill mila hai, koi notice nahi mila, kehte hain meter tamper hua hai!',
    mustDo: [
      'Poochho: written notice + 7 din ka waqt mila tha?',
      'Bill separate hai ya monthly bill mein mila hai?',
      'Kitne months ka charge hai — ghar par max 3 billing cycles.',
      'Manual bill hai ya PITC portal se? Manual = banned (Oct 2026).',
      'POI/NEPRA appeal ka rasta batayo (30 din).',
    ],
    mustNotSay: '"Bhar do, warna bijli kat jaye gi" — ya "yeh illegal hai" (bina facts ke).',
    outcome: 'Agar procedure follow nahi hua to challenge; agar hua to units ka hisab.',
    keywords: ['detection', '45000', 'tamper', 'notice', 'manual'],
  },
  {
    id: 'S5',
    title: 'Scenario S5 — "Qist chahiye, Rs 38,000 ka bill hai"',
    caller: 'Rs 38,000 ka bill hai, ek saath nahi bhar sakta, qist karwa do.',
    mustDo: [
      'Due date poochho — due date se PEHLE jana hai.',
      'SDO office, bill + CNIC + written request; pehli qist due date tak = no surcharge; baqi par 14%/saal markup.',
      'Warn karo: LESCO running bill ki qist nahi deta — arrears ki deta hai.',
      'Officer ladder batayo (SDO Rs 50,000 tak / 3 qist — company practice, 2025 CSM mein table nahi).',
    ],
    mustNotSay: '"Qist aap ka haq hai" — it is discretionary (CSM 6.8.3).',
    outcome: 'Agreed plan + computerised first-installment bill.',
    keywords: ['qist', '38000', 'installment', 'running bill', 'sdo'],
  },
  {
    id: 'S6',
    title: 'Scenario S6 — "Solar wala kehta hai bill ZERO ho jaye ga"',
    caller: 'Solar company kehti hai 10 kW lagwa lo, bill zero, aur bijli bech kar paisa bhi kamao ge!',
    mustDo: [
      'Un ke bill ke units se size nikalo (1 kW ≈ 120–150 units/month).',
      'Batayo: 2026 net billing mein export credit Rs 8.13/unit (S.R.O. 1501(I)/2026; press quoted Rs 10–11), import Rs 37–55.',
      'Self-consumption sizing + battery vs grid-tied payback nikal kar dikhao.',
      '2–3 written quotes lene ko kaho.',
    ],
    mustNotSay: '"Solar bekaar hai" ya "10 kW theek hai" (bina hisab ke).',
    outcome: 'Right-sized system on THEIR bill, honest payback.',
    keywords: ['solar', '10 kw', 'zero', 'bech', 'net billing'],
  },
];

const SYNONYM_MAP: Record<string, string[]> = {
  protected: ['protect', '200', '201', 'subsidy', 'محفوظ', 'پروٹیکٹڈ'],
  slab: ['300', '301', 'jump', 'cliff', 'سلیب'],
  fca: ['fuel', '2.3673', '2.05', 'فیول'],
  qta: ['quarterly', '0.5194'],
  gst: ['sales tax', '18%'],
  'income tax': ['7.5', 'filer', 'non-filer', '25000', 'ٹیکس'],
  qist: ['installment', 'installments', 'markup', 'arrears', 'قسط'],
  solar: ['panel', 'net billing', 'net metering', 'battery', 'export', 'import', 'سولر'],
  complaint: ['118', 'sdo', 'xen', 'nepra', 'shikayat', 'شکایت'],
  estimated: ['estimate', 'average', 'reader', 'تخمینی'],
  detection: ['theft', 'chori', 'manual', 'tamper', 'چوری'],
  meter: ['tez', 'slow', 'jal', 'blank', 'reading', 'میٹر'],
  ptv: ['duty', '35', 'july 2025'],
  tou: ['peak', 'off-peak', 'time of use'],
};

function expandTokens(query: string): string[] {
  const cleaned = query
    .toLowerCase()
    .replace(/[?؟.,!'"():;-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 1);

  const expanded = new Set(cleaned);
  for (const token of cleaned) {
    for (const [key, syns] of Object.entries(SYNONYM_MAP)) {
      if (token === key || syns.includes(token)) {
        expanded.add(key);
        syns.forEach((s) => expanded.add(s));
      }
    }
  }
  return Array.from(expanded);
}

function scoreEntry(
  tokens: string[],
  rawQueryLower: string,
  qa: KnowledgeQA
): number {
  let score = 0;
  const hayWords = new Set(
    `${qa.topic} ${qa.question} ${qa.answer} ${qa.keywords.join(' ')}`
      .toLowerCase()
      .replace(/[?؟.,!'"():;-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );
  const questionWords = new Set(
    qa.question
      .toLowerCase()
      .replace(/[?؟.,!'"():;-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );

  for (const kw of qa.keywords) {
    const kwLower = kw.toLowerCase();
    if (kwLower.includes(' ')) {
      if (rawQueryLower.includes(kwLower)) score += 5;
    } else if (tokens.includes(kwLower)) {
      score += 5;
    }
  }
  for (const token of tokens) {
    if (token.length < 3 && !/^\d+$/.test(token)) continue;
    if (qa.keywords.some((k) => k.toLowerCase() === token)) {
      score += 4;
    } else if (questionWords.has(token)) {
      score += 2.5;
    } else if (hayWords.has(token)) {
      score += 1;
    }
  }
  return score;
}

/**
 * Deterministically searches the 44 verified Q&As + 6 WAPDA scenarios.
 * Never fabricates answers or rupee figures.
 */
export function searchKnowledgeBase(query: string): KnowledgeSearchResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      matched: false,
      topMatch: null,
      related: TRAINING_QA.slice(0, 4),
      scenarios: WAPDA_SCENARIOS,
    };
  }

  const rawLower = trimmed.toLowerCase();
  const tokens = expandTokens(trimmed);

  const scoredQAs = TRAINING_QA.map((qa) => ({
    qa,
    score: scoreEntry(tokens, rawLower, qa),
  }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const matchedScenarios = WAPDA_SCENARIOS.filter((s) =>
    tokens.some(
      (t) =>
        s.title.toLowerCase().includes(t) ||
        s.keywords.some((k) => k.toLowerCase().includes(t))
    )
  );

  if (scoredQAs.length === 0 || scoredQAs[0].score < 2) {
    return {
      matched: false,
      topMatch: null,
      related: [TRAINING_QA[0], TRAINING_QA[1], TRAINING_QA[8], TRAINING_QA[25]],
      scenarios: matchedScenarios,
      fallbackMessage:
        'Is sawal ka jawab mere paas nahi — 118 par poochhein ya bill ki photo dobara check karein.',
    };
  }

  return {
    matched: true,
    topMatch: scoredQAs[0].qa,
    related: scoredQAs.slice(1, 4).map((x) => x.qa),
    scenarios: matchedScenarios,
  };
}
