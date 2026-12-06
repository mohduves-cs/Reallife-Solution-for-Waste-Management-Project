const INDORE_FACTS = {
  swachhRankings: [
    { year: 2017, rank: 1, note: 'First ever #1 in Swachh Survekshan' },
    { year: 2018, rank: 1, note: 'Back-to-back champion' },
    { year: 2019, rank: 1, note: 'Hat-trick of wins' },
    { year: 2020, rank: 1, note: 'Fourth consecutive title' },
    { year: 2021, rank: 1, note: 'Fifth consecutive #1' },
    { year: 2022, rank: 1, note: 'Sixth consecutive #1' },
    { year: 2023, rank: 1, note: 'Seventh consecutive #1 — record streak' },
    { year: 2024, rank: 1, note: 'Indore remains the cleanest city in India' }
  ],
  keyFacts: [
    'Indore processes 100% of its daily waste — zero waste goes to landfill since 2018.',
    'Over 10,000 sanitation workers operate daily across 85 wards for door-to-door collection.',
    'The city has 6 bio-methanation plants that convert wet waste into cooking gas (CBG).',
    'Indore earned the coveted 7-Star Garbage Free City rating from MoHUA, Government of India.',
    'All commercial establishments are mandated to segregate waste into Wet, Dry, and Hazardous streams.',
    'Indore Municipal Corporation (IMC) runs citizen awareness drives under "Swachh Indore, Swasth Indore".',
    'Trenching grounds at Devguradia handle legacy waste through bio-mining and bio-remediation.',
    'Indore\'s waste-to-energy initiatives generate approximately 14 MW of electricity from processed refuse.',
    'GPS-tracked garbage collection vehicles cover 100% of the city with real-time route optimisation.',
    'The city\'s plastic waste is co-processed in cement kilns and converted into road construction material.'
  ],
  zones: [
    { name: 'Zone 1 — Old City / Rajwada', wards: '1–12', dailyTonnes: 140, coverage: '100%' },
    { name: 'Zone 2 — Palasia / Sapna Sangeeta', wards: '13–22', dailyTonnes: 120, coverage: '100%' },
    { name: 'Zone 3 — Vijay Nagar / Scheme 54', wards: '23–33', dailyTonnes: 155, coverage: '100%' },
    { name: 'Zone 4 — MR-10 / Bypass Road', wards: '34–44', dailyTonnes: 130, coverage: '100%' },
    { name: 'Zone 5 — AB Road / Rau', wards: '45–55', dailyTonnes: 115, coverage: '100%' },
    { name: 'Zone 6 — Bhanwarkuan / Bhawrasla', wards: '56–66', dailyTonnes: 125, coverage: '100%' },
    { name: 'Zone 7 — Mhow Road / Airport Area', wards: '67–77', dailyTonnes: 145, coverage: '100%' },
    { name: 'Zone 8 — Ujjain Road / Dewas Naka', wards: '78–85', dailyTonnes: 170, coverage: '100%' }
  ]
};

const CAMPUS_LOCATIONS = [
  'Block A — Near Canteen',
  'Block A — 1st Floor Classrooms',
  'Block B — Admin Office Corridor',
  'Central Library — Reading Hall 1',
  'Central Library — Ground Floor Circulation',
  'CS Department — 2nd Floor Faculty Cubicles',
  'CS Department — 3rd Floor Lab 4',
  'Mechanical Workshop — CNC Lab',
  'Mechanical Workshop — Welding & Foundry Section',
  'Civil Engineering Survey Lab',
  'Auditorium — Main Foyer',
  'Auditorium — Front Lawn',
  'Hostel 1 (Boys) — Quadrangle',
  'Hostel 2 (Boys) — Ground Floor Entry',
  'Hostel 3 (Girls) — Block B Wing 3',
  'Sports Complex — Basketball Court',
  'Sports Complex — Football Bleachers',
  'Chemistry Lab — Room 108',
  'Admin Block — Accounts Section',
  'Main Gate & Bus Parking Bay'
];

const QUIZ_ITEMS = [
  { item: 'Used Battery (AA/AAA)', correct: 'Hazard', reason: 'Contains toxic heavy metals (lead, cadmium); strictly hazardous.' },
  { item: 'Banana Peel', correct: 'Wet', reason: 'Organic food waste decomposes into compost.' },
  { item: 'Cardboard Amazon Box', correct: 'Dry', reason: 'Clean paperboard is recycled into new packaging.' },
  { item: 'Broken Thermometer', correct: 'Hazard', reason: 'Contains toxic liquid mercury; requires safe chemical disposal.' },
  { item: 'Plastic Mineral Water Bottle', correct: 'Dry', reason: 'Recyclable PET polymer; crush and place in blue bin.' },
  { item: 'Leftover Hostel Dal & Chawal', correct: 'Wet', reason: 'Cooked biodegradable food goes into green bin for biogas.' },
  { item: 'Used Syringe with Needle', correct: 'Hazard', reason: 'Biomedical sharp; requires hazardous sharps container.' },
  { item: 'Torn Examination Sheets', correct: 'Dry', reason: 'Clean paper goes directly to blue recycling bin.' },
  { item: 'Dry Leaves from Garden', correct: 'Wet', reason: 'Organic garden waste ideal for campus compost pit.' },
  { item: 'Empty Cola Tin Can', correct: 'Dry', reason: 'Aluminium is infinitely recyclable; save 95% energy in blue bin.' },
  { item: 'Expired Crocin Tablet Strip', correct: 'Hazard', reason: 'Pharmaceutical waste contaminates water; red bin disposal only.' },
  { item: 'Coconut Shell from Canteen', correct: 'Wet', reason: 'Organic cellulose material; compostable or converted to biochar.' }
];
